# CoverGlow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Windows `.scr` screensaver that shows the now-playing cover art as an ambient glow, else the desktop wallpaper, with a clock.

**Architecture:** WPF app. `ScreenArgs` parses screensaver switches. `NowPlaying` polls Windows' media session once a second and yields a `Track` or null. `GlowWindow` (one per monitor) crossfades between track view and wallpaper view and closes on input.

**Tech Stack:** C#, .NET 8, WPF, `net8.0-windows10.0.19041.0` (WinRT media API), xUnit.

**Spec:** `docs/superpowers/specs/2026-12-17-coverglow-design.md`

## Global Constraints
- No Spotify login/API, no lyrics, no settings dialog.
- Release = one self-contained single-file exe renamed `CoverGlow.scr`.
- Sharp cover max 320px (browser thumbnails are small).

## Review Focus
- Media session present but no thumbnail → show title/artist over wallpaper glow, no crash.
- Multiple monitors → one window per screen, any input on any closes all.
- Tiny mouse jitter on start → don't exit until moved > 10px from first position.
- `/p <hwnd>` preview → exit immediately (no preview drawing) without error.
- No wallpaper set (solid colour) → plain black background.

---

### Task 1: Project + argument parsing

**Files:** Create `src/CoverGlow/CoverGlow.csproj`, `src/CoverGlow/ScreenArgs.cs`, `tests/CoverGlow.Tests/CoverGlow.Tests.csproj`, `tests/CoverGlow.Tests/ScreenArgsTests.cs`, `CoverGlow.sln`, `.gitignore`

**Interfaces:** Produces `enum Mode { Run, Preview, Config }`, `static Mode ScreenArgs.Parse(string[] args)`.

- [ ] Test: `Parse([])`→Config, `["/s"]`→Run, `["/S"]`→Run, `["/p","123"]`→Preview, `["/c:456"]`→Config, `["-s"]`→Run.
- [ ] Run `dotnet test` → FAIL; implement (first arg, trim `/` or `-`, first char, case-insensitive); `dotnet test` → PASS. Commit.

### Task 2: Now-playing reader

**Files:** Create `src/CoverGlow/NowPlaying.cs`

**Interfaces:** Produces `record Track(string Title, string Artist, BitmapImage? Cover)`; `static Task<Track?> NowPlaying.GetAsync()` — null unless current session PlaybackStatus is Playing.

- [ ] Implement with `GlobalSystemMediaTransportControlsSessionManager.RequestAsync()`, `GetCurrentSession()`, `TryGetMediaPropertiesAsync()`, thumbnail stream → frozen `BitmapImage`. Any exception → null.
- [ ] Verify manually in Task 3 (WinRT session can't be unit-tested).

### Task 3: Screensaver window + app

**Files:** Create `src/CoverGlow/App.xaml(.cs)`, `src/CoverGlow/GlowWindow.xaml(.cs)`, `src/CoverGlow/Wallpaper.cs`

**Interfaces:** Consumes `ScreenArgs.Parse`, `NowPlaying.GetAsync`. Produces `static string? Wallpaper.Path()` (SPI_GETDESKWALLPAPER 0x73).

- [ ] App: Run → one borderless topmost `GlowWindow` per screen, hide cursor; Preview → Shutdown; Config → MessageBox "CoverGlow has no settings." 
- [ ] Window layers: wallpaper image; blurred cover (BlurEffect radius 80, scale 1.4, slow 30s pan/zoom loop); dark gradient; date + clock (top-centre); sharp cover (≤320px, rounded) + title · artist. 1s timer polls; track key = Title+Artist; change → 800ms crossfade.
- [ ] Close all windows on key, mouse button, or mouse move > 10px.
- [ ] Verify: `dotnet run -- /s` with Spotify web playing → cover shows; skip song → crossfades; pause → wallpaper. Commit.

### Task 4: Release + repo
**Files:** Create `README.md`, `LICENSE` (MIT), `.github/workflows/release.yml`

- [ ] `dotnet publish -c Release -r win-x64 --self-contained -p:PublishSingleFile=true`, copy exe to `CoverGlow.scr`; right-click Install works.
- [ ] README: what it is, screenshot, install (download .scr → right-click Install), build-from-source. Workflow builds `.scr` on tag push and attaches to release. Commit.
