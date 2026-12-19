# CoverGlow

Turn your laptop into an ambient music display. When your PC sits idle while **Spotify Web** is playing, CoverGlow turns the album cover into slow, flowing light across the whole screen, with the cover and song name in front and a small clock in the corner.

![CoverGlow screenshot](docs/screenshot.jpg)

- Changes with the song, with a soft crossfade.
- Previous, play/pause and next buttons (or Space, ← and →) control Spotify from the glow screen. Paused, the light dims.
- Close the Spotify tab and it closes too.
- It stays up while you use the mouse; press **Esc** to close it.
- No Spotify login, no API keys, nothing to install outside the browser.

## Install (Chrome or Edge)

1. Download this repo (**Code → Download ZIP**) and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the `extension` folder.
5. Play something on [open.spotify.com](https://open.spotify.com) and leave your PC alone for 15 seconds.

**Tip:** if your Windows screensaver or screen-off timer is shorter than 15 seconds, it will kick in first. Set them longer in Windows Settings → Personalization → Lock screen → Screen saver, and Power → Screen timeout.

## How it works

| File | Job |
|------|-----|
| `extension/spotify-page.js` | Reads what's playing from the Spotify tab's media info (title, artist, cover, playing or paused). |
| `extension/spotify-relay.js` | Passes that to the extension. |
| `extension/background.js` | Watches system idle time; opens the full-screen glow when idle and playing, closes it otherwise. |
| `extension/logic.js` | The open/close rules, kept separate so they can be tested. |
| `extension/glow.*` | The full-screen display. |

Change the idle delay with `IDLE_SECONDS` in `background.js` (minimum 15).

## Develop

```
npm test
```

Preview the display without the extension: serve the repo folder and open `extension/glow.html?title=Song&artist=Artist&art=<image url>`.

## Limits

- Spotify Web only (the desktop app isn't visible to a browser extension).
- It's a window in front of your desktop, not the Windows lock screen itself: Windows doesn't let apps draw there.

## License

MIT
