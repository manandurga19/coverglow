// Isolated content script: forwards reports from spotify-page.js to the background worker.
window.addEventListener('message', (e) => {
  const d = e.data;
  if (e.source !== window || e.origin !== location.origin || typeof d !== 'object' || !d || !('coverglow' in d)) return;
  chrome.runtime.sendMessage({ type: 'track', track: d.coverglow || null }).catch(() => {});
});
window.postMessage({ coverglowResend: true }, location.origin); // get the current song right away

// Glow-screen buttons: click the matching Spotify button. DOM clicks from here reach Spotify's own handlers.
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type !== 'control') return;
  const btn = document.querySelector(`[data-testid="${msg.id}"]`);
  btn?.click();
  reply({ found: !!btn, disabled: !!btn?.disabled });
});
