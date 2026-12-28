/*
 * PixAI AI Solutions — consent-gated Google Analytics 4 (direct install, no GTM).
 *
 * - Google Analytics (gtag.js) is NOT loaded until a visitor clicks Accept.
 * - Decline keeps analytics fully off. Global Privacy Control (GPC) ALWAYS wins: if the browser
 *   sends it, analytics stays off even when "Accept" was saved earlier or is clicked now.
 * - Choice is remembered in localStorage ("pixai_consent_v1"); re-openable from the Privacy Policy.
 *   Accept <-> Decline can be switched any number of times, and other open tabs follow along.
 * - Analytics runs ONLY on the production hostnames below, so preview/branch deploys and local
 *   testing never send data to the live GA4 property.
 * - Events carry only fixed labels. No names, emails, phone numbers or form text are ever sent.
 *
 * Events: contact_form_submit, audit_request (successful submissions only),
 *         phone_click, email_click.
 */
(function () {
  "use strict";

  var GA_ID = "G-BQGN0F5J4J";
  var KEY = "pixai_consent_v1";
  var PROD_HOSTS = ["www.pixaiaisolutions.com", "pixaiaisolutions.com"];
  var loaded = false;   // gtag.js has been requested at least once on this page
  var enabled = false;  // analytics currently allowed (consent granted, no GPC, production host)

  function isProduction() { return PROD_HOSTS.indexOf(location.hostname) !== -1; }
  function gpcOn() { return navigator.globalPrivacyControl === true; }

  function readChoice() {
    try { return window.localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function writeChoice(v) {
    try { window.localStorage.setItem(KEY, v); } catch (e) { /* storage blocked: choice lasts this page only */ }
  }

  function loadAnalytics() {
    if (gpcOn() || !isProduction()) { disableAnalytics(); return; } // GPC wins; previews never send data
    enabled = true;
    window["ga-disable-" + GA_ID] = false;
    if (loaded) { // re-accept after a decline on the same page: resume, do not load or configure twice
      if (typeof window.gtag === "function") window.gtag("consent", "update", { analytics_storage: "granted" });
      return;
    }
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    });
    window.gtag("js", new Date());
    window.gtag("config", GA_ID, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_ID);
    document.head.appendChild(s);
  }

  function disableAnalytics() {
    enabled = false;
    window["ga-disable-" + GA_ID] = true;
    if (loaded && typeof window.gtag === "function") window.gtag("consent", "update", { analytics_storage: "denied" });
    // Best-effort removal of Google Analytics cookies set earlier.
    try {
      var host = location.hostname.replace(/^www\./, "");
      document.cookie.split(";").forEach(function (c) {
        var name = c.split("=")[0].trim();
        if (name === "_ga" || name.indexOf("_ga_") === 0 || name === "_gid") {
          [location.hostname, "." + host].forEach(function (d) {
            document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=" + d;
          });
          document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
        }
      });
    } catch (e) { /* ignore */ }
  }

  function track(name, params) {
    if (!enabled || gpcOn() || window["ga-disable-" + GA_ID] || typeof window.gtag !== "function") return;
    window.gtag("event", name, params || {});
  }
  // Public hook used by the form scripts (fires only after a confirmed successful submission).
  window.pixaiTrack = track;

  /* ---------- Click tracking (phone + email) ---------- */
  document.addEventListener("click", function (e) {
    var opener = e.target && e.target.closest ? e.target.closest("[data-pixai-consent-open]") : null;
    if (opener) { window.pixaiConsent.open(); return; }
    var el = e.target;
    while (el && el !== document && !(el.tagName === "A" && el.getAttribute("href"))) el = el.parentNode;
    if (!el || el === document) return;
    var href = el.getAttribute("href") || "";
    if (/^tel:/i.test(href)) track("phone_click", { link_location: el.closest("footer") ? "footer" : "page" });
    else if (/^mailto:/i.test(href)) track("email_click", { link_location: el.closest("footer") ? "footer" : "page" });
  }, true);

  /* ---------- Consent banner ---------- */
  var banner = null;

  function closeBanner() {
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null;
  }

  function apply(value) {
    if (value === "granted" && !gpcOn()) loadAnalytics(); else disableAnalytics();
  }

  function choose(value) {
    if (gpcOn()) value = "denied"; // GPC takes precedence over any click or saved choice
    writeChoice(value);
    closeBanner();
    apply(value);
  }

  function openBanner() {
    if (banner) return;
    var css = document.createElement("style");
    css.setAttribute("data-pixai-consent", "");
    css.textContent =
      "#pixai-consent{position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483000;max-width:760px;margin:0 auto;" +
      "background:rgba(0,0,0,.97);border:1px solid rgba(201,162,75,.55);color:#F5F2EB;padding:20px 22px;" +
      "font-family:'Montserrat',Arial,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.6);display:flex;flex-wrap:wrap;gap:16px 24px;align-items:center}" +
      "#pixai-consent p{margin:0;flex:1 1 320px;font-size:13px;line-height:1.7;font-weight:300;color:rgba(245,242,235,.82)}" +
      "#pixai-consent p a{color:#C9A24B;border-bottom:1px solid rgba(201,162,75,.5)}" +
      "#pixai-consent .pc-b{display:flex;gap:12px;flex:0 0 auto}" +
      "#pixai-consent button{font-family:inherit;font-size:11px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;" +
      "padding:13px 22px;cursor:pointer;border:1px solid #C9A24B;transition:background .3s,color .3s}" +
      "#pixai-consent .pc-a{background:#C9A24B;color:#000}#pixai-consent .pc-a:hover{background:#E4C989}" +
      "#pixai-consent .pc-d{background:transparent;color:#C9A24B}#pixai-consent .pc-d:hover{background:rgba(201,162,75,.14)}" +
      "#pixai-consent button:focus-visible{outline:2px solid #F5F2EB;outline-offset:2px}" +
      "@media(max-width:560px){#pixai-consent{left:10px;right:10px;bottom:10px;padding:16px}#pixai-consent .pc-b{width:100%}#pixai-consent button{flex:1}}";
    document.head.appendChild(css);

    banner = document.createElement("div");
    banner.id = "pixai-consent";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", "Cookie consent");
    var cur = readChoice();
    banner.innerHTML = gpcOn()
      ? '<p>Your browser is sending a Global Privacy Control signal, so Google Analytics is off on this site and we honor it over any earlier choice. ' +
        'See our <a href="/privacy#cookies">Privacy Policy</a>.</p>' +
        '<div class="pc-b"><button type="button" class="pc-a" data-c="denied">OK</button></div>'
      : '<p>We use Google Analytics cookies to understand how visitors use this site. Analytics stays off unless you accept. ' +
        (cur ? 'Your current choice: <strong>' + (cur === "granted" ? "Accepted" : "Declined") + '</strong>. ' : '') +
        'See our <a href="/privacy#cookies">Privacy Policy</a>.</p>' +
        '<div class="pc-b"><button type="button" class="pc-d" data-c="denied">Decline</button>' +
        '<button type="button" class="pc-a" data-c="granted">Accept</button></div>';
    banner.addEventListener("click", function (e) {
      var c = e.target && e.target.getAttribute && e.target.getAttribute("data-c");
      if (c) choose(c);
    });
    document.body.appendChild(banner);
  }

  window.pixaiConsent = {
    open: function () { openBanner(); },
    get: function () { return readChoice(); }
  };

  function init() {
    var saved = readChoice();
    if (gpcOn()) { // GPC overrides whatever was saved earlier, and is never shown a consent prompt
      if (saved !== "denied") writeChoice("denied");
      disableAnalytics();
    } else if (saved === "granted" || saved === "denied") apply(saved);
    else openBanner();
    // Keep other open tabs in step when the visitor changes their choice in one of them.
    window.addEventListener("storage", function (e) {
      if (e.key !== KEY) return;
      if (e.newValue === "granted" || e.newValue === "denied") { closeBanner(); apply(e.newValue); }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
