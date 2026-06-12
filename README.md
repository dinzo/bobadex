# Bobadex 🧋

*Gotta sip 'em all.*

A tiny, private web app for remembering every boba order — which shop, which drink,
how sweet, how much ice, which toppings, a photo of the moment, and whether it
was a keeper. Plus a map of every shop conquered.

Built for exactly one very important user. 💜

**No accounts, no server, no tracking.** All data lives on the phone itself
(orders in local storage, photos in IndexedDB). It installs to the iPhone home
screen like a real app and works offline. The only network it ever touches is
OpenStreetMap, to draw the map tab.

---

## What's in here

| File | What it is |
|---|---|
| `index.html`, `styles.css`, `app.js` | the whole app |
| `manifest.webmanifest`, `sw.js` | makes it installable + offline |
| `icons/`, `favicon.svg`, `fonts/` | the cute parts |
| `vendor/leaflet/` | the map library (self-hosted, no API key needed) |
| `tools/` | dev-only stuff (icon generator, screenshot tests) — safe to delete |

## Deploy it (one-time, ~5 minutes)

The app is plain static files — no build step. Any static host works, but the
easiest from Windows is **Netlify Drop**:

1. Go to <https://app.netlify.com/drop> and sign in (free account).
2. Drag this whole `bubble-tea` folder onto the page.
3. Netlify gives you a URL like `https://something.netlify.app`.
   In **Site settings → Change site name** you can make it cuter, e.g.
   `https://bobadex.netlify.app` (if it's free!).
4. Text her the link. Done — it's HTTPS, which offline mode, the camera,
   and location features all require.

Updating later: drag the folder onto the site's **Deploys** tab. (If you change
`styles.css`/`app.js`, also bump the `CACHE` version string at the top of `sw.js`
so phones pick up the new version on their next launch.)

<details>
<summary>Other free options</summary>

- **Cloudflare Pages** — dashboard → Workers & Pages → Create → Pages → *Upload assets*, drag the folder.
- **GitHub Pages** — push this folder to a repo, enable Pages on the main branch.
- **Vercel** — `npx vercel` in this folder.
</details>

## Put it on her iPhone

1. Open the link in **Safari**.
2. Tap the **Share** button (square with the up arrow).
3. Tap **“Add to Home Screen”**, then **Add**.

That's it — a Bobadex icon appears on her home screen, opens full-screen with
no browser chrome, and works without signal (the app shows a friendly hint
about this on first visit too).

## How she uses it

- **Big ＋ button** → log a sip: pick/add the shop, name the drink, slide the
  sweetness (the little cup reacts!), pick ice + toppings, snap a **photo**,
  give the verdict (😍 / 🙂 / 😕), add a note.
- **Back at a shop she's been to?** Open the shop → her **go-to order** is
  pinned at the top, with a **“Same again”** button that pre-fills the whole
  form in one tap.
- **Per-shop notes** solve the sweetness-scale chaos: e.g. *“their 30% = a
  normal 50%”* — shown on the shop page **and** right inside the form whenever
  she logs there.
- **Map tab** 🗺️ → every pinned shop as a cute boba pin. **Find me** sorts her
  shops by how far away they are right now, and **“Find new boba nearby”**
  jumps to a bubble-tea search in Apple/Google Maps around her.
  - Shops get pinned with one tap: **“we're there right now — pin it!”** when
    adding a new shop, or **✏️ → Pin to my location** on any shop page.
    (iOS will ask once for Location permission — choose “Allow While Using”.)
- **Diary tab** → her whole boba history by month, searchable, with photos.

## Keeping her data safe

Data lives only on her phone. **Settings → Save a backup** shares a single
`.json` file **with all photos baked in** (AirDrop it to you, or save to
iCloud Files) — and **Restore a backup** brings everything back, e.g. on a
new phone. Worth doing once in a while! (Photos are auto-shrunk to keep the
file reasonable.)

> iOS note: because data is stored by the browser, she should open the app
> from the **home-screen icon** (not random Safari tabs), and avoid
> Settings → Safari → “Clear History and Website Data”, which would wipe it.
> Backups make even that scenario painless.

## Preview on this PC

```powershell
cd D:\Projects\bubble-tea
python -m http.server 4173
# then open http://localhost:4173
```

## Make it hers

- Colors live at the top of `styles.css` (`:root` block) — swap the taro/blush
  accents in one place.
- She can set her name in **Settings** for a personalized hello.
- App name on the home screen: `short_name` in `manifest.webmanifest`.
