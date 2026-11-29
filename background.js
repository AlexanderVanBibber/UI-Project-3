chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type !== "classify") return;
  fetch("http://127.0.0.1:8000/classify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts: msg.texts }),
  })
    .then((r) => r.json())
    .then(sendResponse)
    .catch((e) => sendResponse({ error: String(e) }));
  return true; // keep the channel open for the async response
});