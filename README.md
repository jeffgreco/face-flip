# Face Flip

Cycle through your favorite watchfaces on Pebble Round 2. Hold **Up** for the previous face or **Down** for the next. Both directions wrap around.

## Setup

1. Build the app below and open `build/face-flip.pbw` on your paired phone with the Pebble app (2.0 or later).
2. Allow **Read Apps** and **Launch Apps**. Internet access is optional for store thumbnails.
3. On the watch, open **Settings → Quick Launch** and assign both **Up** and **Down** to Face Flip.
4. In the mobile app, open Face Flip settings. Check the faces you want, move them with the arrows and tap **Save rotation**. **Use locker order** restores automatic selection.

You can also open Face Flip from the watch launcher, press Select to browse, then use Up and Down to highlight a face and Select to toggle inclusion. Changes on the watch save immediately.

The watch needs a connected phone. Face Flip remembers the last face it launched through the rotation. A manual change or **Show on watch** preview can leave the current face out of sync with that position. The picker reads up to 200 locker items.

## Build

Install Node.js and the [Pebble SDK](https://developer.repebble.com/sdk/). The project targets `gabbro` and was built with SDK 4.44.

```sh
node make-settings.cjs
pebble build
node test.cjs
```

Regenerate settings after editing the template, thumbnail code or local previews. For optional browser tests, install Google Chrome and run the following commands in the project directory.

```sh
npm install --no-save --package-lock=false playwright
node check-ui.cjs
node check-thumbnails.cjs
```

The tests simulate the phone and locker. The thumbnail test also calls the live store for one public watchface. Physical watch and phone behavior remains unverified.

## Thumbnails and privacy

Opening the picker can send each unbundled watchface UUID to `appstore-api.repebble.com` and request images from `assets.repebble.com`. The picker prefers Round 2 screenshots, then Time Round screenshots, then icons. It caches successful lookups for seven days and uses initials when no preview is available. Flipping faces does not make store requests.

For a private face, put a PNG in `local-previews/` and create `previews.local.json` mapping the lowercase watchface UUID to the file path. Both are ignored by Git.

```json
{
  "10000000-0000-4000-8000-000000000001": "local-previews/my-face.png"
}
```

Bundled images skip store lookup and become part of the generated settings page and PBW. Leave out personal previews when building for distribution.
