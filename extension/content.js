const SELECTOR = "h1, h2, h3, h4, [role=heading], a";
const seen = new WeakSet();

const ICON_URL = chrome.runtime.getURL("Images/Clickbait_Icon_NoBG.png");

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

const elementText = new Map(); // element -> the text that was analyzed
let triggerRegex = null;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function buildTriggerRegex() {
  const words = (settings.triggerWords || []).filter(Boolean);
  triggerRegex = words.length
    ? new RegExp(
        `(?<![\\p{L}\\p{N}])(?:${words.map(escapeRegex).join("|")})(?![\\p{L}\\p{N}])`,
        "iu"
      )
    : null;
}

function effectiveScore(el, score) {
  const text = elementText.get(el) ?? "";
  return triggerRegex && triggerRegex.test(text) ? 1 : score;
}

const DEFAULTS = {
  enabled: true,
  threshold: 0.7,
  showText: true,
  showBadge: true,
  showScore: true,
  disabledSites: [],
  triggerWords: [],
  lowercaseText: false,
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


const TIERS = {
  likely:   { label: "Likely Clickbait",     border: "#d93025", bg: "#761c17" }, // red
  possible: { label: "Possible Clickbait",   border: "#e8710a", bg: "#7a3a05" }, // orange
  unlikely: { label: "Not Likely Clickbait", border: "#1e8e3e", bg: "#0f4d22" }, // green
};

function tierFor(score) {
  const pct = Math.round(score * 100);   // same number the badge displays
  if (pct >= 75) return TIERS.likely;
  if (pct >= 50) return TIERS.possible;
  return TIERS.unlikely;
}

const hueColor = (h) => `hsl(${h}, 75%, 45%)`;

function clearMark(el) {
  badges.get(el)?.remove();
  badges.delete(el);
  el.style.outline = "";
  el.style.filter = "";
  el.style.removeProperty("text-transform");
}

function renderMark(el, score) {
  clearMark(el);
  const color = hueColor(settings.highlightHue);
  const tier = tierFor(score);
  const pct = Math.round(score * 100);

  if (settings.showHighlight) el.style.outline = `2px solid ${color}`;
  if (!settings.showText) el.style.filter = "blur(5px)";
  if (settings.lowercaseText) {
    el.style.setProperty("text-transform", "lowercase", "important");
  }

  if (settings.showBadge || settings.showScore) {
    const parts = [tier.label];
    if (settings.showScore) parts.push(`${pct}%`);

    const badge = document.createElement("span");
      badge.dataset.cbBadge = "1";
      badge.title = tier.label;
      badge.style.cssText =
        "display:flex;align-items:center;gap:6px;width:fit-content;max-width:100%;" +
        "box-sizing:border-box;margin:8px 0 2px;padding:4px 8px;border-radius:5px;" +
        "font:650 11px/1.3 system-ui,sans-serif;letter-spacing:.015em;" +
        `background:${tier.bg};border:1px solid ${tier.border};color:#fff;`;

    if (settings.showBadge) {
      const icon = document.createElement("img");
      icon.src = ICON_URL;
      icon.alt = "";
      icon.style.cssText = "width:14px;height:14px;flex:none;display:block;";
      badge.append(icon);
    }
    badge.append(parts.join(" "));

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
      elementText.delete(el);
      continue;
    }
    const finalScore = effectiveScore(el, score);
    if (isActive() && finalScore >= settings.threshold) renderMark(el, finalScore);
    else clearMark(el);
  }
}


async function scan(root) {
  if (!isActive()) return;
  const els = findCandidates(root);
  if (!els.length) return;
  els.forEach((el) => seen.add(el));
  const texts = els.map((el) => el.innerText.trim());
  els.forEach((el, i) => elementText.set(el, texts[i]));
  const res = await chrome.runtime.sendMessage({ type: "classify", texts });
  if (!Array.isArray(res)) return console.warn("Classifier error:", res);
  res.forEach((r, i) => scores.set(els[i], r.clickbait));
  applyMarks();
}

// Initial scan, then watch for new content (infinite scroll, SPAs)
let timer;
chrome.storage.sync.get(DEFAULTS).then((s) => {
  settings = s;
  buildTriggerRegex();
  scan(document);
});

chrome.storage.onChanged.addListener((changes) => {
  for (const [key, change] of Object.entries(changes)) {
    settings[key] = change.newValue;
  }
  buildTriggerRegex();
  if (isActive()) scan(document);
  applyMarks();
});

new MutationObserver(() => {
  clearTimeout(timer);
  timer = setTimeout(() => scan(document), 500);
}).observe(document.body, { childList: true, subtree: true });

