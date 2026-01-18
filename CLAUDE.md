# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Node.js webhook service with React frontend that presents an existential questionnaire and generates personalized philosophical analysis using OpenAI's structured output API. Users answer questions about meaning, paradox tolerance, and emotional expression, then receive an archetype-based analysis with generated imagery.

## Commands

**Development (two terminals):**
```bash
export $(cat .env | xargs) && nodemon src/server.js   # Terminal 1: Express API on port 3000
yarn dev                                            # Terminal 2: Vite dev server on port 5173
```
Open http://localhost:5173 for development.

Local environment variables are stored in `.env` (not committed).

**Production:**
```bash
yarn build           # Build React app to dist/
yarn start           # Start Express server (serves API + built React app)
```

**Install dependencies:**
```bash
yarn install
```

**Lint:**
```bash
npx eslint .
```

No test commands are currently configured.

## Architecture

### Request Flow
1. User completes React questionnaire at `/`
2. React app POSTs to `/api/submit` with `{ answers: { questionId: choiceIndex } }`
3. Server builds Typeform-compatible payload, stores via `handleRawSubmission()`
4. Server responds with `{ ok: true, token }`, spawns `ai_worker_results.js` as detached process
5. React app polls `/api/results/:token/status` until ready
6. **Worker chain** (each spawns the next as a detached process):
   - `ai_worker_results.js` → retrieves submission, generates structured JSON via OpenAI, stores in `raw_results`
   - `ai_worker_html.js` → reads `raw_results`, generates semantic HTML, stores in `html`
   - `ai_worker_image.js` → reads `html`, generates folk-art illustration with human figure, stores in `image`
7. React Results page fetches `/api/results/:token` and renders at `/results/:token`

### Key Files

**Backend (src/):**
- **src/server.js** - Express server with API routes, legacy Typeform webhook, and SPA fallback
- **src/ai.js** - OpenAI integration with three functions:
  - `generateResultsOpenAI()` - Structured JSON output with strict schema
  - `generateHTMLOpenAI()` - Converts JSON results to semantic HTML
  - `generateImageOpenAI()` - Generates folk-art style illustration with human figure
- **src/utils.js** - Shared utilities:
  - `extractAnswers()` - Parses Typeform payload into Map of question/answer pairs
  - `handleRawSubmission()` - Stores raw webhook payload in database
  - `getDbConnection()` - Database connection with MariaDB → mysql2 → file fallback
  - `uploadToSpaces()` - Uploads files to DigitalOcean Spaces CDN
- **src/ai_worker_results.js** - Step 1: Generates structured JSON results, spawns html worker
- **src/ai_worker_html.js** - Step 2: Generates HTML from results, spawns image worker
- **src/ai_worker_image.js** - Step 3: Generates folk-art illustration, uploads to Spaces CDN
- **src/migrate-images.js** - Migration script for moving images from DB blobs to Spaces

**Frontend (client/):**
- **client/src/App.jsx** - Root component with page routing (Welcome → Questionnaire → Submitted → Results)
- **client/src/hooks/useQuestionnaire.js** - State management with branching logic:
  - Q1 answer (index 0-4) determines which Q2 variant (A-E) shows
  - Q7 answer (index 0-4) determines which Q8 variant (A-E) shows
- **client/src/components/** - Question, ChoiceButton, ProgressBar
- **client/src/pages/** - Welcome, Questionnaire, Submitted, Results

**Data:**
- **data/questions.json** - Question definitions with IDs, titles, and choices
- **data/prompt-results-system.txt** - System prompt for structured results generation
- **data/prompt-results-user.txt** - User prompt template for results (includes `{{QA_PAIRS}}` placeholder)
- **data/prompt-html-system.txt** - System prompt for HTML generation
- **data/prompt-html-user.txt** - User prompt template for HTML (includes `{{RESULTS}}` placeholder)
- **data/prompt-image.txt** - Image generation prompt with style rules (includes `{{SUMMARY}}` placeholder)

### API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/questions` | Returns questions.json |
| POST | `/api/submit` | Submit answers, returns `{ ok, token }` |
| GET | `/api/results/:token` | Get results as JSON `{ token, html, image }` |
| GET | `/api/results/:token/status` | Poll for result readiness `{ ready }` |
| GET | `/results/:token` | React SPA results page |
| GET | `/results/:token/image` | Regenerate result image |

### Database

Uses MariaDB/MySQL with fallback to file-based storage (`data/incoming.jsonl`).

Tables:
- `incoming` - Raw payloads (`result_raw`, `received_at`)
- `results` - Processed results (`token`, `raw_results`, `html`, `image`)

The `image` column stores URLs to DigitalOcean Spaces CDN (not blobs).

### Environment Variables

**Database:** `MARIADB_HOST`, `MARIADB_USER`, `MARIADB_PASSWORD`, `MARIADB_DATABASE`, `MARIADB_PORT` (or `MYSQL_*` equivalents)

**OpenAI:** `OPENAI_API_KEY`

**DigitalOcean Spaces (S3-compatible):** `SPACES_ENDPOINT`, `SPACES_BUCKET`, `SPACES_KEY`, `SPACES_SECRET`

### AI Output Schema

The OpenAI response is strictly validated to include:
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
- Mid-century modern folk-art, flat and geometric
- Central human figure as focal point (simplified/pictogram style)
- Handmade imperfection: wobbly lines, misregistration, ink bleed, visible artifacts
- 6-8 color palette: ochre, rust, terracotta, mustard, dusty blue, teal, cream, plum, sage green, coral, burnt sienna, slate gray, olive, warm peach
- References: woodblock prints, risograph, linocut, hand-cut collage, gouache on rough paper
- No realism, gradients, lighting, or text

### UI Color Scheme

The questionnaire UI uses a warm palette matching the image generation style:
- **Background:** `#2a2520` (warm charcoal)
- **Primary accent:** `#c96b4f` (terracotta/coral) - buttons, focus states, links
- **Secondary accent:** `#c9a857` (ochre/mustard) - progress bar, spinners
- **Text light:** `#f5f0e8` (cream)
- **Text medium:** `#d4cdc3` (warm gray)
- **Text muted:** `#9a9189` (warm gray)
- **Results page:** `#f5f0e8` cream background to match generated image paper texture
