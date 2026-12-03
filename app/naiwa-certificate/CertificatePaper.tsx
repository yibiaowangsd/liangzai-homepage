import type { Ref } from "react";
import type { familyMembers } from "../milk/family-members";
import type { Edition, Issue } from "./editions";

const blue = "#213e68";
const red = "#a74132";
const serif = '"Songti SC", "STSong", "Noto Serif CJK SC", SimSun, Georgia, serif';
const sans = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const mono = 'ui-monospace, "Courier New", monospace';

type PaperProps = {
  paperRef: Ref<SVGSVGElement>;
  name: string;
  edition: Edition;
  witness: (typeof familyMembers)[number];
  issue: Issue | null;
};

export default function CertificatePaper({ paperRef, name, edition, witness, issue }: PaperProps) {
  // Reserve a little extra room for Latin capitals and emoji in a long dedication.
  const nameSize = Math.min(55, 470 / Math.max(1, Array.from(name).length));
  const description = `${issue ? "已签发" : "预览"}的奶蛙证书，授予${name || "你的名字"}「${edition.title}」，见证人${witness.name}${issue ? `，${issue.date}，编号 ${issue.serial}` : ""}`;
  return <svg ref={paperRef} className="nc-paper" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 710" width="1080" height="710" role="img" aria-labelledby="nc-paper-description" fill={blue} fontFamily={sans}>
    <title id="nc-paper-description">{description}</title>
    <defs>
      <pattern id="nc-fibres" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".8" fill="#9c8963" opacity=".21" /></pattern>
      <pattern id="nc-hatch" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8 8 0" stroke={edition.ink} strokeWidth=".8" opacity=".23" /></pattern>
      <pattern id="nc-post" width="64" height="12" patternUnits="userSpaceOnUse" patternTransform="skewX(-32)">
        <rect width="17" height="12" fill={red} /><rect x="32" width="17" height="12" fill={blue} />
      </pattern>
      <clipPath id="nc-portrait"><circle cx="122" cy="590" r="42" /></clipPath>
      <mask id="nc-perf"><rect x="79" y="155" width="334" height="337" fill="white" />
        {Array.from({ length: 18 }, (_, i) => <g key={i} fill="black"><circle cx={83+i*19} cy="155" r="4.5" /><circle cx={83+i*19} cy="492" r="4.5" /><circle cx="79" cy={160+i*19} r="4.5" /><circle cx="413" cy={160+i*19} r="4.5" /></g>)}
      </mask>
    </defs>
    <rect width="1080" height="710" fill="#fff8e8" />
    <rect width="1080" height="710" fill="url(#nc-fibres)" />
    <path d="M16 22h1048M16 688h1048" stroke={blue} strokeWidth="2" />
    <path d="M18 29h1044v652H18z M25 35h1030v640H25z" fill="none" stroke={blue} strokeWidth="1.2" />
    <rect x="57" y="59" width="104" height="7" fill="url(#nc-post)" />
    <text x="60" y="93" fontFamily={mono} fontWeight="bold" fontSize="17" letterSpacing="2.5">NAIWA POST</text>
    <g aria-hidden="true">
      {["scroll", "ca", "seal"].map((pose, i) => <g key={pose} transform={`translate(${475 + i * 49} 45)`}>
        <rect width="44" height="57" rx="12" fill={["#e5ead9", "#f5dfbd", "#dae4e7"][i]} stroke="#817d70" strokeDasharray="1.5 2" />
        <image href={`/assets/naiwa-post/${pose}-v1.webp`} x="3" y="2" width="38" height="52" />
      </g>)}
    </g>
    <text x="1020" y="87" textAnchor="end" fontFamily={mono} fontSize={issue ? 15 : 17} letterSpacing="1">{issue?.serial || "NW • SPECIMEN"}</text>
    <path d="M57 112h966" stroke={blue} strokeWidth="1.3" />

    {/* A perforated character stamp. Its colour, portrait and inscription travel together. */}
    <g transform="rotate(-4 246 324)">
      <rect x="79" y="155" width="334" height="337" fill={blue} mask="url(#nc-perf)" />
      <rect x="90" y="166" width="312" height="315" fill="#fff8e8" />
      <rect x="99" y="175" width="294" height="272" fill={edition.color} />
      <rect x="99" y="175" width="294" height="272" fill="url(#nc-hatch)" />
      <ellipse cx="246" cy="309" rx="100" ry="113" fill="#fff3cb" stroke={edition.ink} strokeWidth="1.5" />
      <ellipse cx="246" cy="309" rx="106" ry="120" fill="none" stroke={edition.ink} strokeDasharray="2 5" />
      <text x="115" y="216" fontFamily="Georgia, serif" fontWeight="bold" fontSize="37" fill={edition.ink}>1</text>
      <text x="115" y="236" fontSize="13" fill={edition.ink}>瓶</text>
      <path d="m360 197 3 10 10 3-10 3-3 10-3-10-10-3 10-3z M132 388l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill={edition.ink} />
      <image href={`/assets/naiwa/${edition.pose}.webp`} x="147" y="181" width="201" height="258" />
      <text x="246" y="471" textAnchor="middle" fill={edition.ink} fontSize="18" fontWeight="bold" letterSpacing="3" fontFamily={mono}>{edition.serie}</text>
    </g>

    <text x="476" y="173" fontFamily={mono} fontWeight="bold" fontSize="15" letterSpacing="2">CERTIFICATE OF MEMBERSHIP</text>
    <text x="472" y="255" fontFamily={serif} fontWeight="900" fontSize="76" letterSpacing="5">奶蛙证书</text>
    <path d="M477 281h477" stroke={blue} /><circle cx="960" cy="281" r="3" />
    <text x="478" y="326" fontSize="21" fill="#645b4e">这张证书，颁给</text>
    <text x="476" y="395" fontSize={nameSize} fontFamily={serif} fontWeight="bold" fill={name ? blue : "#756b5c"}>{name || "你的名字"}</text>
    <text x="478" y="453" fontSize="29" fontWeight="bold">授予「{edition.title}」称号</text>
    <text x="478" y="496" fontSize="21">{edition.promise}</text>

    <path d="M60 533h960" fill="none" stroke={blue} strokeDasharray="5 6" />
    <circle cx="122" cy="590" r="46" fill="none" stroke={blue} strokeWidth="1.5" />
    <image href={witness.image} x="80" y="548" width="84" height="84" preserveAspectRatio="xMidYMin slice" clipPath="url(#nc-portrait)" />
    <text x="183" y="580" fontSize="18" fill="#645b4e">奶家见证人</text>
    <text x="181" y="616" fontFamily={serif} fontSize="31" fontWeight="bold">{witness.name}</text>
    <text x="481" y="580" fontSize="18" fill="#645b4e">签发日期</text>
    <text x="480" y="615" fontFamily={mono} fontSize="28">{issue?.date || "— — / — —"}</text>

    <g transform="translate(927 584) rotate(-12)" fill={issue ? red : "#786e61"} stroke={issue ? red : "#b8ab91"}>
      <circle r="62" fill="none" strokeWidth={issue ? 4 : 2} strokeDasharray={issue ? undefined : "5 5"} />
      <circle r="55" fill="none" strokeWidth="1.3" />
      <g stroke="none" textAnchor="middle" fontWeight="bold">
        <text y="-22" fontSize="12.5" fontFamily={mono} letterSpacing="1">NAIWA POST</text>
        <text y="9" fontSize="24" fontFamily={serif}>{issue ? "奶蛙签发" : "待盖章"}</text>
        <text y="34" fontSize="14" letterSpacing="3">{issue ? "★ ★ ★" : "✧"}</text>
      </g>
    </g>
  </svg>;
}
