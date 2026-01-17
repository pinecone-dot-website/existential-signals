# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Node.js webhook service that receives Typeform responses and generates personalized existential/philosophical analysis using OpenAI's structured output API. Users answer questions about meaning, paradox tolerance, and emotional expression, then receive an archetype-based analysis with generated imagery.

## Commands

**Run the server:**
```bash
node src/server.js
```
Server listens on port 3000 (or `PORT` env var).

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
1. Typeform webhook POSTs to `/typeform` endpoint
2. `handleRawSubmission()` stores raw payload in database
3. `extractAnswers()` parses Typeform's nested JSON structure into question-answer pairs
4. Server responds 200 immediately, then spawns `ai_worker.js` as detached child process
5. Worker retrieves submission from DB, calls `generateResultsOpenAI()` for structured analysis
6. Worker calls `generateHTMLOpenAI()` to render results as HTML
7. Worker calls `generateImageOpenAI()` to create mid-century folk-art illustration
8. Worker stores HTML and image in `results` table
9. User retrieves results via `GET /:token` endpoint

### Key Files

- **src/server.js** - Express server with webhook handler, static file serving, and token-based results endpoint
- **src/ai.js** - OpenAI integration with three functions:
  - `generateResultsOpenAI()` - Structured JSON output with strict schema
  - `generateHTMLOpenAI()` - Converts JSON results to semantic HTML
  - `generateImageOpenAI()` - Generates folk-art style illustration
- **src/utils.js** - Shared utilities:
  - `extractAnswers()` - Parses Typeform payload into Map of question/answer pairs
  - `handleRawSubmission()` - Stores raw webhook payload in database
  - `getDbConnection()` - Database connection with MariaDB → mysql2 → file fallback
- **src/ai_worker.js** - Background worker spawned per submission to handle async AI processing

### Database

Uses MariaDB/MySQL with fallback to file-based storage (`data/incoming.jsonl`).

Tables:
- `incoming` - Raw Typeform payloads (`result_raw`, `received_at`)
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
