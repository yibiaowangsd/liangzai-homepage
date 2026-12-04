/* Shared, deliberately parser-blocking bootstrap: apply the palette before either
 * the React app or standalone laboratory can paint. No application state is read
 * or replaced. Keep this outside /assets, whose delivery policy is immutable. */
(function () {
  "use strict";

  var storageKey = "liangzai-theme";
  var pixelKey = "liangzai-pixel";
  var palettes = {
    paper: "#F6F5EF",
    midnight: "#101820",
    shakespeare: "#301117",
  };
  var root = document.documentElement;

  function isTheme(value) {
    return typeof value === "string" && Object.prototype.hasOwnProperty.call(palettes, value);
  }

  function readPreference(fallback) {
    try {
      var saved = window.localStorage.getItem(storageKey);
      return isTheme(saved) ? saved : "paper";
    } catch {
      return fallback || "paper";
    }
  }

  function readPixel(fallback) {
    try {
      var saved = window.localStorage.getItem(pixelKey);
      if (saved === "1" || saved === "0") return saved === "1";
    } catch { /* Private mode can still use the original cookie. */ }
    try {
      var match = /(?:^|;\s*)liangzai-home-pixel=([01])(?:;|$)/.exec(document.cookie || "");
      if (match) return match[1] === "1";
    } catch { /* Some embedded documents disable cookies as well. */ }
    return fallback;
  }

  function save(key, value) {
    try { window.localStorage.setItem(key, value); } catch { /* In-page choice still applies. */ }
  }

  function savePixel(value) {
    pixel = value;
    var flag = value ? "1" : "0";
    save(pixelKey, flag);
    try {
      document.cookie = "liangzai-home-pixel=" + flag + "; Path=/; Max-Age=31536000; SameSite=Lax";
    } catch { /* Storage may be denied. */ }
  }

  function clearStyleLink(style) {
    if (!window.location) return;
    var url = new URL(window.location.href);
    if (url.searchParams.get("style") !== style) return;
    url.searchParams.delete("style");
    window.history.replaceState(window.history.state, "", url);
  }

  var preference = readPreference("paper");
  var pixel = readPixel(false);
  var linkedStyle = window.location && new URLSearchParams(window.location.search).get("style");
  if (linkedStyle === "shakespeare") {
    preference = "shakespeare";
    save(storageKey, preference);
  } else if (linkedStyle === "pixel") {
    if (preference === "shakespeare") { preference = "paper"; save(storageKey, preference); }
    savePixel(true);
  }

  function syncControls() {
    document.querySelectorAll('[data-theme-select="static"]').forEach(function (select) {
      select.value = preference;
    });
    document.querySelectorAll('[data-pixel-toggle="static"]').forEach(function (button) {
      button.setAttribute("aria-pressed", String(root.dataset.pixel === "on"));
    });
  }

  function apply() {
    var theme = preference;
    var activePixel = pixel && theme !== "shakespeare";
    root.dataset.pixel = activePixel ? "on" : "off";
    root.dataset.theme = theme;
    root.dataset.themePreference = preference;
    root.style.colorScheme = theme === "midnight" ? "dark" : "light";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", activePixel ? (theme === "midnight" ? "#132a33" : "#ffedc7") : palettes[theme]);
    syncControls();
    window.dispatchEvent(new CustomEvent("liangzai:theme-change"));
  }

  function setPreference(value) {
    if (!isTheme(value)) return;
    preference = value;
    clearStyleLink(value === "shakespeare" ? "pixel" : "shakespeare");
    save(storageKey, preference);
    apply();
  }

  document.addEventListener("click", function (event) {
    if (!event.target || !event.target.closest || !event.target.closest("[data-pixel-toggle]")) return;
    var enable = root.dataset.pixel !== "on";
    if (enable && preference === "shakespeare") {
      clearStyleLink("shakespeare");
      preference = "paper";
      save(storageKey, preference);
    }
    if (!enable) clearStyleLink("pixel");
    savePixel(enable);
    apply();
  });

  window.addEventListener("liangzai:home-style", function (event) {
    var style = event.detail;
    if (style !== "original" && style !== "pixel" && style !== "shakespeare") return;
    if (style !== "pixel") clearStyleLink("pixel");
    if (style !== "shakespeare") clearStyleLink("shakespeare");
    if (style === "shakespeare") {
      setPreference(style);
      return;
    }
    savePixel(style === "pixel");
    setPreference(preference === "shakespeare" ? "paper" : preference);
  });

  window.LiangzaiTheme = { setPreference: setPreference };
  window.addEventListener("liangzai:theme-request", function (event) {
    setPreference(event.detail);
  });
  window.addEventListener("storage", function (event) {
    if (event.key === pixelKey) pixel = event.newValue === "1";
    else if (event.key === storageKey) preference = isTheme(event.newValue) ? event.newValue : "paper";
    else if (event.key === null) { preference = readPreference("paper"); pixel = readPixel(false); }
    else return;
    apply();
  });
  window.addEventListener("pageshow", function () {
    preference = readPreference(preference);
    pixel = readPixel(pixel);
    apply();
  });
  document.addEventListener("change", function (event) {
    var target = event.target;
    if (target && target.matches && target.matches('[data-theme-select="static"]')) {
      setPreference(target.value);
    }
  });
  document.addEventListener("DOMContentLoaded", syncControls, { once: true });
  apply();
})();
