import type { Metadata } from "next";
import Link from "next/link";
import { getSiteLanguage } from "../i18n/site-language";
import "./about.css";

export async function generateMetadata(): Promise<Metadata> {
  return (await getSiteLanguage()).messages.about.metadata;
}

const repo = "https://github.com/yibiaowangsd/liangzai-homepage";

export default async function About() {
  const { messages: { about, chrome } } = await getSiteLanguage();
  const { projects } = about;
  const directions = [
    ["protocols", "/research/smtp-starttls-hybrid-offer#reproduction", projects.smtp],
    ["pqc", "/pqc-practice/index.html?algorithm=ml-dsa&variant=65#replay", projects.replay],
    ["engineering", "/research/tlcp-benchmark", chrome.destinations["/research/tlcp-benchmark"].name],
  ] as const;
  return (
    <main id="main-content" className="site-width profile">
      <header>
        <p lang="en">Wang Yibiao</p>
        <h1>{chrome.brand.name}</h1>
        <p>{about.bio}</p>
        <a id="contact" href="https://github.com/yibiaowangsd" target="_blank" rel="noreferrer">{about.contact}</a>
        <section className="profile-contact">
          <h2>{projects.heading}</h2>
          <p>{projects.invitation}</p>
          <nav aria-label={projects.heading}>
            <a href={repo + "/tree/main/research/experiments"}>{projects.sources}</a>
            <a href={repo + "/issues/new?template=reproduction.md"}>{projects.discuss}</a>
          </nav>
        </section>
      </header>
      <div>
        <section id="focus">
          <h2>{about.focus.title}</h2>
          {directions.map(([id, href, title]) =>
            <article key={id}>
              <h3>{about.focus[id].title}</h3>
              <p>{about.focus[id].description}</p>
              {id === "pqc" ? <a href={href}>{title}</a> : <Link prefetch={false} href={href}>{title}</Link>}
            </article>
          )}
        </section>
        <section id="journey">
          <h2>{about.journey.title}</h2>
          <dl>
            {(["work", "master", "bachelor"] as const).map(id => {
              const item = about.journey[id];
              return <div key={id}>
                <dt>{item.period}</dt>
                <dd><strong>{item.place}</strong><p>{item.type} · {item.detail}</p></dd>
              </div>;
            })}
          </dl>
        </section>
      </div>
    </main>
  );
}
