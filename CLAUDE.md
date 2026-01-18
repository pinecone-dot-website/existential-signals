# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Node.js webhook service with React frontend that presents an existential questionnaire and generates personalized philosophical analysis using OpenAI's structured output API. Users answer questions about meaning, paradox tolerance, and emotional expression, then receive an archetype-based analysis with generated imagery.

## Commands

**Development (two terminals):**
```bash
node src/server.js   # Terminal 1: Express API on port 3000
yarn dev             # Terminal 2: Vite dev server on port 5173
```
Open http://localhost:5173 for development.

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
4. Server responds with `{ ok: true, token }`, spawns `ai_worker.js` as detached process
5. React app polls `/api/results/:token/status` until ready
6. Worker retrieves submission from DB, calls `generateResultsOpenAI()` for structured analysis
7. Worker calls `generateHTMLOpenAI()` to render results as HTML
8. Worker calls `generateImageOpenAI()` to create mid-century folk-art illustration
9. Worker stores HTML and image in `results` table
10. React Results page fetches `/api/results/:token` and renders at `/results/:token`

### Key Files

**Backend (src/):**
- **src/server.js** - Express server with API routes, legacy Typeform webhook, and SPA fallback
- **src/ai.js** - OpenAI integration with three functions:
  - `generateResultsOpenAI()` - Structured JSON output with strict schema
  - `generateHTMLOpenAI()` - Converts JSON results to semantic HTML
  - `generateImageOpenAI()` - Generates folk-art style illustration
- **src/utils.js** - Shared utilities:
  - `extractAnswers()` - Parses Typeform payload into Map of question/answer pairs
  - `handleRawSubmission()` - Stores raw webhook payload in database
  - `getDbConnection()` - Database connection with MariaDB → mysql2 → file fallback
- **src/ai_worker.js** - Background worker spawned per submission to handle async AI processing

**Frontend (client/):**
- **client/src/App.jsx** - Root component with page routing (Welcome → Questionnaire → Submitted → Results)
- **client/src/hooks/useQuestionnaire.js** - State management with branching logic:
  - Q1 answer (index 0-4) determines which Q2 variant (A-E) shows
  - Q7 answer (index 0-4) determines which Q8 variant (A-E) shows
- **client/src/components/** - Question, ChoiceButton, ProgressBar
- **client/src/pages/** - Welcome, Questionnaire, Submitted, Results

**Data:**
- **data/questions.json** - Question definitions with IDs, titles, and choices

### API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/questions` | Returns questions.json |
| POST | `/api/submit` | Submit answers, returns `{ ok, token }` |
| GET | `/api/results/:token` | Get results as JSON `{ token, html, image }` |
| GET | `/api/results/:token/status` | Poll for result readiness `{ ready }` |
| GET | `/results/:token` | React SPA results page |
| GET | `/results/:token/image` | Regenerate result image |
| POST | `/typeform` | Legacy Typeform webhook |

### Database

Uses MariaDB/MySQL with fallback to file-based storage (`data/incoming.jsonl`).

Tables:
- `incoming` - Raw payloads (`result_raw`, `received_at`)
- `results` - Processed results (`token`, `html`, `image`)

Environment variables: `MARIADB_HOST`, `MARIADB_USER`, `MARIADB_PASSWORD`, `MARIADB_DATABASE`, `MARIADB_PORT` (or `MYSQL_*` equivalents)

### AI Output Schema

The OpenAI response is strictly validated to include:
- `archetype_name` and `archetype_description` (metaphorical, not clinical)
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
