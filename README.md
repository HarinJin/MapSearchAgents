# MapSearchAgents

A map search system built on Claude's multi-agent architecture. A single LLM agent — the Translator — interprets natural language into a structured search plan; a deterministic script, `run-search.js`, executes that plan end-to-end (geocode, strategy execution, normalization, dedup, sort, conditional enrichment). An orchestrator (CLAUDE.md) ties the stages together, and an optional Insight agent turns the results into a narrative guide.

## How It Works

```
"Good hangover soup spots on the way from Gangnam to Pangyo"
                            │
                ┌───────────▼───────────┐
                │   🎯  Orchestrator    │   Classifies query, drives the pipeline
                └───────────┬───────────┘
                            │
                ┌───────────▼───────────┐
                │   🔤  Translator      │   LLM. "hangover soup" → 해장국, 죽, 우동
                │      (LLM)            │   Emits a SearchPlan: strategy="route", keywords=[...]
                └───────────┬───────────┘
                            │
                ┌───────────▼───────────┐
                │   ⚡  run-search.js   │   Code. geocode → strategy execution
                │      (deterministic)  │   (radius/route/point_travel) → normalize →
                │                       │   dedup → sort → conditional Google enrichment
                │                       │   (all API calls go through a file cache)
                └───────────┬───────────┘
                            │
                ┌───────────▼───────────┐
                │   💡  Insight         │   LLM, conditional (≥5 results + reviews).
                │      (LLM, if ≥5)     │   Builds guide sections, tips, warnings
                └───────────┬───────────┘
                            │
                ┌───────────▼───────────┐
                │  validate-page-data   │   Code. Verifies/auto-fixes required
                │  → generate-page.js   │   APP_DATA fields, then renders the HTML map
                └───────────┬───────────┘
                            │
                    📍 Final Results
                  (with map links & context)
```

The three LLM stages that used to exist between Translator and the HTML output — MapSearch (strategy planner), APIPicker (API executor), and PlaceEnricher (hours lookup) — have been **retired**. Their logic now lives in `scripts/run-search.js`, which performs the same steps deterministically and is cheaper and more reliable to re-run (their original prompts are kept for reference in `.claude/agents-retired/`). The post-render PageValidator agent was retired as well (2026-09-24): it had no browser tool and only re-ran the stage-5 code check, so render self-checks move into the conversational app's frontend.

## Features

- **Natural Language Understanding** — Handles slang, colloquialisms, and contextual expressions (e.g., "hip cafes for working" → cozy cafes with wifi/outlets)
- **Dual Map Provider** — Kakao Local API for Korean domestic search, Google Places API for international locations
- **6 Search Scenarios** — Daily search, travel planning, family/kids, time-based, pet-friendly, activities & sports
- **Route-Based Search** — Finds places along a route between two points, using the real road polyline (not straight-line interpolation)
- **Point-to-Point Travel Distance** — Filters by actual walking/driving distance from a point, not just straight-line radius
- **Time-Aware Enrichment** — Checks opening hours, warns about closing times, filters by "open now"
- **Interactive Map Output** — Generates standalone HTML maps with Leaflet, 3-panel layouts, and real road routing via OSRM
- **File-Based API Cache** — Every API call (geocode, keyword search, routes, Google enrichment) is cached to disk with a per-category TTL, so repeated or refined queries don't re-hit paid/rate-limited APIs
- **Conversational Local App** — A small Node HTTP server (`npm run app`) for chatting with the search pipeline in a browser instead of through Claude Code

## Architecture

### Pipeline Stages

| Stage | Name | Type | Role |
|-------|------|------|------|
| 1 | Query classification | Operator | Detects queryType (simple/contextual/route/complex) and cross-cutting scenarios |
| 2 | **Translator** | LLM (Sonnet) | Interprets slang/context/time/distance expressions into a `SearchPlan` JSON |
| 3 | **run-search.js** | Code | geocode → strategy execution (radius/route/point_travel) → normalize → dedup → sort → conditional Google enrichment |
| 4 | **Insight** | LLM, conditional | Analyzes reviews into guide sections/tips/warnings (only when ≥5 results and review data exist) |
| 5 | **validate-page-data.js** | Code | Verifies required `APP_DATA` fields before HTML generation, auto-fixes common gaps |
| 6 | **generate-page.js** | Code | Renders the standalone HTML map |

