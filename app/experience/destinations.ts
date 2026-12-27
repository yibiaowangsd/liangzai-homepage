import { compactTerm, queryTerms } from "../research/query.ts";
import { visualTopic } from "../../public/assets/visual-search.js";
import chinese from "../i18n/messages/zh-CN.json" with { type: "json" };

const routes = [
  { href: "/", keywords: "home 首页 主页 王一彪 量仔 liangzai yibiao" },
  { href: "/news", keywords: "news 新闻 ai 前沿 技术 资讯 简报 日报" },
  { href: "/news/subscribe", keywords: "subscribe 订阅 推送 邮件 邮箱 群聊" },
  { href: "/research", keywords: "research 研究 深度 协议 实验 论文 笔记" },
  { href: "/topics", keywords: "topic 追踪 关注 档案 进展 ml-kem ml-dsa aigis tls uvw" },
  { href: "/tracking/algorithms", keywords: "tracking 动态 跟踪 pqc 组件 政策 性能 标准资料" },
  { href: "/visual", keywords: "图解密码学 可视化 动画 数学 密码棒 凯撒 移位 转子 维吉尼亚 异或 曲线 密码史 Caesar AES RSA SHA-256 Diffie Hellman ML-KEM" },
  { href: "/knowledge", keywords: "knowledge 密码工程 知识库 问题 tls tlcp ssh ike 证书 迁移 标准" },
  { href: "/notebook", keywords: "notebook 研究手记 备忘 笔记 收藏 待验证 待修订 记录" },
  { href: "/research/tlcp-benchmark", keywords: "tlcp 评测 握手 性能 时延 对比 benchmark ECC ECDHE TCP 双向 单向 p50 p95 CSV" },
  { href: "/pqc-arsenal", keywords: "pqc 算法 密码 ml-kem ml-dsa slh-dsa fn-dsa 原理 图鉴" },
  { href: "/pqc-practice", keywords: "wasm 实验 lab 密钥 签名 哈希 验证 sm2 测试 ml-kem ml-dsa slh-dsa aigis ngcc" },
  { href: "/naiwa-certificate", keywords: "naiwa certificate CA CSR X.509 ECDSA ML-DSA 抗量子 奶蛙 证书 申请 签发 领取 验签" },
  { href: "/about", keywords: "about yibiao wang 王一彪 个人 经历 关于我 山东大学" },
] as const;

type DestinationLabels = typeof chinese.chrome.destinations;

export const destinations = routes.map(route => ({
  ...route,
  ...chinese.chrome.destinations[route.href],
}));

export function searchDestinations(query: string, labels: DestinationLabels = chinese.chrome.destinations) {
  const terms = queryTerms(query);
  if (query.trim() && !terms.length) return [];
  const topic = visualTopic(query);
  return destinations.flatMap<{ href: string; name: string; description: string; keywords: string }>(item => {
    const { name, description } = labels[item.href];
    if (topic && item.href === "/visual") {
      return [{ ...item, href: topic.href, name: name + " · " + topic.name, description }];
    }
    const searchable = compactTerm(`${name} ${description} ${item.name} ${item.description} ${item.keywords}`);
    return terms.every(term => searchable.includes(term)) ? [{ ...item, name, description }] : [];
  });
}
