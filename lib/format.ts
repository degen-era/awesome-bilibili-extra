// 纯函数格式化（服务端与客户端共用，不碰 fs）。
export const fmtNum = (n?: number | null) =>
  n == null
    ? '—'
    : n >= 10000
      ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')}万`
      : n >= 1000
        ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
        : String(n);

const ICON_SVG: Record<string, string> = {
  py: 'python', python: 'python', node: 'nodejs', nodejs: 'nodejs', ts: 'tsnode',
  typescript: 'tsnode', js: 'javascript', javascript: 'javascript', jar: 'openjdk',
  java: 'openjdk', springboot: 'springboot', 'spring-boot': 'springboot', 'c#': 'csharp',
  csharp: 'csharp', c: 'c', 'c++': 'cplusplus', cplusplus: 'cplusplus', php: 'php',
  rust: 'rust', dart: 'dart', sh: 'shell', shell: 'shell', kotlin: 'kotlin', vue: 'vue',
  svelte: 'svelte', swift: 'swift', flutter: 'flutter', exe: 'windows', cli: 'terminal',
  docker: 'docker', go: 'go', golang: 'go', web: 'edge', android: 'android',
  linux: 'linux', apple: 'apple', mac: 'apple', ios: 'apple', css: 'css3',
};

export const iconSvg = (icon: string) => ICON_SVG[icon.toLowerCase()] || null;

// 封面图是否更像 logo/图标而不是截图：这类图放进 16:7 的封面框会被裁掉一半，
// 展示时改用 contain 完整留白显示。
export const isLogoLike = (src?: string | null) => {
  if (!src) return false;
  const path = src.split(/[?#]/)[0].toLowerCase();
  if (path.endsWith('.svg')) return true;
  if (/\/icons?\//.test(path)) return true;
  const base = path.split('/').pop() || '';
  return (
    /(^|[-_.])(logo|icon|avatar|favicon|appicon|mark|badge)\d*([-_.]|$)/.test(base) ||
    /(^|[-_.])(32|48|64|96|128|180|192|256|512)([-_.]|$)/.test(base)
  );
};
