# 简历分身 · Resume Variants

> 填一次资料，生成多份不同模板、不同岗位的简历。纯浏览器运行，数据不上传。

[![Deploy](https://github.com/wei477/resume-variants/actions/workflows/deploy.yml/badge.svg)](https://github.com/wei477/resume-variants/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

在线使用：**https://wei477.github.io/resume-variants/**

---

## 目录

- [功能简介](#功能简介)
- [安装与运行](#安装与运行)
- [使用示例](#使用示例)
- [导出格式](#导出格式)
- [配置说明](#配置说明)
- [项目结构](#项目结构)
- [依赖说明](#依赖说明)
- [模板开发](#模板开发)
- [部署](#部署)
- [隐私设计](#隐私设计)
- [许可证与选择理由](#许可证与选择理由)
- [自测清单](#自测清单)

---

## 功能简介

**内容与样式彻底分离**：你只维护一份结构化资料，模板只负责排版，「批量生成」就是「资料 × 模板 × 岗位」的组合。

| 能力 | 说明 |
| --- | --- |
| 分模块表单 | 个人信息、简介、教育、经历、项目、技能、奖项、证书；模块可拖拽排序、可折叠，条目也可拖拽 |
| 16 套模板 | 通用：经典单栏、极简黑白、欧标表格；多栏：左右双栏、紧凑双栏、对称双栏、深色侧栏；岗位：校招一页纸、技术岗；风格：时间轴、卡片分块、大字报、左侧色带、引文式、设计创意、学术 CV |
| 主题变量 | 主色、字号、行距、页边距、模块间距、字体、简历语言（中/英） |
| 实时预览 | A4 逐页渲染，页数、孤页提示即时可见 |
| 智能分页 | 标题不孤立在页尾、条目不被截断、跨页自动补「（续）」 |
| 一页压缩 | 检测「孤页」，一键收紧字号与间距，8.5 磅保底，可撤销 |
| 岗位定制 | 粘贴 JD → 抽取关键词 → 覆盖率 `x/y` + 命中/缺失清单 → 要点与技能重排 |
| 批量生成 | 模板 × 岗位矩阵，进度条，打包 zip，命名 `姓名_岗位_模板名.pdf` |
| 多格式导出 | PDF（矢量 / 图片+文字层）、Word、HTML、PNG、Markdown、TXT、JSON |
| 简历体检 | 联系方式、篇幅、经历空档、量化比例、重复标点、全角数字 |
| 本地优先 | IndexedDB 自动保存，JSON 导入导出，无痕模式降级 localStorage |
| PWA | 可安装、可离线打开（首次访问后） |
| AI（可选） | 默认本地规则不联网；填入自己的 API Key 后才调用模型，建议逐条接受 |

---

## 安装与运行

需要 **Node.js ≥ 20**。

```bash
git clone https://github.com/wei477/resume-variants.git
cd resume-variants
npm install
npm run dev          # http://localhost:5173
```

构建与本地预览：

```bash
npm run build        # 类型检查 + 生产构建到 dist/
npm run preview      # 用 4173 端口预览构建产物
```

### npm scripts

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 开发服务器（HMR） |
| `npm run build` | `tsc --noEmit` + `vite build` |
| `npm run preview` | 预览构建产物 |
| `npm run typecheck` | 只做类型检查 |
| `npm run assets` | 把 `assets/` 里的 base64 资源还原成 `public/` 下的字体与图标（`dev`/`build` 前自动执行） |
| `npm run ai` | 可选：启动自托管的 AI 转发服务（本地开发用，Pages 部署不需要） |
| `npm run font` | 可选：重新生成 PDF 文字层用的中文字体子集（需要 Python + fonttools） |

---

## 使用示例

### 场景一：一份资料，投三个岗位

1. 打开站点 → 点「载入中文示例」（或「Load English sample」）先看效果，也可以直接填写。
2. 左侧按模块填资料。每条要点建议用「动作 + 方法 + 结果」写，并打上标签（如 `后端`、`数据`）。
3. 切到「岗位版本」→ 粘贴目标岗位的 JD → 点「分析并生成版本」。
   右侧会给出：覆盖 `11/12 关键词`、命中清单、缺失清单、以及导出时的重排说明。
4. 对每个想投的岗位重复第 3 步，得到多个版本。
5. 切到「批量导出」→ 勾选 3 套模板 × 3 个岗位 → 选格式 → 「生成 9 份并打包」。
6. 得到 `姓名_简历合集_2026-12-01.zip`，里面是 `姓名_岗位_模板名.pdf`。

### 场景二：投递前压到一页

1. 预览顶部出现「第 2 页只有 15% 的内容，看起来是「孤页」。压缩到 92% 就能放下一页」。
2. 点「压到一页」→ 字号与间距整体收紧，页数变为 1。
3. 不满意点「撤销压缩」还原。
4. 如果提示「已压到 9 磅下限，仍有 2 页」，说明再压会影响阅读，请删减内容。

### 场景三：需要 HR 改字，交付 Word

1. 顶栏「导出 PDF」→ 导出中心 → 左侧选「Word」。
2. 右侧会写明：保留全部文字、层级、要点、超链接、右对齐日期；双栏会重排为单栏。
3. 点「导出 DOCX」，得到 `姓名_岗位_模板名.docx`，可直接在 Word 里编辑。

### 场景四：备份与换设备

设置 → 「导出 JSON」得到 `姓名.json`；在新设备导入即可，包含标签与头像。

### 场景五：英文简历

外观面板 → 简历语言选 `English` → 模块标题变为 Summary / Experience / Education…，日期里的「至今」自动变成 `Present`，字体切到拉丁栈。
正文内容仍需你自己写（可用「Load English sample」看效果）。

---

## 导出格式

| 格式 | 单份 | 批量 | 定位 | 保留 | 取舍 |
| --- | --- | --- | --- | --- | --- |
| PDF · 矢量 | ✅ | — | 投递首选 | 完整版式、文字可选中、链接可点 | 需在打印对话框选「另存为 PDF」 |
| PDF · 直接下载 | ✅ | ✅ | 一键下载 | 版式 + 不可见文字层 + 链接热区 | 文字不可直接选中，体积 3–6 倍 |
| Word `.docx` | ✅ | ✅ | 二次编辑 | 全部文字、层级、要点、超链接 | 双栏重排为单栏、色块不保留 |
| HTML 单文件 | ✅ | ✅ | 双击即看 | 与 PDF 一致的排版、可打印 | 依赖阅读设备字体 |
| PNG | ✅ | ✅ | 发消息/作品集 | 2 倍分辨率完整版式 | 不可检索，多页打包 zip |
| Markdown | ✅ | ✅ | 版本管理 | 标题层级、列表、链接 | 无颜色分栏 |
| TXT | ✅ | ✅ | 粘贴招聘表单 | 全部文字 | 无排版 |
| JSON | ✅ | — | 数据备份 | 完整模型，可回导 | 不是简历文件 |

完整规范（入口交互、命名规则、每种格式的验收方式、边界情况）见 **[docs/导出格式说明.md](docs/导出格式说明.md)**。

---

## 配置说明

配置通过环境变量（Vite 约定）。复制模板：

```bash
cp .env.example .env.local
```

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `BASE_PATH` | `/` | 部署路径前缀。GitHub Pages 项目页填 `/resume-variants/`；自定义域名留空 |
| `VITE_AI_ENABLED` | `false` | 是否允许浏览器直连 Anthropic。关闭时 CSP 为 `connect-src 'self'`，页面不会发出任何对外请求 |

示例：

```bash
# 部署到 GitHub Pages 项目页
BASE_PATH=/resume-variants/ VITE_AI_ENABLED=true npm run build

# 本地/自有域名
npm run build
```

### AI 润色（可选）

默认**不联网**，走本地规则引擎（弱动词、缺量化、空词、第一人称、篇幅）。

要接真模型，有两种方式：

1. **自带 Key（推荐，纯静态可用）**
   设置 → 「AI 润色」→ 填入自己的 Anthropic API Key → 保存。
   Key 只存在本机 localStorage，不随 JSON 导出；点「用 AI 重新分析」时简历文本才会直接发给 Anthropic，费用由你的账号承担。
   需要构建时带 `VITE_AI_ENABLED=true`，否则 CSP 会拦下请求。

2. **自托管转发（可选）**
   ```bash
   ANTHROPIC_API_KEY=sk-xxx AI_MODEL=claude-haiku-4-5 node server/index.mjs
   ```
   该服务同时托管 `dist/`，自带每 IP 每日限额。纯静态部署用不到。

无论哪种方式，提示词都写死了三条约束：不新增事实、缺量化只给追问、只输出 JSON；所有改动以建议形式逐条接受。

---

## 项目结构

```
resume-variants/
├── src/
│   ├── components/          UI 组件
│   │   ├── ResumeForm.tsx   分模块表单（可拖拽、可折叠）
│   │   ├── PreviewPane.tsx  A4 预览、缩放、孤页提示、外观面板
│   │   ├── ExportCenter.tsx 导出中心（8 种格式的统一入口）
│   │   ├── AiDrawer.tsx     写作助手（润色 / 岗位匹配 / 篇幅 / 体检）
│   │   └── ui.tsx           按钮、表单、弹窗、Toast 等基础件
│   ├── lib/
│   │   ├── export/          导出实现：pdf / docx / html / textout / formats
│   │   ├── jd.ts            岗位定制规则引擎（关键词抽取与覆盖率）
│   │   ├── order.ts         章节顺序随工作年限自动调整
│   │   ├── health.ts        简历体检
│   │   ├── ai.ts            本地规则建议 + 可选 AI 调用
│   │   ├── labels.ts        中英文模块名
│   │   ├── render.tsx       模板离屏渲染
│   │   ├── storage.ts       IndexedDB（降级 localStorage）
│   │   └── print.ts         系统打印通道
│   ├── pages/               编辑 / 模板库 / 岗位版本 / 批量导出 / 设置
│   ├── store/               Zustand + 持久化
│   ├── templates/           16 套模板 + 共享渲染引擎（ResumeDoc / blocks / resume.css）
│   └── types/               数据模型
├── public/
│   ├── fonts/               字体子集（构建前由 assets/ 还原）+ OFL 许可证
│   ├── icons/               PWA 图标（同上）
│   ├── manifest.webmanifest
│   └── sw.js                Service Worker
├── scripts/
│   ├── prepare-assets.mjs   base64 → 二进制
│   └── build-font-subset.py 字体子集构建
├── server/index.mjs         可选：静态托管 + AI 转发
├── docs/                    导出格式说明、修改建议
├── assets/                  字体与图标的 base64 源（可审查、可 diff）
└── .github/workflows/       构建与 GitHub Pages 部署
```

---

## 依赖说明

### 运行时依赖

| 包 | 版本 | 用途 | 为什么选它 |
| --- | --- | --- | --- |
| `react` / `react-dom` | 19 | UI | 生态最成熟，模板可用 JSX + CSS 直接表达 |
| `zustand` | 5 | 状态管理 | 体积极小，且能手动控制持久化时机（用于显示真实的「已保存」时间） |
| `react-hook-form` | 7 | 表单 | 非受控输入，每个条目一个独立小表单，避免预览随每次击键重排 |
| `jspdf` | 3 | PDF 生成 | 同时支持「图片 + 自定义 TTF + 不可见文字 + 链接注解」的浏览器库 |
| `jszip` | 3 | 批量打包 | 纯浏览器 zip，无需服务端 |
| `docx` | 9 | Word 导出 | 生成真正的 .docx（非 HTML 改名），支持段落样式、制表位、超链接 |
| `html-to-image` | 1 | 栅格化兜底 | 仅在 SVG 方案失败时使用 |

### 开发依赖

`vite`、`typescript`、`tailwindcss`、`postcss`、`autoprefixer`、`@types/*`、`playwright-core`（本地截图验证）、`pdf-parse`（验证 PDF 文字层）、`@expo-google-fonts/noto-sans-sc`（字体子集源）。

### 体积

| 项 | 大小 |
| --- | --- |
| 首屏 JS（gzip） | 约 171 KB |
| 首屏 CSS（gzip） | 约 9 KB |
| PDF 库（按需加载，gzip） | 134 KB |
| Word 库（按需加载，gzip） | 52 KB |
| 中文字体子集（仅导出 PDF 时加载） | 1.15 MB |

---

## 模板开发

一个目录 = 一套模板：

```
src/templates/my-style/
  meta.json      # 名称、适用岗位、是否单页、布局、主色、分组、排序
  Template.tsx   # 通常只有一行 <ResumeDoc {...props} />
```

再在 `src/templates/resume.css` 里写 `.rs-v-my-style` 变体。注册表用 `import.meta.glob` 自动发现，**不需要改任何业务代码**。

| 字段 | 说明 |
| --- | --- |
| `layout` | `single` / `aside-right` / `aside-left` |
| `asideSections` | 放进侧栏的模块 |
| `priority` | 强制前置的模块（如校招把教育提前） |
| `header` | `left` / `center` / `band`（整幅色块）/ `aside` / `serif` |
| `group` | 模板库中的分类 |

贡献流程见 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## 部署

### GitHub Pages（推荐）

仓库已包含 `.github/workflows/deploy.yml`：推到 `main` 会自动跑类型检查、构建、上传并发布。

首次需要在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。

工作流里已经设置：

```yaml
BASE_PATH: /${{ github.event.repository.name }}/
VITE_AI_ENABLED: 'true'
```

### 其他静态托管

`npm run build` 后把 `dist/` 整个上传即可（Vercel、Netlify、Cloudflare Pages、对象存储都行）。若不是部署在根路径，记得设置 `BASE_PATH`。

### 自托管（含 AI 转发）

```bash
npm run build
ANTHROPIC_API_KEY=sk-xxx node server/index.mjs   # 默认 8787 端口
```

---

## 隐私设计

简历包含手机号、邮箱和完整履历，属于高度个人信息。

- **默认只存本地**：IndexedDB（不可用时降级 localStorage），没有账号、没有后端。
- **三处告知**：顶栏徽标、空状态文案、设置页完整说明。配置 AI Key 后徽标变为「AI 已启用」。
- **CSP 可验证**：默认构建注入 `connect-src 'self'`，浏览器层面禁止一切对外请求；只有 `VITE_AI_ENABLED=true` 时才放行 `api.anthropic.com`。
- **无统计脚本**：不接入任何第三方统计、字体 CDN、图标库。
- **导出全部本地完成**：PDF / Word / HTML / PNG 都在浏览器内生成。

详见 [SECURITY.md](SECURITY.md)。

---

## 许可证与选择理由

本项目采用 **[MIT License](LICENSE)**。

选择理由：

1. **这是工具，不是服务**。MIT 允许任何人自由使用、修改、商用、闭源分发，不强制衍生作品开源——对简历工具这种「用户拿去改一改自己用」的场景最友好。
2. **生态默认**。React、Vite、Tailwind、Zustand、jsPDF 等依赖都是 MIT，保持一致可以避免许可证兼容性讨论。
3. **署名要求温和**。只需保留版权声明，不会给使用者增加合规负担。
4. **与 GitHub Pages 的定位一致**。项目是免费开源工具，MIT 不设任何商业限制，也不会被误认为商业 SaaS。

不使用 GPL 的原因：GPL 会要求所有衍生作品开源，对「公司内部改一版自己用」的场景不友好。
不使用 Apache-2.0 的原因：它多了专利授权与变更声明义务，对本项目的收益不明显。

第三方素材与字体单独列在 [NOTICE](NOTICE)：Noto Sans SC 子集为 SIL OFL-1.1，允许嵌入与再分发，但不得单独售卖字体本身。

---

## 自测清单

```bash
npm run typecheck    # 0 错误
npm run build        # 构建通过，dist/ 内含 404.html、manifest、sw.js、fonts/
```

浏览器内：

1. 载入示例 → 预览完整，社招模板经历在教育之前
2. 依次切换 16 套模板 → 均正常，无标题孤立、无内容被截断
3. 内容超过一页 → 「孤页」提示 → 「压到一页」→ 1 页 → 可撤销
4. 导出中心 8 种格式逐个导出，文件名 `姓名_岗位_模板名.扩展名`
5. PDF：`pdftotext` 能提取姓名/邮箱/公司名；链接可点
6. Word：结构与 PDF 一致，日期右对齐，链接可点
7. HTML：双击打开与预览一致，`Ctrl+P` 为 A4
8. 批量：3 模板 × 2 岗位 → 6 份 zip
9. 粘贴 JD → 覆盖率为 `x/y`，命中/缺失清单正确
10. 设置 → 导出 JSON → 清空 → 导入 → 内容恢复
11. 切「English」→ 模块标题变英文、「至今」变 `Present`
12. 刷新任意页面不 404；断网后能打开（PWA）
13. 窄屏（<1024px）表单与预览可切换，无横向溢出
