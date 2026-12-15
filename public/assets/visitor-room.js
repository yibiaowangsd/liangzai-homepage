import { copy } from "./visitor-copy.js?v=1";

// Older mobile WebViews may only implement getRandomValues. Keep the same
// UUIDv4 format for the private session and per-message acknowledgements.
function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(bytes, (byte, i) =>
    ([4, 6, 8, 10].includes(i) ? "-" : "") + byte.toString(16).padStart(2, "0")
  ).join("");
}

// Shared only between tabs of this origin. Never use the public alias as a credential.
function browserToken() {
  const key = "liangzai-visitor-v1";
  const fresh = newId();
  try {
    const now = Date.now();
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (saved && saved.until > now && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(saved.token))
      return saved.token;
    localStorage.setItem(key, JSON.stringify({ token: fresh, until: now + 86400000 }));
  } catch { /* Storage may be disabled. This page can still join. */ }
  return fresh;
}

const locale = document.documentElement.lang;
const t = copy[locale] || copy.en;
const clock = new Intl.DateTimeFormat(locale || "zh-CN", { hour: "2-digit", minute: "2-digit" });

function mount(root) {
  // This template contains only local UI copy. All network data is rendered as text.
  root.innerHTML = `
    <link rel="stylesheet" href="/assets/visitor-room.css?v=2">
    <button type="button" class="entry" aria-haspopup="dialog" title="${t.title}">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
        <path d="M5 3.5h14A2.5 2.5 0 0 1 21.5 6v10a2.5 2.5 0 0 1-2.5 2.5H11L5 22v-3.5A2.5 2.5 0 0 1 2.5 16V6A2.5 2.5 0 0 1 5 3.5Z"/>
        <path d="M7 9h10M7 13h6" stroke-linecap="round"/>
      </svg>
      <span class="number"></span><span class="suffix"></span><i></i>
    </button>
    <div class="shade" hidden></div>
    <dialog role="dialog" aria-modal="true" aria-labelledby="room-title">
      <header>
        <div><h2 id="room-title">${t.title}</h2><span class="status" role="status"></span></div>
        <button class="close" type="button" aria-label="${t.close}" autofocus>
          <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m4 4 12 12M4 16 16 4"/></svg>
        </button>
      </header>
      <section>
        <div class="empty"><div class="illustration"></div><strong></strong><p></p></div>
        <div class="log" role="log" aria-label="${t.title}" tabindex="0"></div>
      </section>
      <footer>
        <div class="tools">
          <button class="wave" type="button" disabled>👋 ${t.wave}</button>
          <button class="reset" type="button" hidden>${t.reset}</button>
          <span class="who"></span>
          <button class="retry" type="button" hidden>${t.retry}</button>
        </div>
        <form>
          <input maxlength="280" autocomplete="off" placeholder="${t.input}" aria-label="${t.input}" dir="auto">
          <button class="send" type="submit" disabled>${t.send}</button>
        </form>
        <div class="hint"><span role="alert"></span><span class="notice">${t.notice}</span><small></small></div>
      </footer>
    </dialog>`;

  const $ = selector => root.querySelector(selector);
  const entry = $(".entry"), dialog = $("dialog"), log = $(".log"), field = $("input");
  const muted = new Set();
  const events = new AbortController();
  let token;
  let socket, retry, heartbeat, timeout, cooldown, attempts = 0;
  let count = 0, alias = "", pending = null, unread = false;
  let state = "connecting";

  function redraw() {
    const ready = state === "online";
    const status = ready ? count + t.online : t[state];
    entry.classList.toggle("live", ready);
    entry.classList.toggle("unread", unread);
    entry.setAttribute("aria-label", [t.title, status, unread ? t.unread : ""].filter(Boolean).join(" · "));
    $(".number").textContent = ready ? count : t.chat;
    $(".suffix").textContent = ready ? t.online : "";
    $(".status").textContent = status;
    $(".status").classList.toggle("live", ready);
    $(".who").textContent = ready ? t.me + " · " + alias : "";
    $(".retry").hidden = state !== "offline";
    $(".reset").hidden = !muted.size;
    $(".empty").hidden = !!log.children.length;
    $(".empty strong").textContent = !ready ? status : count === 1 ? t.alone : t.hello;
    $(".empty p").textContent = !ready ? "" : count === 1 ? t.wait : t.prompt;
    $(".wave").disabled = !ready || !!pending || !!cooldown;
    $(".send").disabled = $(".wave").disabled || !field.value.trim();
    $("small").textContent = field.value.length ? field.value.length + "/280" : "";
  }

  function feedback(message = "") {
    $('[role="alert"]').textContent = message;
    $(".notice").hidden = !!message;
  }

  function addMessage(message) {
    if (muted.has(message.alias)) return;
    const own = message.alias === alias;
    const follow = own || log.scrollHeight - log.scrollTop - log.clientHeight < 50;
    const row = document.createElement("article");
    row.dataset.author = message.alias;
    if (own) row.className = "own";
    const meta = document.createElement("div");
    const time = document.createElement("time");
    time.textContent = clock.format(message.time);
    meta.append(own ? t.me : message.alias, time);
    if (!own) {
      const mute = document.createElement("button");
      mute.type = "button";
      mute.textContent = t.mute;
      mute.setAttribute("aria-label", t.mute + " " + message.alias);
      mute.onclick = () => {
        muted.add(message.alias);
        for (const item of [...log.children]) if (item.dataset.author === message.alias) item.remove();
        redraw();
        field.focus();
      };
      meta.append(mute);
      if (!dialog.hasAttribute("open") || document.hidden) unread = true;
    }
    const body = document.createElement("p");
    body.dir = "auto";
    body.textContent = message.text;
    row.append(meta, body);
    log.append(row);
    while (log.children.length > 60) log.firstChild.remove();
    if (follow) log.scrollTop = log.scrollHeight;
  }

  function receive(data) {
    if (data === "pong") return;
    const message = JSON.parse(data);
    if (message.type === "welcome") {
      alias = message.alias;
      attempts = 0;
      feedback();
    } else if (message.type === "presence") {
      count = message.count;
      state = "online";
    } else if (message.type === "message") {
      if (message.alias === alias && pending && message.id === pending.id) {
        if (pending.draft === field.value) field.value = "";
        pending = null;
        feedback();
      }
      addMessage(message);
    } else if (message.type === "slow" || message.type === "invalid") {
      pending = null;
      feedback(t[message.type]);
    }
    redraw();
  }

  function stop() {
    clearTimeout(retry);
    clearTimeout(timeout);
    clearInterval(heartbeat);
    const old = socket;
    socket = null;
    if (old) old.close();
    pending = null;
    state = "offline";
    redraw();
  }

  function reconnect() {
    stop();
    if (navigator.onLine) {
      const delay = Math.min(30000, 1000 * 2 ** attempts++) + Math.random() * 500;
      retry = setTimeout(connect, delay);
    }
  }

  function ping() {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send("ping");
    clearTimeout(timeout);
    timeout = setTimeout(reconnect, 14000);
  }

  function connect() {
    if (socket || !navigator.onLine) return;
    clearTimeout(retry);
    // A blocked browser API must never prevent the launcher from working.
    if (!window.WebSocket) return stop();
    try { token = token || browserToken(); } catch { return stop(); }
    state = "connecting";
    redraw();
    const url = new URL("/api/visitors", location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    let ws;
    try { ws = new WebSocket(url.href); } catch { return reconnect(); }
    socket = ws;
    timeout = setTimeout(reconnect, 15000);
    ws.onopen = () => {
      if (socket !== ws) return;
      ws.send(JSON.stringify({ type: "join", token }));
      heartbeat = setInterval(ping, 45000);
    };
    ws.onmessage = event => {
      if (socket !== ws) return;
      clearTimeout(timeout);
      receive(event.data);
    };
    ws.onclose = event => {
      if (socket === ws) {
        if (event.code === 1008) stop();
        else reconnect();
      }
    };
  }

  function send(text, draft) {
    if (!text || pending || cooldown || state !== "online" || !socket || socket.readyState !== WebSocket.OPEN) return;
    const id = newId();
    pending = { id, draft };
    socket.send(JSON.stringify({ type: "say", id, text }));
    cooldown = setTimeout(() => { cooldown = null; redraw(); }, 1550);
    redraw();
  }

  const shade = $(".shade");
  const close = $(".close");
  let overflow;
  function dismiss() {
    if (!shade.hidden) {
      shade.hidden = true;
      document.body.style.overflow = overflow;
      dialog.removeAttribute("open");
      if (entry.isConnected) entry.focus();
    } else if (dialog.hasAttribute("open")) dialog.close();
  }

  entry.onclick = () => {
    if (dialog.hasAttribute("open")) return;
    if (typeof dialog.showModal === "function" && typeof dialog.close === "function") {
      try { dialog.showModal(); } catch { /* Use the overlay below. */ }
    }
    if (!dialog.hasAttribute("open")) {
      overflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      shade.hidden = false;
      dialog.setAttribute("open", "");
      close.focus();
    }
    unread = false;
    if (state === "offline") connect();
    redraw();
    log.scrollTop = log.scrollHeight;
    if (matchMedia("(pointer: fine)").matches) field.focus();
  };
  close.onclick = shade.onclick = dismiss;
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dismiss();
  };
  dialog.onkeydown = event => {
    if (event.ctrlKey || event.metaKey) event.stopPropagation();
    if (event.key === "Enter" && (event.isComposing || event.keyCode === 229)) event.stopPropagation();
    if (shade.hidden || event.isComposing) return;
    if (event.key === "Escape") dismiss();
    if (event.key === "Tab") {
      const last = $(".send").disabled ? field : $(".send");
      if (event.shiftKey ? event.target === close : event.target === last) {
        event.preventDefault();
        (event.shiftKey ? last : close).focus();
      }
    }
  };
  $(".wave").onclick = () => send("👋");
  $(".retry").onclick = connect;
  $(".reset").onclick = () => { muted.clear(); redraw(); };
  field.oninput = () => { feedback(); redraw(); };
  $("form").onsubmit = event => {
    event.preventDefault();
    send(field.value.trim(), field.value);
    field.focus();
  };

  const options = { signal: events.signal };
  window.addEventListener("pagehide", stop, options);
  window.addEventListener("pageshow", connect, options);
  window.addEventListener("offline", stop, options);
  window.addEventListener("online", connect, options);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (dialog.hasAttribute("open")) unread = false;
    if (socket) ping();
    else connect();
    redraw();
  }, options);
  if (navigator.onLine) connect();
  else stop();
  return () => {
    dismiss();
    events.abort();
    clearTimeout(cooldown);
    stop();
  };
}

class VisitorRoomElement extends HTMLElement {
  connectedCallback() {
    this.cleanup = mount(this.shadowRoot || this.attachShadow({ mode: "open" }));
  }
  disconnectedCallback() {
    if (this.cleanup) this.cleanup();
  }
}
customElements.define("visitor-room", VisitorRoomElement);