Full schema contracts for the Translator's `SearchPlan` output and `run-search.js`'s `AgentResponse` output live in [`docs/pipeline-schema.md`](docs/pipeline-schema.md); a narrative walkthrough of the pipeline is in [`docs/pipeline-overview.md`](docs/pipeline-overview.md).

### Query Classification

| Type | Example | Strategy |
|------|---------|----------|
| `simple` | "cafes near Gangnam Station" | Single-point radius search |
| `contextual` | "good places to chat over drinks" | Slang translation → keyword search |
| `route` | "on the way from Gangnam to Pangyo" | Route segmentation → zone search |
| `complex` | "comfort food on the way to Pangyo" | Route + slang, resolved in one Translator call |

### Cross-Scenario Support

Queries can match multiple scenarios simultaneously:

| Scenario | Trigger Keywords | Data Focus |
|----------|-----------------|------------|
| A. Daily | nearby, restaurants, cafes | Core place info + tags |
| B. Travel | trip, N-day itinerary, overseas cities | Ratings + day grouping + trip roles |
| C. Family | kids, stroller, family-friendly | Accessibility tags |
| D. Time-based | now, open, midnight, 24hr | Opening hours + closing warnings |
| E. Pet-friendly | dog, pet, veterinary | Pet policy tags + disclaimers |
| F. Activities | hiking, climbing, camping, surfing | Activity type tags |

## Setup

### Prerequisites

- Node.js >= 18.0.0
- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) CLI

### Installation

```bash
git clone https://github.com/HarinJin/MapSearchAgents.git
cd MapSearchAgents
npm install
```

### API Keys

Copy the example environment file and add your API keys:

```bash
cp .env.example .env
```

```env
# Required for Korean domestic search
# Get from: https://developers.kakao.com → My Application → App Keys → REST API Key
KAKAO_REST_API_KEY=your_key_here

# Required for international search
# Get from: https://console.cloud.google.com → Enable "Places API"
GOOGLE_PLACES_API_KEY=your_key_here

# Search Settings
DEFAULT_SEARCH_RADIUS=2000
MAX_RESULTS=15
ROUTE_SEGMENT_DISTANCE=5000
```

## Usage

### With Claude Code

Open the project in Claude Code and ask naturally:

```
"Find cafes good for working near Gangnam Station"
"Ramen shops in Shibuya, Tokyo"
"Pet-friendly cafes in Seoul"
"What's open near Jamsil at midnight?"
"Family-friendly restaurants on the way from Gangnam to Pangyo"
```

The orchestrator (`CLAUDE.md`) classifies your query, calls the Translator to build a `SearchPlan`, runs `scripts/run-search.js` to execute it, and returns results with clickable map links — generating an interactive HTML map when appropriate.

### Conversational Local App

For a chat-style UI outside of Claude Code, run the bundled local server:

```bash
npm run app
# → MapSearchAgents conversational app running at http://localhost:8787
```

This starts a plain Node `http` server (`app/server.mjs`, no framework). It serves the redesigned screen from `web/dist` at `/` once that is built, and the original chat UI (`app/public/`) at `/legacy/` (also at `/` until then). Two ways to run a turn:

- `POST /api/turn` + `GET /api/turn/{id}/events` — stage events over Server-Sent Events (echo chips and a map anchor, understood plan or a clarify question, places, answer, recommendations). The contract lives in `docs/frontend-brief/README.md` §4-2; a dev viewer is at `http://localhost:8787/dev/turns`, and `node scripts/eval/turn-smoke.mjs "질문" --base=http://localhost:8787` prints a turn's timeline.
- `POST /api/search` — the original one-shot response used by `app/public/`.

Around them:

