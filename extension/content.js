const SELECTOR = "h1, h2, h3, h4, [role=heading], a";
const seen = new WeakSet();

function findCandidates(root = document) {
  return [...root.querySelectorAll(SELECTOR)].filter((el) => {
    if (seen.has(el)) return false;
    if (el.closest("[data-cb-badge]")) return false;
    if (el.tagName === "A") {
        if(el.querySelector("h1,h2,h3,h4,[role=heading]")) return false; // avoid duplicates
        if(el.closest("h1,h2,h3,h4,[role=heading]")) return false;
    }
    const t = el.innerText?.trim() ?? "";
    const words = t.split(/\s+/).length;
    return t.length <= 200 && words > 2; //Configurable length for classifiable strings
  });
}

const DEFAULTS = {
  enabled: true,
  threshold: 0.7,
  showText: true,
  showHighlight: true,
  showBadge: true,
  showScore: true,
  highlightHue: 5,
  colorblindMode: false, // reserved for later
  disabledSites: [],
};
let settings = { ...DEFAULTS };

const pageHost = location.hostname.replace(/^www\./, "");

const isActive = () =>
  settings.enabled &&
  !(settings.disabledSites || []).some(
    (site) => pageHost === site || pageHost.endsWith("." + site)
  );

const scores = new Map(); // element -> clickbait score
const badges = new Map(); // element -> badge element currently shown

const hueColor = (h) => `hsl(${h}, 75%, 45%)`;

function clearMark(el) {
  badges.get(el)?.remove();
  badges.delete(el);
  el.style.outline = "";
  el.style.filter = "";
}

function renderMark(el, score) {
  clearMark(el);
  const color = hueColor(settings.highlightHue);

  if (!settings.showText) el.style.filter = "blur(5px)";

  if (settings.showBadge || settings.showScore) {
    const parts = [];
    if (settings.showBadge) parts.push("🎣");
    if (settings.showScore) parts.push(`${Math.round(score * 100)}%`);

    const badge = document.createElement("span");
    badge.dataset.cbBadge = "1";
    badge.textContent = parts.join(" ");
    badge.title = "Likely clickbait";
    const look = settings.showHighlight
    ? `background:${color};color:#fff;`
    : `color:#fff;`;
    badge.style.cssText =
    "margin-left:6px;padding:1px 6px;border-radius:10px;font:12px sans-serif;vertical-align:middle;font-weight:600;" +
    look;
    el.after(badge);
    badges.set(el, badge);
  }
}

// Re-render every scored element to match current settings
function applyMarks() {
  for (const [el, score] of scores) {
    if (!el.isConnected) {          // element left the page; forget it
      badges.get(el)?.remove();
      badges.delete(el);
      scores.delete(el);
      continue;
    }
    if (isActive() && score >= settings.threshold) renderMark(el, score);
    else clearMark(el);
  }
}


async function scan(root) {
  if (!isActive()) return;
  const els = findCandidates(root);
  if (!els.length) return;
  els.forEach((el) => seen.add(el));
  const texts = els.map((el) => el.innerText.trim());
  const res = await chrome.runtime.sendMessage({ type: "classify", texts });
  if (!Array.isArray(res)) return console.warn("Classifier error:", res);
  res.forEach((r, i) => scores.set(els[i], r.clickbait));
  applyMarks();
}

// Initial scan, then watch for new content (infinite scroll, SPAs)
let timer;
chrome.storage.sync.get(DEFAULTS).then((s) => {
  settings = s;
  scan(document);
});

chrome.storage.onChanged.addListener((changes) => {
  for (const [key, change] of Object.entries(changes)) {
    settings[key] = change.newValue;
  }
  if (isActive()) scan(document);
  applyMarks();
});

new MutationObserver(() => {
  clearTimeout(timer);
  timer = setTimeout(() => scan(document), 500);
}).observe(document.body, { childList: true, subtree: true });