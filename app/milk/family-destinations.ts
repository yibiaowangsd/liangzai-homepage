import type { FamilyMemberId } from "./family-members";

const community = { thought: "PQMagic开源社区", href: "https://pqmagic.zdxlz.com/" };
export const destinations: Partial<Record<FamilyMemberId, typeof community>> = {
  "nai-ying": community,
  "nai-shi": community,
  "nai-lin": community,
  "nai-jing": { thought: "隐私计算", href: "https://gitee.com/pqc-open-source-community/community/tree/master/sig/Privacy-Preserving-Computation" },
  "nai-biao": { thought: "TLS", href: "/research/tls-hybrid-binding-and-downgrade" },
  "nai-bo": { thought: "IKE", href: "/research/ikev2-hybrid-key-epochs-and-fragmentation" },
  "nai-feng": { thought: "TEE", href: "https://optee.readthedocs.io/en/latest/general/about.html" },
  "nai-ke": { thought: "SSH", href: "/research/ssh-hybrid-byte-contract-and-session-binding" },
};
