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

const thresholdEl = document.getElementById("threshold");
const thresholdValueEl = document.getElementById("thresholdValue");

chrome.storage.sync.get(DEFAULTS).then((s) => {
  applyTheme(s.darkMode);
  document.querySelectorAll("input[type=checkbox][data-key]").forEach((box) => {
    box.checked = s[box.dataset.key];
    box.addEventListener("change", () => {
      chrome.storage.sync.set({ [box.dataset.key]: box.checked });
    });
  });

  thresholdEl.value = s.threshold;
  thresholdValueEl.textContent = Number(s.threshold).toFixed(2);
});

thresholdEl.addEventListener("input", () => {
  const value = Number(thresholdEl.value);
  thresholdValueEl.textContent = value.toFixed(2);
  chrome.storage.sync.set({ threshold: value });
});

const siteToggle = document.getElementById("siteToggle");
const siteName = document.getElementById("siteName");
const siteList = document.getElementById("siteList");

const normalizeHost = (h) => h.replace(/^www\./, "");

async function getCurrentHost() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const url = new URL(tab.url);
    return url.protocol.startsWith("http") ? normalizeHost(url.hostname) : null;
  } catch {
    return null; // chrome:// pages, new tab, etc.
  }
}

async function getSites() {
  const { disabledSites } = await chrome.storage.sync.get({ disabledSites: [] });
  return disabledSites;
}

function renderList(sites) {
  siteList.innerHTML = "";
  if (!sites.length) {
    siteList.innerHTML = '<li class="empty">None</li>';
    return;
  }
  for (const site of sites) {
    const li = document.createElement("li");
    li.textContent = site;
    const btn = document.createElement("button");
    btn.textContent = "✕";
    btn.title = "Re-enable on this site";
    btn.addEventListener("click", async () => {
      const updated = (await getSites()).filter((s) => s !== site);
      await chrome.storage.sync.set({ disabledSites: updated });
      renderList(updated);
      if (site === currentHost) siteToggle.checked = false;
    });
    li.appendChild(btn);
    siteList.appendChild(li);
  }
}

let currentHost = null;

(async () => {
  currentHost = await getCurrentHost();
  const sites = await getSites();
  renderList(sites);

  if (!currentHost) {
    siteName.textContent = "this page";
    siteToggle.disabled = true;   // can't disable on chrome:// pages
    return;
  }
  siteName.textContent = currentHost;
  siteToggle.checked = sites.includes(currentHost);

  siteToggle.addEventListener("change", async () => {
    let updated = await getSites();
    if (siteToggle.checked) {
      if (!updated.includes(currentHost)) updated.push(currentHost);
    } else {
      updated = updated.filter((s) => s !== currentHost);
    }
    await chrome.storage.sync.set({ disabledSites: updated });
    renderList(updated);
  });
})();

const triggerInput = document.getElementById("triggerInput");
const triggerAdd = document.getElementById("triggerAdd");
const triggerList = document.getElementById("triggerList");

async function getTriggers() {
  const { triggerWords } = await chrome.storage.sync.get({ triggerWords: [] });
  return triggerWords;
}

function renderTriggers(words) {
  triggerList.innerHTML = "";
  if (!words.length) {
    triggerList.innerHTML = '<li class="empty">None</li>';
    return;
  }
  for (const w of words) {
    const li = document.createElement("li");
    li.textContent = w;
    const btn = document.createElement("button");
    btn.textContent = "✕";
    btn.title = "Remove";
    btn.addEventListener("click", async () => {
      const updated = (await getTriggers()).filter((x) => x !== w);
      await chrome.storage.sync.set({ triggerWords: updated });
      renderTriggers(updated);
    });
    li.appendChild(btn);
    triggerList.appendChild(li);
  }
}

async function addTrigger() {
  const word = triggerInput.value.trim().toLowerCase();
  if (!word) return;
  const words = await getTriggers();
  if (!words.includes(word)) {
    words.push(word);
    await chrome.storage.sync.set({ triggerWords: words });
  }
  triggerInput.value = "";
  renderTriggers(words);
}

triggerAdd.addEventListener("click", addTrigger);
triggerInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTrigger();
});
getTriggers().then(renderTriggers);

const applyTheme = (dark) => {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  localStorage.setItem("cbTheme", dark ? "dark" : "light");
};

document
  .querySelector('[data-key="darkMode"]')
  .addEventListener("change", (e) => applyTheme(e.target.checked));