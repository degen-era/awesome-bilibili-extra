// 详情页纯文本字段（detail.summary / detail.install.text）里混着 README 的
// Markdown 残留：被压成一行的 GFM 表格、[!NOTE] 提示标记、[](url) 空链接、
// :pushpin: 这类 emoji 短代码。这里在构建期把它们转成干净 HTML：
// marked 解析 + 无 DOM 的标签白名单消毒，只保留段落、列表、表格、提示块、
// 强调与代码；原始 HTML、图片、脚本一律不保留。

const ALLOWED = new Set([
  'p', 'br', 'strong', 'em', 'del', 'code', 'pre',
  'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'a', 'hr', 'div',
]);
const VOID = new Set(['br', 'hr']);

const ALERT_KIND = {
  IMPORTANT: 'important', CAUTION: 'caution', WARNING: 'warning', NOTE: 'note', TIP: 'tip',
};
const ALERT_LABEL = {
  important: '重要', caution: '注意', warning: '警告', note: '说明', tip: '提示',
};

const SHORTCODE = {
  pushpin: '📌', pencil2: '✏️', white_check_mark: '✅', whitecheckmark: '✅', tada: '🎉',
  bug: '🐛', zap: '⚡', art: '🎨', gear: '⚙️', thinking: '🤔', star: '⭐',
  disappointed: '😞', speech_balloon: '💬', speechballoon: '💬', page_facing_up: '📄',
  pagefacingup: '📄', children_crossing: '🚸', childrencrossing: '🚸', rocket: '🚀',
  warning: '⚠️', bulb: '💡', link: '🔗', memo: '📝', wrench: '🔧', sparkles: '✨',
  fire: '🔥', heart: '❤️', thumbsup: '👍', point_right: '👉', bookmark: '🔖',
};

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function decodeEntities(s) {
  return String(s)
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

// 输入归一化：去掉没有可读文字的空链接、替换已知 emoji 短代码、压掉多余空行。
function normalizeInput(raw) {
  let s = String(raw || '').replace(/\r\n?/g, '\n');
  s = s.replace(/\[\]\((?:[^()]|\([^)]*\))*\)/g, ' ');
  s = s.replace(/(^|[\s(（]):([a-z0-9_+-]{2,30}):(?=$|[\s)）.,，。:：])/g, (m, pre, code) => {
    const hit = SHORTCODE[code] ?? SHORTCODE[code.replace(/-/g, '_')];
    return hit ? pre + hit : m;
  });
  return s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// 被压成一行的 GFM 表格：表头、分隔行、数据全挤在同一行，列与列之间只靠 |。
// 例如 "| 平台 | 安装包 | | --- | --- | | macOS | DMG |"。按分隔行数出列数，
// 把它拆回多行表格，marked 才能解析。行与行之间会多出一个空单元格当分隔，
// 解析时按列数切行，再跳过行尾的那个空分隔。
const SEP_CELL = /^:?-{2,}:?$/;
function parseInlineTable(segment) {
  const cells = segment.split('|').map((c) => c.trim());
  if (cells.length && cells[0] === '') cells.shift();
  if (cells.length && cells[cells.length - 1] === '') cells.pop();
  const sepIdx = cells.findIndex((c) => SEP_CELL.test(c));
  if (sepIdx < 0 || cells.length < 4) return null;
  let start = sepIdx;
  while (start > 0 && SEP_CELL.test(cells[start - 1])) start--;
  let end = sepIdx;
  while (end < cells.length && SEP_CELL.test(cells[end])) end++;
  const cols = end - start;
  const head = cells.slice(0, start);
  if (head[head.length - 1] === '') head.pop();
  const body = cells.slice(end);
  if (body[0] === '') body.shift();
  if (head.length !== cols || body.length < cols) return null;
  // 整张表全是空单元格（原本只放图片，图片已被去掉）：直接省略。
  if (body.every((c) => c === '')) return { lines: [], dropped: true };
  const lines = [
    '| ' + head.join(' | ') + ' |',
    '| ' + cells.slice(start, end).join(' | ') + ' |',
  ];
  let i = 0;
  while (i < body.length) {
    const row = body.slice(i, i + cols);
    i += cols;
    lines.push('| ' + row.join(' | ') + ' |');
    while (i < body.length && body[i] === '') i++;
  }
  return { lines, dropped: false };
}
function splitInlineTables(text) {
  return text
    .split('\n')
    .map((line) => {
      if (!line.includes('|') || !/-{2,}/.test(line)) return line;
      const first = line.indexOf('|');
      const last = line.lastIndexOf('|');
      if (last <= first) return line;
      const segment = line.slice(first, last + 1);
      const parsed = parseInlineTable(segment);
      if (!parsed) {
        // 列数对不上（数据被截断等）：降级成去掉竖线的普通文字。
        const plain = segment
          .split('|')
          .map((c) => c.trim())
          .filter((c) => c && !SEP_CELL.test(c))
          .join(' ');
        return line.slice(0, first) + plain + line.slice(last + 1);
      }
      const before = line.slice(0, first).trim();
      const after = line.slice(last + 1).trim();
      const parts = [];
      if (before) parts.push(before);
      if (!parsed.dropped) parts.push(parsed.lines.join('\n'));
      if (after) parts.push(after);
      return parts.join('\n\n');
    })
    .join('\n');
}

// 被压成一行的编号步骤："1. 甲 2. 乙 3. 丙"。找到从 1 开始连续递增的一串编号，
// 把它们拆回各自一行，marked 才能生成真正的有序列表。
const NUM_MARK = /(^|\s)(\d+)\.\s+/g;
function splitInlineLists(text) {
  let changed = true;
  let s = text;
  while (changed) {
    changed = false;
    s = s
      .split('\n')
      .map((line) => {
        if (!/(^|\s)1\.\s+/.test(line)) return line;
        const marks = [];
        const re = new RegExp(NUM_MARK.source, 'g');
        let m;
        while ((m = re.exec(line))) {
          marks.push({ num: Number(m[2]), start: m.index + m[1].length, end: re.lastIndex });
        }
        let best = null;
        for (let i = 0; i < marks.length; i++) {
          if (marks[i].num !== 1) continue;
          let j = i;
          while (j + 1 < marks.length && marks[j + 1].num === marks[j].num + 1) j++;
          if (j > i && (!best || j - i > best[1] - best[0])) best = [i, j];
        }
        if (!best) return line;
        const [a, b] = best;
        const before = line.slice(0, marks[a].start).trim();
        const steps = [];
        for (let k = a; k <= b; k++) {
          const stop = k < b ? marks[k + 1].start : line.length;
          steps.push(line.slice(marks[k].start, stop).trim());
        }
        const after = b + 1 < marks.length ? line.slice(marks[b + 1].start).trim() : '';
        changed = true;
        return [before, steps.join('\n'), after].filter(Boolean).join('\n\n');
      })
      .join('\n');
  }
  return s;
}

// 被压成一行的勾选清单："- [x] 甲 - [ ] 乙"。每个勾选项单独成行，
// marked 会生成任务列表，消毒时转成 ☑ / ☐。
function splitInlineTasks(text) {
  return text
    .split('\n')
    .map((line) => {
      if ((line.match(/\[( |x|X)\]/g) || []).length < 2) return line;
      return line.replace(/\s+-\s+(?=\[(?: |x|X)\]\s)/g, '\n- ');
    })
    .join('\n');
}

// 按空行切块，处理 [!KIND] 提示标记：标记之前的文字仍是普通段落，
// 标记到该段结尾的文字变成 GitHub 风格的引用块，后续再转成提示卡片。
const ALERT_RE = /\[!(IMPORTANT|CAUTION|WARNING|NOTE|TIP)\]\s*\\?\s*/g;
function toBlocks(text) {
  const out = [];
  for (const block of text.split(/\n{2,}/)) {
    if (block.startsWith('>')) {
      out.push(block);
      continue;
    }
    const marks = [];
    const re = new RegExp(ALERT_RE.source, 'g');
    let m;
    while ((m = re.exec(block))) {
      marks.push({ idx: m.index, end: m.index + m[0].length, kind: m[1] });
    }
    if (!marks.length) {
      out.push(block);
      continue;
    }
    let cursor = 0;
    marks.forEach((mk, i) => {
      const before = block.slice(cursor, mk.idx).trim();
      if (before) out.push(before);
      const stop = i + 1 < marks.length ? marks[i + 1].idx : block.length;
      const after = block.slice(mk.end, stop).trim();
      if (after) {
        out.push(`> [!${mk.kind}]\n> ` + after.split('\n').map((l) => l.trim()).join('\n> '));
      }
      cursor = stop;
    });
  }
  return out;
}

async function renderWithMarked(text) {
  const { Marked } = await import('marked');
  const md = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      // 数据里没有可信的原始 HTML：一律转义成文字显示。
      html({ text: raw }) {
        return escapeHtml(raw);
      },
      // 只放行 http(s) 链接，其余协议退化成纯文字。
      link({ href, title, tokens }) {
        const inner = this.parser.parseInline(tokens);
        if (!/^https?:\/\//i.test(href || '')) return inner;
        const t = title ? ` title="${escapeHtml(title)}"` : '';
        return `<a href="${escapeHtml(href)}"${t}>${inner}</a>`;
      },
    },
  });
  return md.parse(text, { async: false });
}

