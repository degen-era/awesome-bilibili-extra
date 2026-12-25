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
  linux: 'linux', apple: 'apple', mac: 'apple', ios: 'apple',
};

export const iconSvg = (icon: string) => ICON_SVG[icon.toLowerCase()] || null;
