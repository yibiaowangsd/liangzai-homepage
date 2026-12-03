// A shadow slot keeps live forms, laboratory sessions and React routes mounted
// while the same playhouse presents both the app and standalone HTML pages.
import { bindChapters } from "./chapters.js";

const plays = [
  {
    id: "hamlet", title: "哈姆雷特", english: "Hamlet", act: "I", place: "埃尔西诺城堡 · 月夜",
    line: "一颗骷髅，托在王子的掌心。", colour: "#254956",
    cast: [["naiwa", "奶蛙", "哈姆雷特"], ["nai-shi", "奶诗", "奥菲利娅"], ["nai-ke", "奶轲", "霍拉旭"]],
    links: [["/news", "读今日简报"], ["/tracking", "动态跟踪"], ["/news/subscribe", "订阅日报"]],
  }, {
    id: "othello", title: "奥赛罗", english: "Othello", act: "II", place: "威尼斯 · 回廊",
    line: "一方绣着草莓的手帕，换了主人。", colour: "#8c492d",
    cast: [["nai-ying", "奶瀛", "奥赛罗"], ["nai-chen", "奶晨", "苔丝狄蒙娜"], ["nai-bo", "奶博", "伊阿古"]],
    links: [["/pqc-practice", "进入密码实验室"], ["/naiwa-certificate", "签发奶蛙证书"], ["/pqc-arsenal", "算法图鉴"]],
  }, {
    id: "lear", title: "李尔王", english: "King Lear", act: "III", place: "不列颠 · 暴风雨",
    line: "王国可以三分，一句真话却无法称量。", colour: "#64583e",
    cast: [["nai-biao", "奶彪", "李尔王"], ["nai-jing", "奶静", "高纳里尔"], ["nai-ning", "奶宁", "考狄利娅"]],
    links: [["/models", "看角色展台"], ["/archive", "量仔小传"], ["/about", "关于我"]],
  }, {
    id: "macbeth", title: "麦克白", english: "Macbeth", act: "IV", place: "邓西嫩城堡 · 深夜",
    line: "长廊尽头，一支烛火还亮着。", colour: "#36534c",
    cast: [["nai-feng", "奶峰", "麦克白"], ["nai-lin", "奶琳", "麦克白夫人"]],
    links: [["/storybook", "翻开星际漫游"], ["/research", "深度研究"], ["/topics", "技术档案"]],
  },
];

