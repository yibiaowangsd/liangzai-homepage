import Link from "next/link";
import { familyMembers } from "./family-members";
import { destinations } from "./family-destinations";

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
              <img src={image} width={width} height={height} alt="" decoding="async" />
              <span className="v4-visitor-name">{name}<span className="v4-thought">{thought === "PQMagic开源社区" ? "PQMagic" : thought}</span></span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
