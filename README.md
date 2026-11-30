# Bangalore Events

A personal, non-commercial dashboard of upcoming events in Bangalore. A small Python ingester pulls
public event feeds every 6 hours (GitHub Actions), merges them into `data/events.json`, and a static
React site on GitHub Pages shows them. It installs on Android as an app and works offline with the
last data it saw.

No servers, no database, no accounts, no ads, no trackers, no cost.

```
GitHub Actions (every 6h + manual)
  → python -m ingest  → data/events.json + data/meta.json → commit
  → build web/ with that data → GitHub Pages
```

## Run the ingester locally

Needs Python 3.12+.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # macOS/Linux: source .venv/bin/activate
pip install -e ".\ingest[dev]"
python -m ingest                      # writes data/events.json and data/meta.json
python -m ingest --dry-run -v         # fetch and log, write nothing
cd ingest; python -m pytest -q        # tests use fixture files only, no network
```

It exits non-zero only if every enabled source failed. A source that fails keeps its previous
upcoming events and shows as `failed` in `meta.json`.

## Run the site locally

Needs Node 20+.

```powershell
cd web
npm install
npm run dev        # copies ../data/*.json into public/ and starts Vite
npm run build      # production build in web/dist (includes the service worker)
npm run preview    # serve the build, e.g. to test install/offline
```

The site is served under `/<repo-name>/`. It defaults to `/bangalore-events/`; set `VITE_BASE`
to change it (CI sets it from the repo name automatically).

## Add a source

1. Open `ingest/sources.yaml` and add an entry:

   ```yaml
   - name: luma-some-community      # shown as the source badge
     type: ical
     enabled: true
     bangalore_specific: false      # true only if the feed lists nothing but Bangalore events
     url: "https://…/calendar.ics"
   ```

2. Run `python -m ingest -v` and check the count in the log.

Any iCal feed works with `type: ical`. For a Luma community calendar, open the calendar on
Luma → Subscribe → "Add iCal Subscription" and copy the URL (there's a commented template in
`sources.yaml`).

**Listing pages with structured data** use `type: jsonld`. It reads only the
`schema.org/Event` JSON-LD a page publishes. It never scrapes HTML, and it never opens
individual event pages:

```yaml
- name: allevents
  type: jsonld
  enabled: true
  max_pages: 3                     # how many start_urls to fetch per run
  start_urls:
    - { url: "https://allevents.in/bangalore/music", category: music }   # category hint for that page
    - "https://allevents.in/bangalore/all"
```

If a page has no Event JSON-LD, the source shows as `failed` with "no schema.org Event JSON-LD"
instead of guessing. AllEvents and District are configured but **off by default**; set
`enabled: true` to switch them on.

For a new kind of source, add a class in `ingest/ingest/sources/` that implements
`fetch() -> list[Event]`, register it in `sources/__init__.py`, and use `PoliteFetcher` for
every request. It sends the User-Agent, follows robots.txt (including `*`/`$` wildcards and
`Crawl-delay`), waits 2 s between requests to a host, and retries.

Areas and category keywords live at the top of `ingest/ingest/normalize.py`, so you can extend them there.

## One-time GitHub setup

1. Create a **public** repo and push this folder to `main`.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. **Settings → Actions → General → Workflow permissions: Read and write permissions** → Save.
4. **Actions → Ingest and deploy → Run workflow** to do the first run now (otherwise it waits for the next 6-hour slot).

The site will be at `https://<your-username>.github.io/<repo-name>/`.

The schedule is in UTC (`0 */6 * * *` = 05:30, 11:30, 17:30, 23:30 IST). GitHub may start scheduled
runs a few minutes late. Every run commits `meta.json`, which keeps the repo active so GitHub
doesn't pause the schedule.

## Install on Android

1. Open the site in **Chrome** on your phone.
2. Tap **⋮ → Install app** (or **Add to Home screen** → Install).
3. Launch it from the home screen. It opens full-screen without the browser bar, and shows the last
   loaded events when you're offline.

"Add to calendar" offers Google Calendar (opens the Calendar app on Android) or an `.ics` download.
