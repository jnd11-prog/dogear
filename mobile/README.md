# dogear on iPhone

This folder is dogear's iPhone app, made with [Capacitor](https://capacitorjs.com/docs/v8). The app opens the live site at `dogear-liard.vercel.app`, so a change merged to `main` reaches the app without a new App Store version.

The app adds pull to refresh, swipe to go back, an offline screen, and the iPhone share sheet for saving the journal and profile files. Those are in `ios/App/App/SceneDelegate.swift` and `www/offline.html`.

## Why it opens the live site

Capacitor's docs say `server.url` isn't intended for production, and bundling the pages would be safer with Apple's rule 4.2 against repackaged websites. We use it for now because the pages call server functions that change often, and a bundled copy would stop working whenever one changed. If App Review rejects the app under 4.2, bundling the pages is the next step.

The journal is saved inside the app, separately from the one in Safari. To move it, save the journal file in one and open it in the other.

## Build it

You need a Mac with Xcode 26 or later and Node.js 22 or later.

```sh
cd mobile
npm ci
npm run sync    # copy the settings into the Xcode project
npm run open    # open it in Xcode, then press Run
```

## Before the first upload

- The app ID is `app.dogear.ios`. It can't change after the first upload, so change it in `capacitor.config.json` and in Xcode first if you want another one.
- In Xcode, open App, then Signing & Capabilities, and choose your team.
- Raise the build number in Xcode for every upload.
- If the site moves to its own domain, update the address in `capacitor.config.json` and `www/offline.html`. People's journals are tied to the address, so move them first.