// 无 DOM 的标签白名单消毒：只留下 ALLOWED 里的标签、去掉全部属性；
// 把 GitHub alert 引用块改写成带样式的提示卡片；表格包一层横向滚动容器。
function sanitize(html) {
  html = html.replace(
    /<blockquote>\s*<p>\[!(IMPORTANT|CAUTION|WARNING|NOTE|TIP)\]\s*([\s\S]*?)<\/p>([\s\S]*?)<\/blockquote>/g,
    (m, kind, inner, rest) => {
      const k = ALERT_KIND[kind];
      const body = (inner + (rest || '')).trim();
      return `<aside class="md-alert md-alert-${k}" role="note"><strong class="md-alert-title">${ALERT_LABEL[k]}</strong><div class="md-alert-body">${body}</div></aside>`;
    },
  );
  html = html.replace(/<input[^>]*type="checkbox"[^>]*>\s*/gi, (m) =>
    m.includes('checked') ? '☑ ' : '☐ ',
  );
  html = html.replace(
    /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g,
    (m, slash, tag, attrs) => {
      const name = tag.toLowerCase();
      if (name === 'aside') return m;
      if (name === 'div') return attrs.includes('md-alert') ? m : slash ? '</div>' : '<div>';
      if (name === 'strong' && attrs.includes('md-alert-title')) return '<strong class="md-alert-title">';
      if (!ALLOWED.has(name)) return '';
      if (slash) return VOID.has(name) ? '' : `</${name}>`;
      if (name === 'pre') return '<pre tabindex="0">';
      if (name === 'th') return '<th scope="col">';
      if (name === 'a') {
        const href = decodeEntities((attrs.match(/\bhref="([^"]*)"/) || [])[1] || '');
        if (!/^https?:\/\//i.test(href)) return '';
        return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">`;
      }
      return `<${name}>`;
    },
  );
  // 表头首格留空（常见于左侧是行标题的对比表）时，屏幕阅读器会念出一个空白列名；
  // 这类空表头改成普通单元格，不影响视觉对齐。
  html = html.replace(/<th(?: scope="col")?>\s*<\/th>/g, '<td></td>');
  html = html.replace(
    /<table>([\s\S]*?)<\/table>/g,
    '<div class="md-table-wrap" tabindex="0"><table>$1</table></div>',
  );
  return html.trim();
}

// 判断是否含有需要 Markdown 解析的结构；纯文本直接按段落输出。
const MD_HINT =
  /(\*\*|__|`[^`]+`|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|\[!(IMPORTANT|CAUTION|WARNING|NOTE|TIP)\]|^\s{0,3}#{1,6}\s|^\s{0,3}[-*+]\s|^\s{0,3}\d+\.\s|^\s{0,3}>\s|\|.*\|)/m;

export async function renderMarkdown(raw) {
  const text = normalizeInput(raw);
  if (!text) return '';
  const structured = splitInlineLists(splitInlineTasks(splitInlineTables(text)));
  if (!MD_HINT.test(structured)) {
    return structured
      .split(/\n{2,}/)
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
      .join('');
  }
  const blocks = toBlocks(structured);
  const html = await renderWithMarked(blocks.join('\n\n'));
  return sanitize(html);
}
