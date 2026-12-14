import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { familyMemberPath, familyMembers } from "../../milk/family-members";
import { getSiteLanguage } from "../../i18n/site-language";
import { destinations } from "../../milk/family-destinations";
import { profiles } from "../profiles";
import "../milk-family.css";

type ProfilePageProps = { params: Promise<{ member: string }> };

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  const { member } = await params;
  const character = familyMembers.find(item => item.id === member);
  if (!character) return { title: "奶家全员" };
  const profile = profiles[character.id];
  const title = `${character.name} · 奶家全员`;
  const url = `https://wangyibiao.com${familyMemberPath(character.id)}`;
  return {
    title,
    description: profile.intro,
    alternates: { canonical: url },
    openGraph: {
      title,
      description: profile.intro,
      url,
      type: "profile",
      images: [{ url: `https://wangyibiao.com${character.image}`, width: character.width, height: character.height, alt: character.name }],
    },
  };
}

export default async function MilkFamilyProfile({ params }: ProfilePageProps) {
  const { member } = await params;
  const index = familyMembers.findIndex(item => item.id === member);
  const character = familyMembers[index];
  if (!character) notFound();
  const { locale, messages } = await getSiteLanguage();
  const profile = profiles[character.id];
  const destination = destinations[character.id];
  const previous = familyMembers[(index + familyMembers.length - 1) % familyMembers.length];
  const next = familyMembers[(index + 1) % familyMembers.length];

  return (
    <main id="main-content" className="milk mf-page milk-on-night" lang="zh-CN">
      <div className="mf-wrap">
        <Link className="milk-link mf-back" href="/#milk-family" lang={locale}>
          <span aria-hidden="true">←</span> {messages.home.rollcall.title}
        </Link>
        <article className="mf-profile" aria-labelledby="member-title">
          <header className="mf-heading">
            <p>{profile.role}</p>
            <h1 id="member-title" className="milk-display">{character.name}</h1>
            <p className="mf-intro">{profile.intro}</p>
          </header>
          <figure className="mf-portrait" data-member={character.id}>
            <img src={character.image} width={character.width} height={character.height} fetchPriority="high" alt={`${character.name}的角色肖像`} />
          </figure>
          <dl className="mf-details">
            <div><dt>标志造型</dt><dd>{profile.look}</dd></div>
            <div><dt>奶家小记</dt><dd>{profile.story}</dd></div>
          </dl>
          <div className="mf-story">
            {character.id === "naiwa" && <>
              <Link className="milk-link" href="/archive#naiwa">读奶蛙和量仔的故事</Link>
              <Link className="milk-link" href="/naiwa-certificate">签发奶蛙证书</Link>
            </>}
            {destination && <Link className="milk-link" prefetch={false} href={destination.href}>
              和{character.name}一起看{destination.thought}
              {destination.href.startsWith("https://") && <span aria-label="外部网站"> ↗</span>}
            </Link>}
            {character.id === "nai-ning" && <Link className="milk-link" href="/play">和奶宁一起逛游乐场</Link>}
            {character.id === "nai-chen" && <Link className="milk-link" href="/pixel-postcard">和奶晨画一张明信片</Link>}
          </div>
        </article>
        <nav className="mf-neighbors" aria-label="浏览奶家角色">
          <Link href={familyMemberPath(previous.id)}><span>← 上一位</span><strong>{previous.name}</strong></Link>
          <Link href={familyMemberPath(next.id)}><span>下一位 →</span><strong>{next.name}</strong></Link>
        </nav>
        <nav className="mf-cast" aria-label="奶家合影册">
          {familyMembers.map(item => (
            <Link key={item.id} href={familyMemberPath(item.id)} prefetch={false}
              aria-current={item.id === character.id ? "page" : undefined}>
              <img src={item.image} width={item.width} height={item.height} alt="" loading="lazy" decoding="async" />
              <span>{item.name}</span>
            </Link>
          ))}
        </nav>
      </div>
    </main>
  );
}
