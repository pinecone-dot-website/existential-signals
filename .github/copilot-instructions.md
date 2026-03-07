# Copilot instructions for existential-webhook

## Project Overview

A Node.js webhook service with React frontend that presents an existential questionnaire and generates personalized philosophical analysis using OpenAI's structured output API. Users answer questions about meaning, paradox tolerance, and emotional expression, then receive an archetype-based analysis with generated folk-art imagery.

## Architecture

### Request Flow

1. User completes React questionnaire at `/`
2. React app POSTs to `/api/submit` with `{ answers: { questionId: choiceIndex } }`
3. Server converts to simple format `{ submitted_at, answers: { questionTitle: answerText } }`, stores with token
4. Server responds with `{ ok: true, token }`, spawns `ai_worker_results.js` as detached process
5. React app polls `/api/results/:token/status` until ready
6. **Worker chain** (each spawns the next as a detached process):
    - `ai_worker_results.js` → generates structured JSON via OpenAI, stores in `raw_results`
    - `ai_worker_html.js` → generates semantic HTML, stores in `html`
    - `ai_worker_image.js` → generates folk-art illustration, uploads to DigitalOcean Spaces
7. React Results page fetches `/api/results/:token` and renders at `/results/:token`

### Key Files

**Backend (src/):**

- **src/server.js** - Express server with API routes and SPA fallback
- **src/ai.js** - OpenAI integration with three functions:
    - `generateResultsOpenAI()` - Structured JSON output with strict schema
    - `generateHTMLOpenAI()` - Converts JSON results to semantic HTML
    - `generateImageOpenAI()` - Generates folk-art style illustration with human figure
- **src/utils.js** - Shared utilities:
    - `handleRawSubmission(payload, token)` - Stores submission with token
    - `getDbConnection()` - Database connection with MariaDB → mysql2 → file fallback
    - `uploadToSpaces()` - Uploads files to DigitalOcean Spaces CDN
- **src/ai_worker_results.js** - Step 1: Generates structured JSON results, spawns html worker
- **src/ai_worker_html.js** - Step 2: Generates HTML from results, spawns image worker
- **src/ai_worker_image.js** - Step 3: Generates folk-art illustration, uploads to CDN

**Frontend (client/):**

- **client/src/App.jsx** - Root component with page routing
- **client/src/hooks/useQuestionnaire.js** - Data-driven state management with automatic branching
- **client/src/components/** - Question, ChoiceButton, ProgressBar
- **client/src/pages/** - Welcome, Questionnaire, Submitted, Results

**Data:**

- **data/questions.json** - Question definitions with IDs, choices, and optional `variants` for branching
- **data/prompt-results-system.txt** - System prompt for structured results
- **data/prompt-results-user.txt** - User prompt (includes `{{QA_PAIRS}}` placeholder)
- **data/prompt-html-system.txt** - System prompt for HTML generation
- **data/prompt-html-user.txt** - User prompt for HTML (includes `{{RESULTS}}` placeholder)
- **data/prompt-image.txt** - Image generation prompt (includes `{{SUMMARY}}` placeholder)

### Questions Structure

Branching is built into data structure:

```json
{
  "id": "Kx9mRt4wLp2Q",
  "title": "Q14. If your inner life were a landscape...",
  "choices": ["A coastline...", "A forest...", ...],
  "variants": [
    { "id": "Q14A", "title": "Q15A. Living at the edges...", "choices": [...] },
    { "id": "Q14B", "title": "Q15B. What stays hidden...", "choices": [...] },
    ...
  ]
}
```

When a question has `variants`, the user sees `variants[answerIndex]` as a follow-up before continuing. Questions without `variants` proceed linearly.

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

The submission format stored in `result_raw`:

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

The `image` column stores URLs to DigitalOcean Spaces CDN.

### Environment Variables

**Database:** `MARIADB_HOST`, `MARIADB_USER`, `MARIADB_PASSWORD`, `MARIADB_DATABASE`, `MARIADB_PORT`

**OpenAI:** `OPENAI_API_KEY`

**DigitalOcean Spaces (S3-compatible):** `SPACES_ENDPOINT`, `SPACES_BUCKET`, `SPACES_KEY`, `SPACES_SECRET`

## Code Style

- ES Modules (`import`/`export`)
- Async/await for all async operations
- Express for HTTP handling, Vite + React for frontend
- No TypeScript, plain JavaScript
- Environment variables loaded from `.env` (not committed)

## AI Integration Guidelines

### Results Generation

When modifying prompts in `ai.js` or `data/prompt-results-*.txt`:

- Archetypes must be **metaphors**, not psychological labels
- Archetype names should feel like tarot/folklore figures, not "[Place] [Occupation]" compounds
- Speculation must use hedging language ("you may...", "it might...")
- Never infer trauma, diagnosis, or attachment style
- Avoid absolute language ("always", "never", "definitely")
- Reflection must be exactly 2 paragraphs with a "draft disclaimer"
- The tone should be friendly and exploratory, not prescriptive or clinical

### HTML Generation

- Convert structured results into semantic HTML with proper heading hierarchy
- Make the output readable and visually scannable

### Image Generation

- Mid-century modern folk-art aesthetic: flat, geometric, handmade imperfection
- Central human figure as focal point (simplified/pictogram style)
- 6-8 color palette: ochre, rust, terracotta, mustard, dusty blue, teal, cream, plum, sage green, coral, burnt sienna, slate gray, olive, warm peach
- References: woodblock prints, risograph, linocut, hand-cut collage, gouache on rough paper
- No realism, gradients, lighting, or text

## AI Output Schema

The OpenAI response must include:

- `archetype_name` and `archetype_description` (metaphorical, 2-3 sentences)
- `summary`, `reflection` (exactly 2 paragraphs, 6-8 sentences, includes disclaimer)
- `alignment_signals` (3-5 signs of existing alignment)
- `misalignment_signals` (3-5 potential warning signs, starting with "You might...")
- `alignment_moves` (3-5 experimental ideas)
- `prompts` (3-5 reflective questions)
- `alt_archetypes` (exactly 2 alternatives)
- `evidence` (narrative paragraph grounded in answers, no Q-labels)
- `reading_list` (3 books with reasons tied to specific answers)

## Testing

Use minimal mock format:

```json
{
    "event_type": "form_response",
    "form_response": {
        "token": "unique_token",
        "submitted_at": "2026-01-07T00:00:00Z",
        "definition": {
            "fields": [{ "id": "fieldId", "title": "Q1. Question text..." }]
        },
        "answers": [
            { "type": "choice", "field": { "id": "fieldId" }, "choice": { "label": "Answer text" } }
        ]
    }
}
```

## Development Commands

```bash
export $(cat .env | xargs) && nodemon src/server.js   # Terminal 1: Express API on port 3000
yarn dev                                               # Terminal 2: Vite dev server on port 5173
```

Open http://localhost:5173 for development.

**Production:** `yarn build` then `yarn start`

## Do Not

- Add psychological trait labels not directly supported by answers
- Use clinical or diagnostic language
- Make the archetype feel like an identity assignment
- Require question-number citations in any content
- Recommend books without confirming they exist
- Infer attachment styles, trauma, or diagnoses
- Create archetype names as compound "[Place] [Occupation]" patterns
