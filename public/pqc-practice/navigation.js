import { normalizeSearchQuery, searchPublishedNews, searchResearch } from '/assets/news-search.js?v=20261215-research';
import { visualTopic } from '/assets/visual-search.js?v=20261227-hands';
import { searchKey } from './lab-selection.js';

const source = document.querySelector(".site-nav");
const searchTrigger = document.querySelector(".jump-trigger");
if (searchTrigger && source) {
  searchTrigger.querySelector('kbd').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  const menu = document.createElement("dialog");
  menu.id = "practice-search-dialog";
  menu.className = "practice-mobile-menu";
  menu.setAttribute("aria-label", "搜索全站");
  const heading = document.createElement("div");
  heading.className = "practice-menu-top";
  const name = document.createElement("span");
  name.textContent = "搜索全站";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "关闭";
  close.setAttribute("aria-label", "关闭搜索");
  heading.append(name, close);
  const nav = source.cloneNode(true);
  nav.className = "";
  nav.setAttribute("aria-label", "栏目导航");
  for (const [label, href] of [
    ['首页', '/'],
    ['关于我', '/about'],
    ['技术资料', '/tracking/algorithms'],
    ['研究手记', '/notebook'],
    ['TLCP 握手时延对比', '/research/tlcp-benchmark'],
    ['订阅日报', '/news/subscribe'],
    ['算法图鉴', '/pqc-arsenal'],
    ['证书实验', '/naiwa-certificate'],
    ['专题追踪', '/topics'],
    ['接入记录', '/pqc-practice/audit.html'],
    ['ML-KEM · 密钥封装', '/pqc-practice/index.html?algorithm=ml-kem'],
    ['ML-DSA · 签名验证', '/pqc-practice/index.html?algorithm=ml-dsa'],
    ['SLH-DSA · 签名验证', '/pqc-practice/index.html?algorithm=slh-dsa'],
  ]) {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = label;
    nav.append(link);
  }

  const book = nav.querySelector('a[href="/visual"]');
  const search = document.createElement("label");
  search.className = "practice-search";
  const input = document.createElement("input");
  input.type = "search";
  input.setAttribute("aria-label", "搜索全站");
  input.placeholder = "搜索文章、算法或栏目，如 AWS、ML-KEM";
  input.maxLength = 120;
  search.append(input);
  const feedback = document.createElement('p');
  feedback.className = 'practice-search-status';
  feedback.setAttribute('role', 'status');
  const articles = document.createElement('nav');
  articles.className = 'practice-news-results';
  articles.setAttribute('aria-label', '新闻文章');
  const studies = document.createElement('nav');
  studies.className = 'practice-news-results';
  studies.setAttribute('aria-label', '深度研究');
  let searchTimer, searchController;
  function stopSearch() {
    clearTimeout(searchTimer);
    searchController?.abort();
  }
  function updateSearch() {
    stopSearch();
    const query = normalizeSearchQuery(input.value);
    const key = searchKey(query);
    const topic = visualTopic(query);
    if (book) {
      book.href = topic?.href || "/visual";
      book.textContent = topic ? "图解密码学 · " + topic.name : "图解密码学";
    }
    nav.querySelectorAll('a').forEach(link => {
      if (link === book && topic) { link.hidden = false; return; }
      link.hidden = Boolean(query) && (!key || !searchKey(link.textContent).includes(key));
    });
    const destinations = nav.querySelectorAll('a:not([hidden])').length;
    studies.replaceChildren();
    studies.hidden = true;
    articles.replaceChildren();
    articles.hidden = true;
    feedback.textContent = query ? '正在搜索新闻…' : '所有栏目';
    if (!query) return;
    const controller = new AbortController();
    searchController = controller;
    searchTimer = setTimeout(async () => {
      const archive = document.createElement('a');
      archive.href = '/research?' + new URLSearchParams({ q: query.slice(0, 100) }) + '#research-archive';
      archive.textContent = '在研究全文中查找';
      const archiveEntry = document.createElement('p');
      archiveEntry.append(archive);
      studies.append(archiveEntry);
      studies.hidden = false;
      searchResearch(query, controller.signal).then(({ results, total }) => {
        if (controller.signal.aborted || !opened || !results.length) return;
        const heading = document.createElement('h3');
        heading.textContent = '深度研究 · ' + total;
        studies.insertBefore(heading, archiveEntry);
        for (const item of results) {
          const link = document.createElement('a');
          link.href = '/research/' + encodeURIComponent(item.slug);
          link.textContent = item.title;
          studies.insertBefore(link, archiveEntry);
        }
      }).catch(() => { /* The full-text search link is still available. */ });
      try {
        const { results, total } = await searchPublishedNews(query, { signal: controller.signal });
        if (controller.signal.aborted || !opened) return;
        feedback.textContent = `${total > results.length ? `显示 ${results.length} / ${total}` : results.length} 篇新闻 · ${destinations} 个栏目`;
        if (!results.length && !destinations) feedback.textContent = '暂无匹配的新闻或栏目。';
        if (results.length) {
          articles.hidden = false;
          const title = document.createElement('h3');
          title.textContent = '新闻文章';
          articles.append(title);
          for (const item of results) {
            const link = document.createElement('a');
            link.href = item.href;
            const name = document.createElement('strong');
            name.textContent = item.name;
            const detail = document.createElement('small');
            detail.textContent = [item.date, item.source].filter(Boolean).join(' · ');
            const summary = document.createElement('span');
            summary.textContent = item.description;
            link.append(name, detail, summary);
            articles.append(link);
          }
        }
      } catch {
        if (!controller.signal.aborted && opened) feedback.textContent = '新闻搜索暂时不可用，可继续浏览栏目';
      }
    }, 250);
  }
  input.addEventListener('input', updateSearch);
  menu.append(heading, search, feedback, nav, articles, studies);
  document.body.append(menu);
  let opened = false;
  let previousOverflow = "";
  let previousFocus = searchTrigger;
  function setSearchOpen(open) {
    if (opened === open) return;
    opened = open;
    if (open) {
      input.value = '';
      updateSearch();
      previousFocus = document.activeElement;
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      if (typeof menu.showModal === "function") menu.showModal();
      else menu.setAttribute("open", "");
      input.focus();
    } else {
      stopSearch();
      if (typeof menu.close === "function") menu.close();
      else menu.removeAttribute("open");
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    }
  }
  document.addEventListener("liangzai:close-directory", () => setSearchOpen(false));
  searchTrigger?.addEventListener("click", () => setSearchOpen(true));
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && !document.querySelector("dialog[open]")) {
      event.preventDefault();
      setSearchOpen(true);
    }
  });
  close.addEventListener("click", () => setSearchOpen(false));
  menu.addEventListener("cancel", event => {
    event.preventDefault();
    setSearchOpen(false);
  });
  menu.addEventListener("close", () => setSearchOpen(false));
  menu.addEventListener("click", event => {
    if (event.target.closest("a")) setSearchOpen(false);
    if (event.target === menu) {
      const rect = menu.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
        setSearchOpen(false);
      }
    }
  });
  menu.addEventListener("keydown", event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setSearchOpen(false);
    }
    const links = [...menu.querySelectorAll('a:not([hidden])')];
    if (event.key === 'Enter' && event.target === input && links.length) {
      event.preventDefault();
      links[0].click();
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && links.length) {
      event.preventDefault();
      const index = links.indexOf(document.activeElement);
      const next = event.key === 'ArrowDown' ? (index + 1) % links.length : index <= 0 ? links.length - 1 : index - 1;
      links[next].focus();
    }
    if (event.key !== "Tab") return;
    const items = [...menu.querySelectorAll("button, input, a:not([hidden])")];
    if (event.shiftKey && document.activeElement === items[0]) {
      event.preventDefault();
      items.at(-1).focus();
    } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
      event.preventDefault();
      items[0].focus();
    }
  });
}