- `POST /api/guide` + `GET /api/guide/{jobId}/events` — the paid review guide (cost preview, then a streamed job: reviews n/10 → writing → guide JSON; §4-2-1). `GET /api/guide/status` is the polling form.
- `GET /api/photo?ref=&w=` — place photos through the server, so Google photo URLs (which carry the API key) never reach the browser. Disk-cached under `.cache/photos/`, daily cap 100 (`GOOGLE_DAILY_PHOTO_CAP`).
- `POST /api/client-report` — the screen's self-check results, appended to `.cache/client-reports/`.
- Every result set is auto-fixed and validated with the same rules as `scripts/validate-page-data.js` before it is sent; the outcome is in `meta.validation`.

Every judgment is a headless `claude -p` call on sonnet with tools off (`scripts/utils/claude-cli.js`); a fast decision layer (`scripts/decision/`, sonnet by default, Jev via OpenRouter behind `DECISION_BACKEND=jev`, or the open replica on this Mac behind `DECISION_BACKEND=openjev` with `node scripts/decision/openjev-local.mjs` running) runs next to the translator and asks for the location instead of inventing one. A message either triggers a new `run-search.js` search or refines the previous result set with zero extra API calls. Review enrichment never runs during a search turn; Google text search is metered against a daily cap (30 calls). The server listens on `127.0.0.1` only; set `HOST=0.0.0.0` to reach it from another device on the LAN.

### CLI Scripts (Direct)

```bash
# Run the full deterministic pipeline from a Translator-shaped plan
node scripts/run-search.js --plan='{"query":"강남역 근처 카페","provider":"kakao","strategy":"radius","origin":{"name":"강남역"},"keywords":["카페"]}'
node scripts/run-search.js --file=plan.json
node scripts/run-search.js --file=plan.json --dry-run     # preview API calls without executing
node scripts/run-search.js --file=plan.json --no-cache    # bypass the file cache

# Lower-level scripts (used internally by run-search.js; useful for debugging)
node scripts/kakao-search.js keyword "카페" --x=127.028 --y=37.498 --radius=1000
node scripts/kakao-search.js category FD6 --x=127.028 --y=37.498
node scripts/kakao-search.js geocode "강남역"
node scripts/google-places.js find "ramen" --lat=35.6595 --lng=139.7004
node scripts/google-places.js check-open PLACE_ID
node scripts/google-places.js enrich --places='[{"name":"...", "lat":..., "lng":...}]'
node scripts/kakao-routes.js route --origin='{"lat":...,"lng":...}' --destination='{"lat":...,"lng":...}'
node scripts/google-routes.js route --origin='{"lat":...,"lng":...}' --destination='{"lat":...,"lng":...}' --mode=DRIVE
node scripts/google-distance.js filter --origin='{"lat":...,"lng":...}' --places='[...]' --threshold=5000 --mode=walking

# HTML generation + validation
node scripts/validate-page-data.js --file=output/data.json
node scripts/generate-page.js --file=output/data.json --open
```

### Category Codes (Kakao)

| Code | Category |
|------|----------|
| FD6 | Restaurants |
| CE7 | Cafes |
| AT4 | Tourist Attractions |
| CT1 | Cultural Facilities |
| AD5 | Lodging |
| HP8 | Hospitals |

## Project Structure

