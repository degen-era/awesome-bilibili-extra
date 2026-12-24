# 贡献说明

确保你提交的 pull request 符合以下几条:

- 确保你提交的项目与现有条目不重复；
- 确保你提交的项目有至少能用的说明文档；
- 为每个项目单独提交 PR；
- PR 标题格式为`添加项目：项目名`/`修复项目：项目名`；
- 项目描述一句话说清用途，不要太长。

## 收录方法（新结构）

每个项目一个目录。复制模板目录并改名、填写：

```text
projects/<slug>/
  project.json   # 项目元数据
  assets/        # 图标、截图放这里（没有就保留 .gitkeep）
```

- `<slug>` 全局唯一、全小写连字符：GitHub 项目用 `owner-repo`（如 `mengdehong-giligili`），GreasyFork 脚本用 `greasyfork-<脚本ID>`；与 `project.json` 里的 `slug` 字段一致。项目日后改名/迁移不改 slug。
- `project.json` 字段见 [`schema/project.schema.json`](schema/project.schema.json)，示例：

```json
{
  "$schema": "../../schema/project.schema.json",
  "slug": "owner-repo",
  "name": "项目名",
  "link": "owner/repo",
  "from": "github",
  "description": "一句话说清这个项目是什么、解决什么问题",
  "category": "other",
  "icons": ["ts"],
  "tags": [],
  "status": "active",
  "addedAt": "2026-01-01",
  "updatedAt": null,
  "assets": {
    "icon": null,
    "screenshots": []
  }
}
```

- `link`：`from` 为 `github` 时填 `owner/repo`；为 `greasyfork` 时填脚本数字 ID。
- `category`：`projects/categories.json` 里定义的分类 id 之一。
- `icons`：语言/平台徽标键，可选 `py`、`node`、`ts`、`js`、`jar`、`springboot`、`c#`、`c`、`c++`、`php`、`rust`、`dart`、`shell`、`kotlin`、`vue`、`svelte`、`swift`、`flutter`、`go`、`exe`（Windows 可执行）、`cli`、`docker`、`web`、`android`、`linux`、`mac`、`ios`。
- `assets.icon` / `assets.screenshots` 填 `assets/` 下的文件名；详情页 OG 图优先用图标/首张截图。
- 上游超过 90 天未更新的项目会在在线清单中下架隐藏，恢复更新后自动重新显示；`staleExempt` 豁免字段为维护者专用，投稿时不要填写。
- 提交前本地校验：`node src/validate-projects.js`；本地预览站点：`node src/build-site.js` 后打开 `_site/index.html`。

感谢您的贡献！
