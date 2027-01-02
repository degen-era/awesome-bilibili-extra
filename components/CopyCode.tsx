'use client';
// 安装命令代码块 + 一键复制。复制失败（如旧浏览器不支持 Clipboard API）时
// 退回到临时 textarea + execCommand，仍失败就提示手动选中复制。
import { useEffect, useRef, useState } from 'react';
export default function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );
  async function copy() {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(code);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch {
        ok = false;
      }
    }
    if (!ok) return;
    setCopied(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  }
  return (
    <div className="code-wrap">
      <div className="code-bar">
        <span className="code-lang">安装命令</span>
        <button type="button" className="copy-btn" onClick={() => void copy()}>
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      <pre className="install-code" tabIndex={0}>
        {code}
      </pre>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? '命令已复制到剪贴板' : ''}
      </span>
    </div>
  );
}