```
MapSearchAgents/
├── .claude/
│   ├── agents/                  # Active agent definitions
│   │   ├── translator.md       # NL → SearchPlan interpreter
│   │   ├── insight.md          # Review analysis → guide sections (conditional)
│   │   └── recommender.md      # Suggests follow-up queries users wouldn't think to ask (v0 draft)
│   ├── agents-retired/          # Retired agents, kept for reference only
│   │   ├── map-search.md       # Was: search strategy planner
│   │   ├── api-picker.md       # Was: API executor
│   │   ├── place-enricher.md   # Was: opening-hours enrichment
│   │   └── page-validator.md   # Was: post-render check (moved into the app frontend)
│   └── skills/
│       └── map-search/         # Skill config + reference docs (slang dictionaries, guide schema)
├── app/                          # Conversational local web app (npm run app)
│   ├── server.mjs              # Node http server: NL → plan → run-search.js
│   └── public/                 # Static chat UI
├── scripts/
│   ├── run-search.js           # Deterministic pipeline: geocode → strategy → normalize → dedup → sort → enrich
│   ├── validate-page-data.js   # Pre-render APP_DATA validation + auto-fix
│   ├── generate-page.js        # HTML map generator
│   ├── kakao-search.js         # Kakao Local API CLI (used internally by run-search.js)
│   ├── kakao-routes.js         # Kakao route polyline CLI
│   ├── google-places.js        # Google Places API CLI
│   ├── google-routes.js        # Google route polyline CLI
│   ├── google-distance.js      # Real-distance filtering (Distance Matrix)
│   ├── types/
│   │   ├── place.js            # Place/AgentResponse schema & normalization
│   │   └── enrichment.js       # Time condition parsing/types
│   └── utils/
│       ├── cache.js             # File-based API cache (.cache/{namespace}/{hash}.json, per-category TTL)
│       ├── geocode.js          # Address ↔ coordinate conversion
│       ├── route-segment.js    # Route segmentation (Haversine)
│       └── review-filter.js    # Keyword-based filtering
├── docs/
│   ├── pipeline-schema.md      # Formal SearchPlan / AgentResponse contract
│   └── pipeline-overview.md    # Narrative pipeline walkthrough
├── data/
│   └── slang-dictionary.json   # Slang → keyword mapping
├── output/                     # Generated HTML maps
├── .cache/                     # File cache for API responses (gitignored)
├── CLAUDE.md                   # Orchestrator instructions
├── .env.example                # Environment template
└── package.json
```

## Data Schema

Each place returned by the pipeline is normalized into a three-layer structure:

```
┌─────────────────────────────────────────┐
│  Layer 1: Core Provider Data            │
│  name, address, coordinates, category,  │
│  phone, mapUrl, distance, provider      │
├─────────────────────────────────────────┤
│  Layer 2: Enrichment (Google, via       │
│  run-search.js's conditional trigger)   │
│  rating, reviewCount, openNow,          │
│  closingTime, closingWarning, photoUrl  │
├─────────────────────────────────────────┤
│  Layer 3: Agent Context                 │
│  tags[], suitability[], dayGroup,       │
│  tripRole, areaGroup, disclaimer        │
└─────────────────────────────────────────┘
```

Only non-null fields are included in the response. The full formal schema (`SearchPlan` in, `AgentResponse` out) is defined in [`docs/pipeline-schema.md`](docs/pipeline-schema.md).

## Caching

Every API call made by `run-search.js` (geocode, keyword/category search, routes, distance matrix, Google find/details) is transparently cached to disk under `.cache/{namespace}/{sha1(params)}.json`. TTLs vary by category — geocoding results for 30 days, Google find/details for 7 days, routes/distance-matrix for 1 day, and keyword/category search for 6 hours. Use `--no-cache` on `run-search.js` (or set `plan.noCache`) to force a fresh call, e.g. when re-checking a time-sensitive "open now" query. Cache hit/miss counts are reported in the response's `meta.apiCalls` / `meta.cacheHits`.

## Map Visualization

The system can generate interactive HTML maps with:

- **3-Panel Layout** — Place list (left) + Map (center) + Trip planner (right)
- **Real Road Routing** — Actual driving routes via OSRM, not just straight lines
- **Marker Clustering** — Category-colored markers with click-to-detail popups
- **Drag & Drop Itinerary** — Build multi-day travel plans by dragging places
- **Route Optimization** — Nearest-neighbor algorithm for efficient ordering
- **localStorage Persistence** — Save and reload travel plans

## API Providers

| Provider | Coverage | Strengths | Limitations |
|----------|----------|-----------|-------------|
| **Kakao Local** | South Korea | Accurate Korean addresses, rich category system | No ratings, no hours, no reviews |
| **Google Places** | Worldwide | Ratings, reviews, hours, photos | Paid (with $200/mo free credit) |
| **OSRM** | Worldwide | Free road routing & distance | No traffic data |

## License

MIT
