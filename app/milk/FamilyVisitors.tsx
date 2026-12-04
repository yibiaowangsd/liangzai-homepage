import Link from "next/link";
import { familyMembers, type FamilyMemberId } from "./family-members";

const community = { thought: "PQMagic开源社区", href: "https://pqmagic.zdxlz.com/" };
const destinations: Partial<Record<FamilyMemberId, typeof community>> = {
  "nai-ying": community,
  "nai-shi": community,
  "nai-lin": community,
  "nai-jing": { thought: "隐私计算", href: "https://gitee.com/pqc-open-source-community/community/tree/master/sig/Privacy-Preserving-Computation" },
  "nai-biao": { thought: "TLS", href: "/research/tls-hybrid-binding-and-downgrade" },
  "nai-bo": { thought: "IKE", href: "/research/ikev2-hybrid-key-epochs-and-fragmentation" },
  "nai-feng": { thought: "TEE", href: "https://optee.readthedocs.io/en/latest/general/about.html" },
  "nai-ke": { thought: "SSH", href: "/research/ssh-hybrid-byte-contract-and-session-binding" },
};

export default function FamilyVisitors() {
  return (
    <ul className="v4-roamers" role="list" aria-label="奶家成员的心思" lang="zh-CN">
      {familyMembers.map(({ id, name, image, width, height }) => {
        const destination = destinations[id];
        if (!destination) return null;
        const { thought, href } = destination;
        return (
          <li key={id} data-member={id} style={{ gridArea: id }}>
            <Link href={href} prefetch={false} aria-label={`${name}正在想${thought}，前往${thought}`}>
              <span className="v4-thought">{thought}</span>
              <img src={image} width={width} height={height} alt="" decoding="async" />
              <span className="v4-visitor-name">{name}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
