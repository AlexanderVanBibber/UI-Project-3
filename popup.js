const enabledEl = document.getElementById("enabled");
const thresholdEl = document.getElementById("threshold");
const thresholdValueEl = document.getElementById("thresholdValue");

const DEFAULTS = { enabled: true, threshold: 0.7 };

chrome.storage.sync.get(DEFAULTS).then((s) => {
  enabledEl.checked = s.enabled;
  thresholdEl.value = s.threshold;
  thresholdValueEl.textContent = Number(s.threshold).toFixed(2);
});

enabledEl.addEventListener("change", () => {
  chrome.storage.sync.set({ enabled: enabledEl.checked });
});

thresholdEl.addEventListener("input", () => {
  const value = Number(thresholdEl.value);
  thresholdValueEl.textContent = value.toFixed(2);
  chrome.storage.sync.set({ threshold: value });
});