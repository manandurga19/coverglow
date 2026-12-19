// What the background worker should do with the glow window right now.
// idle: chrome.idle state ('active' | 'idle' | 'locked'); track: last report from Spotify or undefined.
export function decide({ idle, track, windowOpen }) {
  const playing = !!track?.playing;
  if (!windowOpen && idle === 'idle' && playing) return 'open';
  if (windowOpen && !track) return 'close'; // Spotify gone. Pausing keeps it open (dimmed); Esc closes it, in glow.js
  return 'none';
}

