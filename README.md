# 量仔主页

Yibiao 的个人主页。首页以量仔和奶蛙为主角，按一天的四个时段串起简报、密码实践、角色和绘本。星空下的[作品地图](https://wangyibiao.com/#projects)与全站搜索（Ctrl / ⌘ K）共用五组入口，分别是前沿阅读、密码实践、日常工具、好奇游乐场和角色故事。新增栏目时需同步维护 `app/experience/project-groups.ts`、`app/experience/destinations.ts` 和各语言目录。

| 路由 | 内容 |
| --- | --- |
| `/` | 互动首屏、作品地图、最新简报、可跳转的算法参数表与睡前故事 |
| `/storybook` | 11 页绘本、逐页旁白、插图放大与本地续读，可从电台跳到对应页 |
| `/archive`、`/milk-family/[member]` | 角色档案、故事与技术方向 |
| `/models` | 切换双人和单人模型，旋转、缩放及照片预览 |
| `/naiwa-certificate` | 分步准备 CSR、查看证书字段、签发与验签教学 |
| `/research` | 研究全文检索、标签筛选、文章提纲与来源 |
| `/sidequests` | 小工具与互动作品索引 |
| `/sound-room`、`/time-desk` | 环境混音和专注计时、多时区会议规划 |
| `/play` | 游乐场入口 |
| `/daily-play`、`/pet`、`/pixel-postcard` | 星阵点灯、星团小屋、像素画与明信片导出 |
| `/pqc-arsenal` | ML-KEM、ML-DSA、SLH-DSA、FN-DSA 的教学交互 |
| `/pqc-practice` | PQC 武器实战：18 组 NIST 标准算法参数组合（ML-KEM、ML-DSA、SLH-DSA）；2026 年国内征集的 119 个候选和 586 个参数实例（含团队成员），其中 80 个候选、325 组参数已登记并收录可运行的提交源码 WASM；密钥封装、签名、密钥交换与哈希在同一工作台选择 |
| `/topics` | 技术进展档案：按对象阅读跨日期进展，追踪未读与报道修订，关联原始报告和实验室 |
| `/wo` | 「我」App本地网页回顾：读取用户主动选择的日记录、分片及记忆，不上传生活内容 |
| `/news` | 每日前沿：由 Worker + D1 提供动态数据，展示 PQC、协议标准、网络安全、AI 与产业动态 |
| `/tracking` | 动态跟踪：标准与协议文档、组件接入与版本、性能对比、迁移政策和系列导读 |
| `/about` | 项目作者简介 |

技术栈：Next.js App Router、React 19、TypeScript、Vinext/Vite、Cloudflare Worker、Three.js 与 GSAP。武器库的教学交互是概念演示；武器实战页面在浏览器中使用保留来源说明的 WASM 执行真实算法运算。NIST 标准算法模块源自 PQMagic 项目，页面不宣称该实现经过 FIPS 验证。

当前不可运行的候选、参数与原因见 [逐项清单](./docs/pqc-unavailable.md)；[安全报告索引](./docs/pqc-security-index.md)覆盖全部 119 个征集候选，页面保留已核对发现的中文详细说明。

## 本地运行

需要 Node.js ≥ 22.13。仓库根目录执行：

```bash
npm ci
npm run dev
npm test
npm run lint
```

`npm test` 包含生产构建、主页现有路由的服务端渲染检查、3D 资源与帧调度检查。构建产物在 `dist/`，不提交到 Git。

运行 `npm test` 或 `npm run build` 后，可用 `npm run test:layout -- --projects` 检查五种屏宽下的页面布局和关键操作。仅检查操作流程可用 `npm run test:layout -- --journeys`。默认使用 Playwright 安装的三个浏览器引擎。设置 `CHROMIUM_PATH` 为本机 Chromium 可执行文件路径即可单独检查该浏览器。检查使用本地新闻样例。

开发入口、目录职责、模型生成、素材管理、验证与发布方式见 [DEVELOPMENT.md](./DEVELOPMENT.md)。3D 和动效细节分别见 [docs/liangzai-3d.md](./docs/liangzai-3d.md)、[docs/gsap-motion.md](./docs/gsap-motion.md)，验证台的资源来源见 [docs/pqc-practice.md](./docs/pqc-practice.md)。

`main` 是现有 [wangyibiao.com](https://wangyibiao.com) 的 Cloudflare 部署代码源；`.openai/hosting.json` 属于仓库已有的另一条 Sites 托管配置。

动态跟踪的中文资料索引核对于 2026-11-16，详见各页的来源链接。页面目录位于 `app/tracking/data/`，性能页读取 `public/assets/tracking/` 下本地保存的测量数据，站内筛选无需请求新闻 Worker。

新增工作区的功能边界、数据协议和验证见 [技术档案与作品联动](docs/technical-dossiers-and-workspaces.md)。
