import { decide } from './logic.js';

const IDLE_SECONDS = 15; // Chrome's minimum for chrome.idle
const S = chrome.storage.session;
chrome.idle.setDetectionInterval(IDLE_SECONDS);

// Run steps one at a time so two events can't open two windows.
let queue = Promise.resolve();
const run = () => (queue = queue.then(step).catch(console.error));

async function step() {
  const { track, winId } = await S.get(['track', 'winId']);
  const idle = await chrome.idle.queryState(IDLE_SECONDS);
  let windowOpen = false;
  if (winId != null) {
    try { await chrome.windows.get(winId); windowOpen = true; }
    catch { await S.remove('winId'); } // user closed it by moving the mouse
  }
  const action = decide({ idle, track, windowOpen });
  console.log('[CoverGlow]', { idle, playing: track?.playing, title: track?.title, art: !!track?.art, windowOpen, action });
  if (action === 'open') {
    const w = await chrome.windows.create({ url: 'glow.html', type: 'popup', focused: true });
    await S.set({ winId: w.id });
    await chrome.windows.update(w.id, { state: 'fullscreen' }); // separate step: some browsers refuse popup+fullscreen in one call
  } else if (action === 'close') {
    await chrome.windows.remove(winId).catch(() => {});
    await S.remove('winId');
  }
}

chrome.idle.onStateChanged.addListener(run);

// Buttons on the glow screen press the matching button in the Spotify tab.
const SPOTIFY_BUTTON = {
  playpause: 'control-button-playpause',
  next: 'control-button-skip-forward',
  prev: 'control-button-skip-back',
};

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type === 'control' && SPOTIFY_BUTTON[msg.action]) {
    S.get('track')
      .then(({ track }) => {
        if (!track) throw new Error('no Spotify tab is reporting a song');
        return chrome.tabs.sendMessage(track.tabId, { type: 'control', id: SPOTIFY_BUTTON[msg.action] });
      })
      .then((result) => console.log('[CoverGlow] control', msg.action, result))
      .catch((err) => console.error('[CoverGlow] control', msg.action, 'failed:', err.message));
    return;
  }
  if (msg?.type !== 'track' || !sender.tab) return;
  const save = msg.track ? S.set({ track: { ...msg.track, tabId: sender.tab.id } }) : S.remove('track');
  save.then(run);
});

// Spotify tab closed: nothing is playing any more.
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const { track } = await S.get('track');
  if (track?.tabId === tabId) { await S.remove('track'); run(); }
});

// After install/reload, tabs that were already open have no live content scripts until they reload. Reconnect them.
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== 'install' && reason !== 'update') return; // a browser update leaves live scripts in place; don't double them
  for (const tab of await chrome.tabs.query({ url: 'https://open.spotify.com/*' })) {
    const target = { tabId: tab.id };
    await chrome.scripting.executeScript({ target, files: ['spotify-page.js'], world: 'MAIN' }).catch(console.error);
    await chrome.scripting.executeScript({ target, files: ['spotify-relay.js'] }).catch(console.error);
  }
});
