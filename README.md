# Awesome Bilibili Extra

[![Awesome](https://awesome.re/badge.svg)](https://github.com/degenerate-era/awesome-bilibili-extra)
[![项目状态巡检](https://github.com/degenerate-era/awesome-bilibili-extra/actions/workflows/project-status.yml/badge.svg)](https://github.com/degenerate-era/awesome-bilibili-extra/actions/workflows/project-status.yml)
[![License: Unlicense](https://img.shields.io/badge/license-Unlicense-blue.svg)](LICENSE)
[![在线清单](https://img.shields.io/badge/在线清单-GitHub%20Pages-2ea44f.svg)](https://degenerate-era.github.io/awesome-bilibili-extra/)

> 收集让我们在使用哔哩哔哩时更加方便的浏览器扩展、油猴脚本与程序，按用途分类，持续巡检维护。
>
> A curated list of browser extensions, userscripts and tools that make Bilibili better to use, grouped by purpose and kept up to date with regular checks.

## 在线清单

项目清单不再放在 README 里，全部在站点上，支持分类导航、搜索，每个项目有独立详情页：

**<https://degenerate-era.github.io/awesome-bilibili-extra/>**

> 定期复核结果见[项目状态与归档](https://github.com/degenerate-era/awesome-bilibili-extra/blob/automation/project-status/STATUS_ARCHIVE.md)。

## 数据结构

每个项目一个目录，元数据与资产自包含：

```text
projects/
  categories.json          # 分类定义（id / 名称 / 顺序）
  <slug>/
    project.json           # 项目元数据（见 schema/project.schema.json）
    assets/                # 图标、截图等资产（.gitkeep 占位）
schema/
  project.schema.json      # project.json 的 JSON Schema
src/
  build-site.js            # 由 projects/ 生成站点（列表页 + 详情页）
  validate-projects.js     # 数据校验（CI 运行）
```

`slug` 全局唯一且与目录名一致；项目改名或迁移时只更新 `project.json` 的 `link`/`name`，不改 slug，保证详情页 URL 稳定。

## 收录标准

- 与哔哩哔哩使用体验直接相关：扩展、脚本、客户端、下载与直播工具、开发库等；
- 项目真实维护中：未归档、未停维，有可用的说明文档；
- 开源并有明确许可证；
- 与已有条目不重复，描述一句话说清用途。

## 维护方式

- 数据源为 `projects/<slug>/project.json`，站点由 GitHub Actions 从数据源生成；
- 定期巡检全部条目：已删库、已归档的项目直接移除，不保留历史；迁移或改名的项目更新链接与名称；
- 新项目经核验后以 PR 提审，合并后自动更新在线清单；
- 本 README 由模板 `README_RAW.md` 渲染生成，请勿直接编辑 README。

## 贡献

请查看[贡献指南](CONTRIBUTING.md)。简而言之：在 `projects/` 下新建 `<slug>/` 目录，复制 `projects/_template/` 填写 `project.json`，PR 标题使用 `添加项目：项目名`。

## 许可证

本清单以 [Unlicense](LICENSE) 发布；各收录项目遵循其自身许可证。

## 致谢

本仓库源自 [HCLonely/awesome-bilibili-extra](https://github.com/HCLonely/awesome-bilibili-extra)，感谢原作者与所有贡献者。
