# Vison Music

A liquid glass music app. It plays songs with the YouTube player, so it works with YouTube Music tracks and needs no login.

![Vison Music icon](icons/icon-512.png)

## What is inside

| File | Use |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | The app |
| `manifest.webmanifest`, `sw.js` | Install support and the offline app shell |
| `icons/` | App logo in each size |
| `server.mjs` | Small local web server (`npm start`, port 3001) |
| `capacitor.config.json`, `tools/build-www.mjs` | Wrap the web app as an Android app |
| `.github/workflows/pages.yml` | Publish the website on GitHub Pages |
| `.github/workflows/android.yml` | Build an Android APK in GitHub Actions |

## Website

The website is published with GitHub Pages at `https://arslanlegendryg-jpg.github.io/vison-music/`.

Open that link on any phone or computer. It is a full web app and it can be installed.

## Install on your devices

- **Android:** open the link in Chrome. Tap **Install app** in the top bar, or the menu → **Install app**.
- **iPhone and iPad:** open the link in Safari. Tap **Share** → **Add to Home Screen**.
- **Windows, Mac, Linux:** open the link in Chrome or Edge. Click **Install app** in the top bar.

The installed app opens in its own window, with the Vison Music logo and a blue note icon.

## Android APK download

The repo has a workflow that builds a real APK file.

1. On GitHub, open **Actions** → **Build Android APK** → **Run workflow**.
2. Wait about 5 minutes.
3. Open the finished run and download the artifact **vison-music-android**. It holds `app-debug.apk`.
4. Copy the APK to your Android phone. Open it and allow install from this source.
5. On a phone, a tag push (`git tag v1.0.0 && git push origin v1.0.0`) also puts the APK on the **Releases** page.

Notes:

- This is a debug APK. It installs on a phone, but the Play Store needs a signed release build and a Google Play account.
- The APK uses the default Capacitor launcher icon and splash screen. Change them with `@capacitor/assets` if you want the Vison Music logo there.
- iPhone and iPad cannot install an `.ipa` without an Apple Developer account. Use **Add to Home Screen** on iPhone. It works the same way.
- Windows, Mac and Linux install from the browser (above). This repo does not build `.exe`, `.dmg` or AppImage files.

## Run locally

```bash
npm start
```

Open `http://localhost:3001`.

## Notes

- The built-in song list has 12 tracks. Paste any YouTube or YouTube Music link into **Up Next** to add and play it.
- Search and Favorites only look in the local list and added links.
- Playback needs internet. The app shell opens offline.
- New icons: run `npm run icons` (needs Python 3).
