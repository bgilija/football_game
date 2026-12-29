# For the owner

Nothing here blocks development.

## To play on a phone without this computer

1. **Switch on GitHub Pages (once, 1 minute).** Open https://github.com/bgilija/football_game/settings/pages and choose
   **GitHub Actions** under "Build and deployment", "Source". Then open the newest run of the workflow **Phone** in the tab
   Actions and choose "Re-run all jobs", or wait for the next push.
2. **Make the key for Android (once, 1 minute).** Run `npm run android:key` in this folder. It makes a key in
   `pixel-career-key` in your home folder and stores it in the secrets of the repository. Keep a copy of the folder.
   Without this step every new APK needs the old app to be removed first, together with its saved games.
3. **On the phone** open https://bgilija.github.io/football_game/versions.html. "Play" opens a version in the browser, and
   "Add to Home screen" or "Install app" in the menu of Chrome makes an icon. "APK" downloads the app. Android asks once
   whether Chrome may install apps.

## Everything else

0. **Try the first chances on your phone (now, 5 minutes).** Run `npm run dev -- --host` and open the
   printed address on a phone in the same Wi-Fi. Does aiming answer your thumb? Is time slow enough?
1. **License (any time).** The repository is public without a license, so others may read the code but
   not use it. If you want something else, choose a license and add a `LICENSE` file.
2. **Trademark check of the name (before M13).** `Pixel Career` and `com.pixelcareer.game` are set in
   `app.config.ts`. Search the trademark registers of the countries where you will publish. The bundle
   ID cannot change after the first store upload.
3. **Store accounts (before M14).** Google Play Console and Apple Developer need your identity and
   payment. Exact steps are written in M13 and M14.
