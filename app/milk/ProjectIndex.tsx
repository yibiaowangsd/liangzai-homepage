import Link from "next/link";
import type { Messages } from "../i18n/site-language";
import { projectGroups } from "../experience/project-groups";
import "./project-index.css";

export default function ProjectIndex({ chrome }: { chrome: Messages["chrome"] }) {
  const { directory, destinations } = chrome;
  return (
    <section id="projects" className="project-index" aria-labelledby="project-title">
      <header>
        <h2 id="project-title" className="milk-display">{directory.title}</h2>
        <Link href="/about">{destinations["/about"].name} · Yibiao</Link>
      </header>
      <div className="project-shelves">
        {projectGroups.map(({ id, pose, paths }, index) => (
          <section className="project-shelf" key={id} data-collection={id} aria-labelledby={`shelf-${id}`}>
            <h3 id={`shelf-${id}`}>
              <span aria-hidden="true">0{index + 1}</span>
              <strong>{directory[id]}</strong>
              <img src={`/assets/naiwa/${pose}.webp`} width="80" height="120" loading="lazy" decoding="async" alt="" />
            </h3>
            <ul>
              {paths.map(href => {
                const { name, description } = destinations[href];
                return <li key={href}>{href === "/pqc-practice"
                  ? <a href={href} title={description}>{name}</a>
                  : <Link href={href} title={description} prefetch={false}>{name}</Link>}
                </li>;
              })}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
