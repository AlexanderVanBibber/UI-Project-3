const SELECTOR = "h1, h2, h3, h4, [role=heading], a";
const THRESHOLD = 0.7;
const seen = new WeakSet();

function findCandidates(root = document) {
  return [...root.querySelectorAll(SELECTOR)].filter((el) => {
    if (seen.has(el)) return false;
    if (el.closest("[data-cb-badge]")) return false;
    if (el.tagName === "A" && el.querySelector("h1,h2,h3,h4")) return false; // avoid duplicates
    const t = el.innerText?.trim() ?? "";
    const words = t.split(/\s+/).length;
    return t.length >= 15 && t.length <= 200 && words >= 3; //Configurable length for classifiable strings
  });
}

function addBadge(el, score) { //This is the only UI portion of the program, we will change this to make it way better
  const badge = document.createElement("span");
  badge.dataset.cbBadge = "1";
  badge.textContent = `🎣 ${Math.round(score * 100)}%`;
  badge.title = "Likely clickbait";
  badge.style.cssText =
    "margin-left:6px;padding:1px 6px;border-radius:10px;font:12px sans-serif;" +
    "background:#d93025;color:#fff;vertical-align:middle;";
  el.style.outline = "2px solid #d93025";
  el.after(badge);
}

async function scan(root) {
  const els = findCandidates(root);
  if (!els.length) return;
  els.forEach((el) => seen.add(el));
  const texts = els.map((el) => el.innerText.trim());
  const res = await chrome.runtime.sendMessage({ type: "classify", texts });
  if (!Array.isArray(res)) return console.warn("Classifier error:", res);
  res.forEach((r, i) => r.clickbait >= THRESHOLD && addBadge(els[i], r.clickbait));
}

// Initial scan, then watch for new content (infinite scroll, SPAs)
let timer;
scan(document);
new MutationObserver(() => {
  clearTimeout(timer);
  timer = setTimeout(() => scan(document), 500);
}).observe(document.body, { childList: true, subtree: true });