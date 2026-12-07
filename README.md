# SixClips GTA 6 checklist (static site)

Mobile-first checklist of GTA 6 money methods, secrets and rare cars. Static HTML/CSS/JS, no build step on the host, no trackers, no cookies. Ticks are saved in the visitor's browser (`localStorage`) only.

- `index.html`, `style.css`, `app.js`, `config.js` - the site.
- `data/guide_db.json` - generated from the SixClips `guide_db` (verified entries only are shown).
- `data/map.json`, `assets/leonida-map.webp` - the SixClips Leonida map: the GTA VI Community Mapping Project community map (Yanis, CC BY 4.0, https://map.gtadb.org, licence https://creativecommons.org/licenses/by/4.0/), cropped and re-encoded, pins by SixClips. No official Rockstar art or fan-site maps.
- `assets/logo.png` - SixClips logo. `assets/fonts/Anton-Regular.ttf` - Anton (SIL Open Font License).
- `config.js` - Kit form settings. The signup posts the visitor's email to the Kit subscriptions endpoint (form 10296000, double opt-in on); `signupPageUrl` is the fallback Kit page. Ticks never leave the browser.

Not affiliated with Rockstar Games or Take-Two Interactive.

## Updating (box side, not part of this repo)
`python3 /workspace/sixclips/site/build_site.py` regenerates `data/` and `assets/` from `guide_db` and `tools/leonida_map.py`; `bash /workspace/sixclips/site/publish.sh` commits and pushes to GitHub Pages.
