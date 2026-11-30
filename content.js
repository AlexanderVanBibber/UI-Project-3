const SELECTOR = "h1, h2, h3, h4, [role=heading], a";
let settings = { enabled: true, threshold: 0.7 };
const scores = new Map(); // element -> clickbait score
const badges = new Map(); // element -> badge element currently shown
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

function addBadge(el, score) {
  const badge = document.createElement("span");
  badge.dataset.cbBadge = "1";
  badge.textContent = `${Math.round(score * 100)}%`;
  badge.title = "Likely clickbait";
  badge.style.cssText =
    "margin-left:6px;padding:1px 6px;border-radius:10px;font:12px sans-serif;" +
    "background:#d93025;color:#fff;vertical-align:middle;";
  el.style.outline = "2px solid #d93025";
  el.after(badge);
  badges.set(el, badge);
}

function removeBadge(el) {
  badges.get(el)?.remove();
  badges.delete(el);
  el.style.outline = "";
}

function applyMarks() {
  for (const [el, score] of scores) {
    const marked = badges.has(el);
    const shouldMark = settings.enabled && score >= settings.threshold;
    if (shouldMark && !marked) addBadge(el, score);
    else if (!shouldMark && marked) removeBadge(el);
  }
}


async function scan(root) {
  if (!settings.enabled) return;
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
chrome.storage.sync.get({ enabled: true, threshold: 0.7 }).then((s) => {
  settings = s;
  scan(document);
});

chrome.storage.onChanged.addListener((changes) => {
  for (const [key, change] of Object.entries(changes)) {
    settings[key] = change.newValue;
  }
  if (settings.enabled) scan(document); // pick up anything skipped while disabled
  applyMarks();
});

new MutationObserver(() => {
  clearTimeout(timer);
  timer = setTimeout(() => scan(document), 500);
}).observe(document.body, { childList: true, subtree: true });