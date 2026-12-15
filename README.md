# 王一彪 · 抗量子密码与安全协议

[wangyibiao.com](https://wangyibiao.com) 收录我的协议研究、技术简报和浏览器密码实验。首页展示最近的研究记录、前沿简报、技术资料和三组可直接运行的示例。量仔是站点标识。

| 入口 | 主要内容 | 相关页面 |
| --- | --- | --- |
| [前沿新闻](/app/news) | 按日期和栏目读简报，打开原文或继续阅读同一期 | [专题追踪](/app/topics)、[每周回顾](/app/news/weekly)、[订阅](/app/news/subscribe) |
| [深度研究](/app/research) | 围绕一个工程问题记录实验方法、结果、原始证据和限制 | [研究原稿](/research)、[专题追踪](/app/topics) |
| [技术资料](/app/tracking) | 查阅标准与协议、组件支持情况、性能数据和迁移政策 | [资料目录](/app/tracking/data)、[性能数据](/public/assets/tracking) |
| [密码实验室](/public/pqc-practice) | 在本机运行密钥封装、签名、密钥交换与哈希 | [算法图鉴](/app/pqc-arsenal)、[参数接入记录](/public/pqc-practice/audit.html)、[证书实验](/app/naiwa-certificate) |
| [关于我](/app/about) | 研究方向、学习和工作经历、GitHub | [作者主页](https://github.com/yibiaowangsd) |

搜索可用 Ctrl / ⌘ K 打开。首页、作者、导航和搜索界面支持八种语言，新闻与研究原文保留中文。

## 密码实验

图鉴与实验室通过 URL 传递算法名、参数和哈希选择。NIST 部分提供 ML-KEM、ML-DSA、SLH-DSA 的 18 组参数，WASM 源自 PQMagic。FN-DSA 在图鉴中讲解。国内征集目录包含 119 个候选、586 组参数，其中 85 个候选的 349 组参数已接入。详见[实验室实现说明](docs/pqc-practice.md)、[未接入清单](docs/pqc-unavailable.md)和[安全报告索引](docs/pqc-security-index.md)。

证书实验支持申请、准备 CSR、核对、签发、领取、读字段和验签。请使用测试密钥。私钥在本机生成，签发流程只提交公开申请材料。演示 CA 签发的证书仅供实验。

## 本地开发

需要 Node.js ≥ 22.13。

```bash
npm ci
npm run dev
npm run typecheck
npm test
npm run lint
```

`npm test` 会先生产构建，再运行所有测试。构建完成后可用 `npm run test:layout -- --projects --screenshots` 检查五种屏宽及主要操作。更多命令、目录约定和部署方式见 [DEVELOPMENT.md](DEVELOPMENT.md)。

`main` 是 [wangyibiao.com](https://wangyibiao.com) 的 Cloudflare 部署来源。新闻 Worker、D1 与自动发布由独立流程维护，见 [news/README.md](news/README.md)。
