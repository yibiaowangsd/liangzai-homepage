"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { usePathname } from "next/navigation";
import { projectGroups } from "./project-groups";
import { searchDestinations } from "./destinations";
import { normalizeSearchQuery, searchPublishedNews, searchResearch, type ResearchHit, type NewsSearchResult } from "../../public/assets/news-search.js";
import { defaultLocale, formatMessage } from "../i18n/locales";
import { useSiteLanguage } from "../i18n/LocaleProvider";
import "./jump-navigation.css";

type ResearchLookup = { query: string; results: ResearchHit[]; total: number };

const noSubscription = () => () => {};
const platformShortcut = () => /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K";

export default function JumpNavigation() {
  const shortcut = useSyncExternalStore(noSubscription, platformShortcut, () => "Ctrl K");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [research, setResearch] = useState<ResearchLookup>({ query: "", results: [], total: 0 });
  const [news, setNews] = useState<{ query: string; results: NewsSearchResult[]; total: number; status: "loading" | "ready" | "error" }>({ query: "", results: [], total: 0, status: "ready" });
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const items = useRef<HTMLUListElement>(null);
  const path = usePathname();
  const { locale, chrome } = useSiteLanguage();
  const copy = chrome.search;
  const categories: Record<string, string> = chrome.categories;
  const normalizedQuery = normalizeSearchQuery(query);
  const articleResults = news.query === normalizedQuery && normalizedQuery ? news.results : [];
  const destinations = searchDestinations(normalizedQuery, chrome.destinations);
  const groups = [
    { id: "home", title: chrome.brand.name, paths: ["/", "/about"] as const },
    ...projectGroups.map(group => ({ ...group, title: chrome.directory[group.id] })),
  ];
  const searching = !!normalizedQuery && (news.query !== normalizedQuery || news.status === "loading");
  const searchFailed = news.query === normalizedQuery && news.status === "error";
  const researchTitle = chrome.destinations["/research"].name;
  const researchPending = !!normalizedQuery && research.query !== normalizedQuery;
  const studies = !researchPending && normalizedQuery ? research.results.map(hit => ({
    kind: "study" as const, href: "/research/" + hit.slug, name: hit.title,
    description: hit.subtitle, detail: researchTitle + " · " + hit.date,
  })) : [];
  const articlesFound = articleResults.map(item => ({
    ...item,
    kind: "article" as const,
    detail: [copy.article, item.date, Object.hasOwn(categories, item.category) ? categories[item.category] : "", item.source].filter(Boolean).join(" · "),
  }));
  const sectionsFound = destinations.map(item => ({ ...item, kind: "destination" as const, detail: copy.section }));
  // Direct matches are useful immediately. Body-only matches follow the named destinations.
  const results = research.results[0]?.direct
    ? [...studies, ...articlesFound, ...sectionsFound]
    : [...articlesFound, ...sectionsFound, ...studies];
  const number = new Intl.NumberFormat(locale);
  const articles = number.format(articleResults.length);
  const sections = number.format(destinations.length);
  const resultCount = news.total > articleResults.length
    ? formatMessage(copy.partial, { count: articles, total: number.format(news.total), sections })
    : formatMessage(copy.results, { articles, sections });
  const resultStatus = !normalizedQuery ? copy.all : searching ? copy.loading : searchFailed ? copy.error
    : resultCount;
  useEffect(() => {
    if (!open || !normalizedQuery) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setNews({ query: normalizedQuery, results: [], total: 0, status: "loading" });
      try {
        const payload = await searchPublishedNews(normalizedQuery, { signal: controller.signal });
        if (!controller.signal.aborted) setNews({ query: normalizedQuery, ...payload, status: "ready" });
      } catch {
        if (!controller.signal.aborted) setNews({ query: normalizedQuery, results: [], total: 0, status: "error" });
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, normalizedQuery]);
  useEffect(() => {
    if (!open || !normalizedQuery) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const payload = await searchResearch(normalizedQuery, controller.signal);
        if (!controller.signal.aborted) setResearch({ ...payload, query: normalizedQuery });
      } catch {
        // The full archive link stays usable even if the preview is unavailable.
        if (!controller.signal.aborted) setResearch({ query: normalizedQuery, results: [], total: 0 });
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, normalizedQuery]);
  useEffect(() => {
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        // Another modal retains ownership of the keyboard.
        if (document.querySelector("dialog[open]") && !dialog.current?.open)
          return;
        event.preventDefault();
        setOpen((previous) => !previous);
        setQuery("");
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  useLayoutEffect(() => {
    if (!open) return;
    const el = dialog.current;
    if (!el?.showModal) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    input.current?.focus();
    return () => {
      if (el.open) el.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected)
        previousFocus.focus({ preventScroll: true });
    };
  }, [open]);
  // Native dialog traps focus; arrows move between actual links rather than synthetic options.
  function move(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    const links = Array.from(
      items.current?.querySelectorAll<HTMLAnchorElement>("a") ?? [],
    );
    if (!links.length) return;
    if (event.key === "Enter" && event.target === input.current) {
      event.preventDefault();
      links[0].click();
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    const next =
      event.key === "ArrowDown"
        ? (index + 1) % links.length
        : index <= 0
          ? links.length - 1
          : index - 1;
    links[next].focus();
  }
  return (
    <>
      <button
        type="button"
        className="jump-trigger"
        aria-label={copy.open}
        aria-haspopup="dialog"
        onClick={() => {
          setQuery("");
          setOpen(true);
        }}
      >
        <svg className="jump-search-icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
        <span>{copy.button}</span>
        <kbd>{shortcut}</kbd>
      </button>
      {open && (
        <dialog
          ref={dialog}
          className="jump-dialog"
          aria-labelledby="jump-title"
          onCancel={(event) => {
            event.preventDefault();
            setOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
            }
          }}
          onClick={(event) => {
            if (event.target === dialog.current) {
              const b = dialog.current.getBoundingClientRect();
              if (
                event.clientX < b.left ||
                event.clientX > b.right ||
                event.clientY < b.top ||
                event.clientY > b.bottom
              )
                setOpen(false);
            }
          }}
        >
          <div className="jump-heading">
            <div>
              <h2 id="jump-title">{copy.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={copy.closeLabel}
            >
              {copy.close} <kbd>Esc</kbd>
            </button>
          </div>
          <label className="jump-search" htmlFor="jump-query">
            <span>{copy.button}</span>
            <input
              ref={input}
              id="jump-query"
              type="search"
              value={query}
              placeholder={copy.placeholder}
              autoComplete="off"
              maxLength={120}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={move}
              aria-controls="jump-results"
            />
          </label>
          <div className="jump-status" role="status">
            <span className="jump-result-count">{resultStatus}</span>
            {studies.length > 0 && <span>{researchTitle} · {number.format(research.total)}</span>}
          </div>
          <ul
            ref={items}
            id="jump-results"
            className="jump-results"
            onKeyDown={move}
            aria-busy={searching || researchPending}
          >
            {!normalizedQuery ? groups.map(({ id, title, paths }) => (
              <li className="jump-collection" key={id}>
                <p>{title}</p>
                <div>
                  {paths.map(href => {
                    const { name, description } = chrome.destinations[href];
                    const props = {
                      title: description,
                      onClick: () => setOpen(false),
                      "aria-current": path === href ? ("page" as const) : undefined,
                    };
                    return href === "/pqc-practice"
                      ? <a key={href} href={href} {...props}>{name}</a>
                      : <Link key={href} href={href} prefetch={false} {...props}>{name}</Link>;
                  })}
                </div>
              </li>
            )) : results.map((item, i) => {
              const article = item.kind !== "destination";
              const group = item.kind === "study" ? researchTitle : article ? copy.articles : copy.sections;
              const content = (
                <>
                  <span className="jump-index">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span>
                    <strong lang={article ? defaultLocale : undefined}>{item.name}</strong>
                    <small className="jump-result-detail">{item.detail}</small>
                    <small lang={article ? defaultLocale : undefined}>{item.description}</small>
                  </span>
                </>
              );
              const props = {
                className: "jump-result",
                onClick: () => setOpen(false),
                "aria-current":
                  path === item.href.split("?")[0] ? ("page" as const) : undefined,
              };
              return (
                <li key={item.href}>
                  {results[i - 1]?.kind !== item.kind && <p className="jump-group-label">{group}</p>}
                  {item.href === "/pqc-practice" || item.href.startsWith("/visual?") ? (
                    <a href={item.href} {...props}>
                      {content}
                    </a>
                  ) : (
                    <Link href={item.href} prefetch={false} {...props}>
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
            {normalizedQuery && (
              <li className="jump-research">
                <Link prefetch={false} onClick={() => setOpen(false)}
                  href={`/research?${new URLSearchParams({ q: normalizedQuery.slice(0, 100) })}#research-archive`}>
                  {researchTitle} · “{normalizedQuery}”{studies.length > 0 && ` (${number.format(research.total)})`}
                </Link>
              </li>
            )}
          </ul>
          {normalizedQuery && !searching && !researchPending && !searchFailed && !results.length && (
            <p className="jump-empty">
              {copy.empty}
            </p>
          )}
          <div className="jump-help">
            <span>{copy.keys}</span>
            <span>{copy.shortcut}</span>
          </div>
        </dialog>
      )}
    </>
  );
}
