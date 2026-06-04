# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Node.js service with React frontend that presents an existential questionnaire and generates personalized philosophical analysis using Pollinations.ai for all AI generation (Claude Sonnet 4.6 for text, z-image-turbo for images). Users answer questions about meaning, paradox tolerance, and emotional expression, then receive an archetype-based analysis with generated imagery. Live at https://signals.pinecone.website

## Commands

**Development (two terminals):**

```bash
export $(cat .env | xargs) && yarn start:dev         # Terminal 1: TypeScript server on port 3000 (tsx)
yarn dev                                            # Terminal 2: Vite dev server on port 5173
```

Open http://localhost:5173 for development. TypeScript files run directly via `tsx` with hot-reloading via nodemon.

Local environment variables are stored in `.env` (not committed).

**Production:**

```bash
yarn build:server    # Compile TypeScript backend to dist-server/
yarn build           # Build React app to dist/
yarn start           # Start Express server (serves API + built React app)
```

**Install dependencies:**

```bash
yarn install
```

**Lint & Format:**

```bash
yarn lint              # ESLint
yarn format            # Prettier (write)
```

No test commands are currently configured.

## Architecture

### Request Flow

1. User completes React questionnaire at `/`
2. React app POSTs to `/api/submit` with `{ answers: { questionId: choiceIndex } }`
3. Server converts to simple format `{ submitted_at, answers: { questionTitle: answerText } }`, stores with token
4. Server responds with `{ ok: true, token }`, spawns `ai_worker_results.ts` as detached process (via `npx tsx`)
5. React app navigates to `/results/:token` and polls `/api/results/:token/status` until ready (bookmarkable)
6. **Worker chain** (each spawns the next as a detached process via `npx tsx`):
    - `ai_worker_results.ts` → retrieves submission by token, generates structured JSON via Pollinations, stores in `raw_results`
    - `ai_worker_html.ts` → reads `raw_results`, generates semantic HTML via Pollinations, stores in `html`
    - `ai_worker_image.ts` → reads `raw_results`, generates folk-art illustration via Pollinations.ai, stores in `image`
7. React Results page fetches `/api/results/:token` and renders at `/results/:token`

### Key Files

**Backend (src/, TypeScript):**

- **src/server.ts** - Express server with API routes and SPA fallback
- **src/ai.ts** - AI integration with three functions:
    - `generateResults()` - Structured JSON output via Pollinations (Claude Sonnet 4.6, tool use for schema enforcement)
    - `generateHTML()` - Converts JSON results to semantic HTML via Pollinations (Claude Sonnet 4.6)
    - `generateImage()` - Generates folk-art style illustration via Pollinations (z-image-turbo model)
- **src/utils.ts** - Shared utilities:
    - `handleRawSubmission(payload, token)` - Stores submission payload with token in database
    - `getDbConnection()` - Database connection with MariaDB → mysql2 → file fallback (typed as `DbConnection`)
    - `uploadToSpaces()` - Uploads files to DigitalOcean Spaces CDN
- **src/types.ts** - Shared TypeScript interfaces:
    - `DbConnection` - Database connection type (compatible with MariaDB and MySQL drivers)
    - `ExistentialResults` - Structured AI output schema
    - `ImageResult` - Image generation result with base64 and prompt
    - `SubmitBody` - API request body type
- **src/ai_worker_results.ts** - Step 1: Retrieves submission by token, generates structured JSON results, spawns html worker
- **src/ai_worker_html.ts** - Step 2: Generates HTML from results, spawns image worker
- **src/ai_worker_image.ts** - Step 3: Generates folk-art illustration, uploads to Spaces CDN
- **tsconfig.server.json** - TypeScript compiler configuration for backend (target: ES2022, strict mode enabled)

**Frontend (client/):**

- **client/src/App.jsx** - Root component with page routing (Welcome → Questionnaire → Results)
- **client/src/hooks/useQuestionnaire.js** - Data-driven state management:
    - Branching is automatic: if a question has a `variants` array, shows `variants[answerIndex]` after answering
    - No hardcoded question IDs—adding branching only requires adding `variants` to questions.json