const openingScene = { morning: 0, noon: 1, family: 2, "milk-family": 2, night: 3 };
function homeScene() {
  const hash = location.hash.slice(1);
  return openingScene[hash] ?? Math.max(0, plays.findIndex(play => play.id === hash));
}
function playbill(play, heading) {
  const actors = play.cast.map(([id, actor, role]) =>
    `<a href="/milk-family/${id}"><b>${actor}</b><span>饰 ${role}</span></a>`).join("");
  const links = play.links.map(([href, label]) => `<a href="${href}">${label}<span aria-hidden="true"></span></a>`).join("");
  return `<section class="scene" aria-label="《${play.title}》" style="--scene-colour:${play.colour}">
    <div class="plate"><img src="/theatre/${play.id}.webp" alt="${play.cast.map(([,actor,role]) => actor+"饰"+role).join("、")}同台演出" decoding="async">
      <span class="scene-location">${play.place}</span></div>
    <div class="bill"><p class="act" lang="en">ACT <b>${play.act}</b></p>
      <${heading}>${play.title}</${heading}><p class="english" lang="en">${play.english}</p>
      <p class="line">${play.line}</p><div class="players" aria-label="演员表">${actors}</div>
      <nav class="destinations" aria-label="${play.title}相关栏目">${links}</nav></div>
    </section>`;
}
const theatreCSS = "/theatre/stage.css";
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
function allowsMotion() {
  if (motionPreference.matches || document.hidden) return false;
  try { if (localStorage.getItem("liangzai-motion") === "paused") return false; } catch { /* Storage is optional. */ }
  return true;
}
class MilkPlayhouse extends HTMLElement {
  static observedAttributes = ["data-route"];
  connectedCallback() {
    this.lifecycle = new AbortController();
    const options = { signal: this.lifecycle.signal };
    window.addEventListener("liangzai:theme-change", () => this.sync(), options);
    window.addEventListener("hashchange", () => {
      if (this.home && this.stage) this.go(homeScene());
    }, options);
    this.sync();
  }
  disconnectedCallback() {
    this.lifecycle?.abort();
    this.clearStage();
  }
  attributeChangedCallback() {
    if (this.lifecycle && this.isConnected) this.sync();
  }
  clearStage() {
    this.nextScene = null;
    this.stage?.abort();
    this.stage = null;
    this.measure?.disconnect();
    clearTimeout(this.scrollTimer);
    this.stopCurtain();
    this.removeAttribute("data-onstage");
    if (this.shadowRoot) this.shadowRoot.innerHTML = "<slot></slot>";
  }
  sync() {
    const route = this.getAttribute("data-route") || location.pathname;
    if (document.documentElement.dataset.theme !== "shakespeare") {
      if (this.stage) this.clearStage();
      return;
    }
    if (this.stage && this.route === route) return;
    this.clearStage();
    if (document.querySelector(".site-settings-panel:not([hidden])")) {
      document.dispatchEvent(new Event("liangzai:close-settings"));
      document.querySelector(".site-settings .menu-toggle")?.focus({ preventScroll: true });
    }
    this.route = route;
    this.home = route === "/";
    this.stage = new AbortController();
    const options = { signal: this.stage.signal };
    const shadow = this.shadowRoot || this.attachShadow({ mode: "open" });
    const names = [...(this.home ? [] : ["本页"]), ...plays.map(play => play.title)];
    this.index = this.home ? homeScene() : 0;
    const scenes = plays.map((play, i) => playbill(play, this.home && i === 0 ? "h1" : "h2")).join("");
    const actorPlay = plays.find(play => play.cast.some(([id]) => route === "/milk-family/" + id)) ||
      plays.find(play => play.links.some(([href]) => route === href || route.startsWith(href + "/"))) || plays[0];
    shadow.innerHTML = `<style>.house{visibility:hidden}</style><link rel="stylesheet" href="${theatreCSS}">
      <div class="house" lang="zh-CN">
        <div class="marquee"><a href="/?style=shakespeare" class="house-name">奶家环球剧场</a>
          <span class="marquee-en" lang="en">The Milk Family Playhouse</span>
          <div class="house-actions"><button type="button" data-replay>重播开幕</button><button type="button" data-exit>退出剧场</button></div></div>
        <div class="rail" role="region" aria-label="剧场横向舞台" tabindex="0">
          ${this.home ? "" : '<section class="reading" aria-label="本页正文"><div class="leaf-nav" hidden><button data-leaf-back type="button">上一页</button><output></output><button data-leaf-next type="button">下一页</button></div><slot></slot></section>'}${scenes}</div>
        <nav class="programme" aria-label="横向换幕">
          <button type="button" data-step="-1" aria-label="上一幕">←</button>
          <div class="tabs">${names.map((name, i) => `<button type="button" data-index="${i}">${name}</button>`).join("")}</div>
          <button type="button" data-step="1" aria-label="下一幕">→</button>
        </nav>
        <div class="curtain" hidden aria-hidden="true">${this.home ? "" : `<div class="cameo" style="--tableau:url('/theatre/${actorPlay.id}.webp')"><strong>${actorPlay.title}</strong><span>${actorPlay.cast.map(([, actor, role]) => actor + " 饰 " + role).join(" · ")}</span></div>`}<i class="wing west"></i><i class="wing east"></i></div>
      </div>`;
    this.setAttribute("data-onstage", this.home ? "home" : "page");
    this.track = shadow.querySelector(".rail");
    this.panels = [...this.track.children];
    if (!this.home) bindChapters(this, shadow.querySelector(".leaf-nav"), this.stage.signal);
    this.veil = shadow.querySelector(".curtain");
    this.measure = new ResizeObserver(() => this.fit());
    shadow.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-exit")) {
        window.LiangzaiTheme.setPreference("paper");
        document.querySelector("[data-open-theatre], .site-settings .menu-toggle")?.focus({ preventScroll: true });
      }
      if (button.hasAttribute("data-replay")) this.curtain();
      if (button.hasAttribute("data-step")) this.go(this.index + Number(button.dataset.step));
      if (button.hasAttribute("data-index")) this.go(Number(button.dataset.index));
    }, options);
    this.track.addEventListener("keydown", event => {
      if (event.target !== this.track || !["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
      event.preventDefault();
      this.go(event.key === "Home" ? 0 : event.key === "End" ? names.length - 1 : this.index + (event.key === "ArrowRight" ? 1 : -1));
    }, options);
    this.track.addEventListener("scroll", () => {
      clearTimeout(this.scrollTimer);
      this.scrollTimer = setTimeout(() => {
        const index = Math.round(this.track.scrollLeft / this.track.clientWidth);
        if (this.panels[index] && index !== this.index) {
          this.select(index);
          this.curtain();
        }
      }, 95);
    }, { ...options, passive: true });
    const cancelMotion = () => { if (!allowsMotion()) this.stopCurtain(); };
    for (const name of ["liangzai-motion-change", "liangzai:motion-change", "storage", "pagehide"]) {
      window.addEventListener(name, name === "pagehide" ? () => this.stopCurtain() : cancelMotion, options);
    }
    motionPreference.addEventListener("change", cancelMotion, options);
    document.addEventListener("visibilitychange", cancelMotion, options);
    document.addEventListener("keydown", event => { if (event.key === "Escape") this.stopCurtain(); }, options);
    const ready = () => {
      if (options.signal.aborted) return;
      this.select(this.index);
      this.track.scrollLeft = this.index * this.track.clientWidth;
      this.curtain();
    };
    const sheet = shadow.querySelector("link");
    sheet.addEventListener("load", ready, { ...options, once: true });
    sheet.addEventListener("error", () => this.clearStage(), { ...options, once: true });
    this.select(this.index);
  }
  fit() {
    const panel = this.panels[this.index];
    this.track.style.height = Math.ceil(panel.getBoundingClientRect().height) + "px";
  }
  select(index) {
    this.index = index;
    this.panels.forEach((panel, i) => { panel.inert = i !== index; });
    this.shadowRoot.querySelectorAll("[data-index]").forEach((button, i) => {
      if (i === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    this.shadowRoot.querySelector('[data-step="-1"]').disabled = index === 0;
    this.shadowRoot.querySelector('[data-step="1"]').disabled = index === this.panels.length - 1;
    this.measure.disconnect();
    this.measure.observe(this.panels[index]);
    this.fit();
  }
  go(index) {
    if (!this.panels[index] || index === this.index) return;
    const change = () => {
      this.select(index);
      this.track.scrollLeft = this.track.clientWidth * index;
    };
    if (!allowsMotion()) { change(); return; }
    this.curtain(true);
    this.nextScene = change;
    this.sceneTimer = setTimeout(() => this.finishScene(), 315);
  }
  finishScene() {
    clearTimeout(this.sceneTimer);
    const change = this.nextScene;
    this.nextScene = null;
    change?.();
  }
  stopCurtain() {
    this.finishScene();
    clearTimeout(this.curtainTimer);
    if (this.veil) this.veil.hidden = true;
  }
  curtain(change = false) {
    this.stopCurtain();
    if (!allowsMotion()) return;
    const arrival = !this.home && this.index === 0 && !change;
    this.veil.classList.toggle("arrival", arrival);
    this.veil.classList.toggle("change", change);
    this.veil.hidden = false;
    // Restart the same two pieces of cloth even on consecutive replay clicks.
    for (const animation of this.veil.getAnimations({ subtree: true })) {
      animation.currentTime = 0;
    }
    this.curtainTimer = setTimeout(() => this.stopCurtain(), arrival ? 2220 : 1820);
  }
}
customElements.define("milk-playhouse", MilkPlayhouse);

document.addEventListener("click", event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = event.target.closest?.("[data-open-theatre], .skip-link");
  if (!target) return;
  if (target.hasAttribute("data-open-theatre")) {
    event.preventDefault();
    window.LiangzaiTheme.setPreference("shakespeare");
    document.dispatchEvent(new Event("liangzai:close-settings"));
    window.scrollTo(0, 0);
    document.querySelector("milk-playhouse")?.shadowRoot?.querySelector(".rail")?.focus({ preventScroll: true });
  } else if (document.querySelector('milk-playhouse[data-onstage="home"]')) {
    event.preventDefault();
    document.querySelector("milk-playhouse").shadowRoot.querySelector(".rail").focus();
  }
}, true);
