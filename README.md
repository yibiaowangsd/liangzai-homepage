# 王一彪 · 抗量子密码与安全协议

[wangyibiao.com](https://wangyibiao.com) 收录我的协议研究、技术简报和浏览器密码实验。我关注一条连接协商了什么、不同实现如何互通，以及抗量子改造的实际开销。首页用转子图和一组实验记录作引，站内收录原文与复测资料。

| 入口 | 主要内容 | 相关页面 |
| --- | --- | --- |
| [深度研究](/app/research) | 围绕一个工程问题记录实验方法、结果、原始证据和限制 | [研究原稿](/research)、[专题追踪](/app/topics) |
| [图解密码学](/app/visual) | 用 12 章动手练习讲解字母替换、模运算、曲线加法、签名和密钥封装 | [凯撒字盘](https://wangyibiao.com/visual?chapter=caesar)、[曲线上的加法](https://wangyibiao.com/visual?chapter=curve) |
| [密码实验室](/public/pqc-practice) | 在本机运行密钥封装、签名、密钥交换与哈希 | [算法图鉴](/app/pqc-arsenal)、[参数接入记录](/public/pqc-practice/audit.html)、[证书实验](/app/naiwa-certificate) |
| [知识库](/app/knowledge) | 按协议、算法、证书和迁移问题找研究、资料及验证工具 | [技术资料](/app/tracking)、[时延对比](/app/research/tlcp-benchmark) |
| [前沿新闻](/app/news) | 按日期和栏目读简报，打开原文或继续阅读同一期 | [专题追踪](/app/topics)、[每周回顾](/app/news/weekly)、[订阅](/app/news/subscribe) |
| [关于我](/app/about) | 研究方向、学习和工作经历、GitHub | [作者主页](https://github.com/yibiaowangsd) |

搜索可用 Ctrl / ⌘ K 打开。首页、作者、导航和搜索界面支持八种语言，新闻与研究原文保留中文。

从[密码棒](https://wangyibiao.com/visual)开始，在纸带上填字、转动字盘或把曲线上的点拖到横轴另一侧。随时可以切到“分步讲解”，回到“动手试”会保留该章当前的演算。点击时间线可复制当前章节地址，搜索“异或”“点加法”也能直接找到练习。图中使用教学模型和公开算例。数字签名章节调用浏览器 Web Crypto，ML-KEM 章节可以带着所选参数进入实验室。

## 把问题带到实验里

- [TLCP 握手时延对比](https://wangyibiao.com/research/tlcp-benchmark)按认证方式、密钥交换与计时范围整理两组数据。合成算例用于演示统计方法。
- [SMTP 混合协商](https://wangyibiao.com/research/smtp-starttls-hybrid-offer#reproduction)附[脚本和记录](research/experiments/2026-12-14)以及 32 条对照样例。研究页可下载带出处的 Markdown 摘要。
- [ML-DSA 验签复现](https://wangyibiao.com/pqc-practice/index.html?algorithm=ml-dsa&variant=65#replay)支持二进制消息与 JSON 回放。请使用公开测试消息，导出包含完整消息、公钥和签名。仅适用普通消息及空上下文。
- [复测与勘误](https://github.com/yibiaowangsd/liangzai-homepage/issues/new?template=reproduction.md)欢迎注明公开用例、版本、预期结果与观察到的差异。不要提交密钥、内部地址或未公开的运行记录。

[研究手记](https://wangyibiao.com/notebook)和[新闻关注](https://wangyibiao.com/news#focus)使用当前浏览器本地存储，不同步、不加密。手记支持导出 Markdown 与 JSON 备份，恢复时只添加尚不存在的编号。清除站点数据前请先备份。

## 密码实验

从首页的实验目录直接进入预设实验，或在实验室按任务选择算法。首次体验可用 ML-KEM 或 ML-DSA 的“运行完整示例”，也可以逐步生成、传递并核对测试数据。签名通过后，点击“修改收到的消息”，改动一个字再验签，观察结果如何变化。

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
