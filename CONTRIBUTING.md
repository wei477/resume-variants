# 贡献指南

欢迎提交模板、修复问题、改进文案。参与前请先读 [README](README.md) 与 [导出格式说明](docs/导出格式说明.md)。

## 提交模板

一个目录 = 一套模板，放在 `src/templates/<id>/`：

```
src/templates/my-style/
  meta.json      # 必填
  Template.tsx   # 必填，通常只有一行 <ResumeDoc {...props} />
```

`meta.json` 必填字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 与目录名一致，CSS 变体名为 `.rs-v-<id>` |
| `name` | string | 展示名，4–6 字 |
| `style` | string | 风格类型（对应方案表格里的分类） |
| `group` | string | 模板库分组：`通用与 ATS 友好` / `带侧栏 / 多栏` / `按岗位优化` / `风格化` |
| `fit` | string | 适用岗位或场景 |
| `description` | string | 一句话说明，40 字以内 |
| `singlePage` | boolean | 是否建议单页 |
| `layout` | `single` \| `aside-right` \| `aside-left` | 布局 |
| `asideSections` | SectionKey[] | 放进侧栏的模块 |
| `priority` | SectionKey[] | 强制前置的模块 |
| `header` | `left` \| `center` \| `band` \| `aside` \| `serif` | 页眉样式 |
| `accent` | string | 设计主色（#rrggbb） |
| `supportsAvatar` | boolean | 是否展示头像 |
| `order` | number | 模板库排序 |

### 必须一起提交的内容

1. **样式变体**：在 `src/templates/resume.css` 里新增 `.rs-v-<id>` 段落，不要改公共样式。
2. **渲染截图**：用示例数据导出的 PDF 首页截图，放在 `docs/templates/<id>.png`。
3. **自检结果**：在 PR 描述里贴出以下三项结论。

### 自动检查（PR 会被卡住）

- `npm run typecheck` 通过
- `npm run build` 通过
- 示例数据在本模板下：不溢出（每页严格 210×297mm）、无标题孤立在页尾、无内容被截断
- 中文不出现豆腐块（用系统字体栈，不要引入未授权字体）

## 提交代码

1. Fork，从 `main` 切分支：`feat/template-xxx` 或 `fix/xxx`
2. 提交前本地跑 `npm run typecheck && npm run build`
3. PR 描述写清：改了什么、为什么、怎么验证的
4. 不要提交 `dist/`、`node_modules/`、任何真实个人信息或密钥

## 提交问题

用 Issues，附带：浏览器与版本、复现步骤、期望结果、实际结果（截图更好）。

## 许可证

提交即表示同意以 MIT 许可证发布你的贡献。新增第三方素材（字体、图标）必须同时更新 `NOTICE` 并确认许可证允许商用与再分发。
