# surgediagnostics.com

The Surge Diagnostics website (moved here from commonwealthutilityaudits.com on 14 Dec 2026; the old address forwards here from a separate repo, zakrz-source/commonwealthutilityaudits-redirect): plain static HTML, CSS and JS, with no build step. It's hosted on GitHub Pages and publishes from `main`.

## Layout

```
/                    index.html            Home
/how-it-works/       how-it-works/index.html
/pricing/            pricing/index.html
/about/              about/index.html
/start/              start/index.html      Free bill check (intake + booking)
/privacy/            privacy/index.html
404.html                                   GitHub Pages serves this for missing pages
assets/css/site.css                        All styles
assets/js/site.js                          Small enhancements only; site works without JS
assets/img/                                Images
CNAME                                      Custom domain for GitHub Pages
.nojekyll                                  Serve files as-is (no Jekyll processing)
robots.txt, sitemap.xml
```

Each page lives in its own folder as `index.html`, which gives clean URLs (`/pricing/`, not `/pricing.html`).
The header and footer are copied into every page. If you change one, change them all.

## Preview locally

Run "commonwealthutilityaudits-site" from `.claude/launch.json`, or run this:

    python3 -m http.server 8793 --bind 127.0.0.1

Then open http://127.0.0.1:8793

## Publish

    git add -A && git commit -m "..." && git push

## Pre-launch switches (remove at launch)

- `<meta name="robots" content="noindex, nofollow">` in every page
- `robots.txt` set to `Disallow: /`

## DNS for surgediagnostics.com (Namecheap → GitHub Pages)

| Type  | Host | Value                   |
|-------|------|-------------------------|
| A     | @    | 185.199.108.153         |
| A     | @    | 185.199.109.153         |
| A     | @    | 185.199.110.153         |
| A     | @    | 185.199.111.153         |
| CNAME | www  | zakrz-source.github.io. |

Delete Namecheap's parking records (the default CNAME `www` → parkingpage and the URL redirect `@`).
Once the certificate is issued, turn on "Enforce HTTPS" in the repo's Pages settings.
