// Runs inside the Spotify page so it can see the page's mediaSession; hands results to spotify-relay.js.
(() => {
  if (window.__coverglow) return; // already running (it survives extension reloads)
  window.__coverglow = true;
  let last = '';
  // A freshly connected relay asks for the current state again.
  window.addEventListener('message', (e) => { if (e.source === window && e.data?.coverglowResend) last = ''; });
  setInterval(() => {
    const md = navigator.mediaSession?.metadata;
    const btn = document.querySelector('[data-testid="control-button-playpause"]');
    const playing =
      navigator.mediaSession?.playbackState === 'playing' ||
      [...document.querySelectorAll('video,audio')].some((m) => !m.paused) ||
      /pause/i.test(btn?.getAttribute('aria-label') || '');
    const art = [...(md?.artwork || [])].sort((a, b) => parseInt(b.sizes) - parseInt(a.sizes))[0]?.src || '';
    const track = md?.title ? { title: md.title, artist: md.artist || '', album: md.album || '', art, playing } : null;
    const key = JSON.stringify(track);
    if (key !== last) {
      last = key;
      window.postMessage({ coverglow: track ?? false }, location.origin);
    }
  }, 1000);
})();
