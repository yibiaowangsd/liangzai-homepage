# 站点开发

主站使用 Next.js App Router、React 19 和 TypeScript，Vinext 与 Vite 负责生成 Cloudflare Worker 和静态资源。仓库内另有独立的新闻 Worker 与发布流程。

## 页面与数据

| 目录或文件 | 维护内容 |
| --- | --- |
| `app/layout.tsx`、`app/globals.css` | 站点外框、宽度、字体、颜色和无障碍基础样式 |
| `app/experience/` | `SiteChrome` 显示主导航与页脚，`project-groups.ts` 维护顺序，`destinations.ts` 维护搜索别名，`PageIntro` 维护内页标题 |
| `app/i18n/` | 导航、搜索、首页与作者页的八种语言。站内文章保留原语言 |
| `app/page.tsx`、`app/studio/` | 首页优先展示最新研究和三个实验入口。精选简报不可用时，改用专题索引的带日期存档，链接到本地进展摘要 |
| `app/news/` | 按日浏览、文章、日历、周报、订阅和审核。文章 URL 传递日期或页码以及栏目 |
| `news/`、`news-worker/` | 新闻来源、规则、归档、API、D1 与推送。涉及发布时先读 [新闻说明](news/README.md) |
| `app/research/`、`research/` | 在 `entries.ts` 注册研究稿。全文检索和文章返回链接保留筛选条件 |
| `app/topics/` | 开发、类型检查和构建前从已存档新闻与报告生成索引。追踪与阅读进度保存在浏览器 |
| `app/knowledge/` | 四类工程问题、标准、工具与研究索引。通过 `fields.ts` 调整关联 |
| `app/notebook/` | 手记模型、本地存储和 JSON 备份，未授权时不保存或发送表单数据 |
| `app/research/tlcp-benchmark/` | 计时口径、CSV 和分位数计算。演示数据不能作为用户测量结果保存 |
| `app/tracking/` | 标准、实现、性能和政策资料。核对来源和资料日期后再更新快照 |
| `app/visual/` | `chapters.ts` 维护时间线、步骤和来源，`VisualBook.tsx` 管理练习、分步讲解与章节链接，主站与实验室通过 `public/assets/visual-search.js` 共享搜索别名。图解算例由 `tests/visual-*.test.mjs` 和 `scripts/check-visual.mjs` 核对 |
| `app/pqc-arsenal/` | `catalog.ts` 维护原理、参数与跳转规则。首页示例直接复用该目录 |
| `public/pqc-practice/` | 独立静态实验室、接入记录、WASM 与来源说明。同步维护两个 HTML 页的导航和 `navigation.js` 的搜索入口 |
| `app/naiwa-certificate/`、`worker/naiwa-authority.ts` | 七步证书实验、签发服务和验证。保持旧证书标识、领取码、接口和持久对象绑定兼容 |
| `app/about/` | 作者公开经历、技术方向与 GitHub |
| `next.config.ts` | 已退役页面的书签跳转。原有非技术页面统一回到首页 |

研究搜索使用本站 POST /research/lookup 读取公开研究全文，主站和独立实验室共用 `public/assets/news-search.js`。新闻关注仅对已有列表排序。

修改主导航时，同步检查站点目录、语言字典与独立实验室。首页转子图由 `node scripts/rotors.mjs` 生成，作为静态 SVG 使用。中文题字和署名使用 Ma Shan Zheng 的九字子集，原字体来自 [Google Fonts](https://github.com/google/fonts/tree/main/ofl/mashanzheng)，许可见 `public/assets/type/OFL.txt`。

实验室在 `app.js` 中将目录浏览和实验选择分开。切换实际参数时清除旧结果，链接只记录公开算法标识、参数集和适用的哈希方案。更改静态脚本或样式时，同步更新两个入口及模块引用的版本号。

## 本地验证

使用 Node.js ≥ 22.13 与锁文件安装依赖。

```bash
npm ci
npm run typecheck
npm run lint
npm test
git diff --check
```

`npm test` 生成 `dist/`，核验 Worker 入口和托管清单，再运行 `tests/*.test.mjs`。测试以本地数据隔离外部请求，具体见 [测试说明](tests/README.md)。开发时使用 `npm run dev`。可单独运行 `npm run build` 后检查页面。

```bash
npm run test:layout -- --projects --screenshots
node scripts/check-news-calendar.mjs
node scripts/check-news-journey.mjs
node scripts/check-subscriptions.mjs
```

页面检查需要 Playwright 浏览器。在已安装 Chromium 的环境中，可将 `CHROMIUM_PATH` 指向可执行文件。布局脚本默认覆盖更多屏宽，`--projects` 选取 320、390、768、1024 和 1440 像素，`--journeys` 仅执行操作流程。测试生成的截图在 `outputs/`，不提交到 Git。订阅测试使用本地模拟数据，不会发送真实通知。

## 发布

合入 `main` 后检查 GitHub 的 Workers Builds 结果，随后访问主域名核对页面和资源。新闻 Worker 有独立的发布工作流。保留 `.openai/hosting.json` 的既有项目配置。
