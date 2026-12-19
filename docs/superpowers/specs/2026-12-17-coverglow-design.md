# CoverGlow — design (approved 2026-12-17)

## Intent
A Windows screensaver that shows the cover art of whatever is playing (Spotify web in the browser, mainly) as an ambient glow, like the "best music setup" clip. For the user's own laptop, and shared on GitHub.

## Goals
- Idle + music playing: blurred, slowly drifting cover art fills the screen; sharp small cover in the middle; date, big clock, title · artist.
- Song changes: crossfade to the new cover.
- Paused / stopped / nothing: fade to the user's normal desktop wallpaper with only the clock.
- Mouse move / key press exits like any screensaver.

## Non-goals
Lyrics, macOS/Linux, a settings dialog, Spotify login/API.

## Constraints
- Windows can't host custom UI on the real lock screen; screensaver is the chosen route.
- Track info comes from Windows' media session API (GlobalSystemMediaTransportControlsSessionManager) — works for any browser or app that reports media.
- Browser thumbnails are small; keep the sharp cover modest in size.

## Approaches
- A. Swap the real lock-screen image — real lock screen, but static.
- B. Animated screensaver before the lock — looks like the clip. **Picked.**
- C. Both — deferred.

## How (builder's calls)
- C# / WPF, .NET 8, `net8.0-windows10.0.19041.0`, single-file self-contained publish renamed to `.scr`.
- Screensaver args: `/s` run, `/p` preview (exit quietly), `/c` config (message box).
- Poll the media session every second; "playing" = PlaybackStatus Playing.
- Wallpaper path from `SystemParametersInfo(SPI_GETDESKWALLPAPER)`.

## Revision (2026-12-17): browser extension instead of .scr
Smart App Control on the user's laptop blocks unsigned locally built programs, so a `.scr` can't run. Approved switch to a Chrome/Edge (Manifest V3) extension:
- Content script on `open.spotify.com` reads `navigator.mediaSession` (title, artist, largest artwork, playing/paused) and reports changes.
- Background worker uses `chrome.idle` (system-wide idle, 15 s — Chrome's minimum) — idle + playing → open a full-screen window with the glow page; stays open until Esc.
- Music pauses/stops or Spotify tab closes → close the window (the user's normal desktop shows again; extensions can't read the wallpaper).
- Song changes → crossfade in the open window.
- Spotify web only; desktop Spotify not covered. Installed via "Load unpacked" from the GitHub repo.