- **client/src/components/** - Question, ChoiceButton, ProgressBar
- **client/src/pages/** - Welcome, Questionnaire, Results

**Data:**

- **data/questions.json** - Question definitions with IDs, titles, choices, and optional `variants` array for branching
- **data/prompt-results-system.txt** - System prompt for structured results generation
- **data/prompt-results-user.txt** - User prompt template for results (includes `{{QA_PAIRS}}` placeholder)
- **data/prompt-html-system.txt** - System prompt for HTML generation
- **data/prompt-html-user.txt** - User prompt template for HTML (includes `{{RESULTS}}` placeholder)
- Image generation prompt is built inline in `ai.js` (style rules condensed for URL-based API)

### Questions Structure

Questions are defined in `data/questions.json`. Branching is built into the data structure:

```json
{
  "id": "Kx9mRt4wLp2Q",
  "title": "Q14. If your inner life were a landscape...",
  "choices": ["A coastline...", "A forest...", "A city...", "A desert...", "A mountain range..."],
  "variants": [
    { "id": "Q14A", "title": "Q15A. Living at the edges...", "choices": [...] },
    { "id": "Q14B", "title": "Q15B. What stays hidden...", "choices": [...] },
    ...
  ]
}
```

When a question has a `variants` array, the user sees `variants[answerIndex]` as a follow-up before continuing to the next main question. Questions without `variants` proceed linearly.

### API Endpoints

| Method | Path                         | Description                                  |
| ------ | ---------------------------- | -------------------------------------------- |
| GET    | `/api/questions`             | Returns questions.json                       |
| POST   | `/api/submit`                | Submit answers, returns `{ ok, token }`      |
| GET    | `/api/results/:token`        | Get results as JSON `{ token, html, image }` |
| GET    | `/api/results/:token/status` | Poll for result readiness `{ ready }`        |
| GET    | `/results/:token`            | React SPA results page                       |
| GET    | `/results/:token/image`      | Regenerate result image                      |

### Database

Uses MariaDB/MySQL with fallback to file-based storage (`data/incoming.jsonl`).

Tables:

- `incoming` - Submissions (`token`, `result_raw`, `received_at`)
- `results` - Processed results (`token`, `raw_results`, `html`, `image`)

The `result_raw` column stores a simple JSON format:

```json
{
  "submitted_at": "2024-01-18T...",
  "answers": {
    "Q1. When something feels important...": "An idea or insight",
    "Q2A. Understanding what's happening...": "More steady",
    ...
  }
}
```

The `image` column stores URLs to DigitalOcean Spaces CDN (not blobs).

### Environment Variables

**Database:** `MARIADB_HOST`, `MARIADB_USER`, `MARIADB_PASSWORD`, `MARIADB_DATABASE`, `MARIADB_PORT` (or `MYSQL_*` equivalents)

**Pollinations.ai:** `POLLINATIONS_API_KEY`

**DigitalOcean Spaces (S3-compatible):** `SPACES_ENDPOINT`, `SPACES_BUCKET`, `SPACES_KEY`, `SPACES_SECRET`

### AI Output Schema

The AI response is strictly validated (via tool use schema) to include:

- `archetype_name` and `archetype_description` (metaphorical, not clinical; names should feel like tarot/folklore figures, not "[Place] [Occupation]" compounds)
- `summary`, `reflection` (exactly 2 paragraphs, 6-8 sentences, includes disclaimer)
- `alignment_signals` (3-5 signs of existing alignment)
- `misalignment_signals` (3-5 potential warning signs)
- `alignment_moves` (3-5 experimental ideas)
- `prompts` (3-5 reflective questions)
- `alt_archetypes` (exactly 2 alternative names)
- `evidence` (narrative paragraph grounded in answers, no Q-labels)
- `reading_list` (3 books/philosophers with reasons tied to answers)

### Design Constraints

The AI system prompt explicitly prohibits:

- Psychological inferences beyond Q&A data
- Inferring trauma, diagnosis, or attachment style
- Using absolute language
- Naming traits unless directly supported by answers

Archetypes are framed as exploratory lenses, not identity labels. Speculation must be labeled as hypothesis ("you may notice…", "it might feel like…").

### Image Generation Style

The image prompt enforces a specific aesthetic:

- Mid-century children's book illustration style (Bernice Myers, Mary Blair, Miroslav Šašek)
- Expressive, characterful human figures with personality, gesture, and emotion—not geometric pictograms
- Elongated limbs, fluid bodies, simplified but expressive faces (almond eyes, suggested expressions)
- Narrative warmth and whimsy—images should feel like moments, not symbol charts
- Decorative flourishes: starbursts, celestial bodies, botanicals, patterns
- Handmade texture: visible brushstrokes, ink bleed, misregistration, gouache/risograph quality
- 6-8 color palette: ochre, rust, terracotta, mustard, burnt sienna, cream, olive, warm peach as foundation, with 1-2 saturated accents (rich teal, vivid coral, seafoam green, deeper plum)
- No realism, gradients, dramatic lighting, or text

### UI Color Scheme

The questionnaire UI uses a dark blue palette:

- **Background:** `#1a1f2e` (deep navy)
- **Primary accent:** `#5b8def` (bright blue) - buttons, focus states, blockquotes
- **Secondary accent:** `#a78bfa` (soft violet) - progress bar, spinners, links
- **Text light:** `#e8ecf4` (cool white)
- **Text medium:** `#b4bfd0` (cool gray)
- **Text muted:** `#6b7a8f` (slate)
