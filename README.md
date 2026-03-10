# Existential Signals

> Live at **[signals.pinecone.website](https://signals.pinecone.website)**

A Node.js service with React frontend that presents an existential questionnaire and generates personalized philosophical analysis using Pollinations.ai for all AI generation (Claude Sonnet 4.6 for text, z-image-turbo for images).

## Overview

Users complete a philosophical questionnaire about how they experience meaning, handle uncertainty, and navigate paradox. The service processes their responses and generates:

- A playful archetype (mythic/fictional/cultural metaphor)
- Reflective summary and analysis
- Alignment and misalignment signals
- Reflective prompts for further exploration
- A curated reading list
- Alternative archetype suggestions
- A folk-art style illustration

## How It Works

```text
React Questionnaire → Express API → Pollinations (Claude) Analysis → Pollinations (Claude) HTML → Pollinations Image → Results Page
```

1. User completes the questionnaire at `/`
2. React app POSTs answers to `/api/submit`
3. Server stores the submission, returns a token, and spawns a worker chain
4. User is navigated to `/results/:token` (bookmarkable) and polls for progress
5. **Worker chain** (each spawns the next as a detached process via `npx tsx`):
    - `ai_worker_results.ts` → generates structured JSON analysis via Pollinations (Claude Sonnet 4.6)
    - `ai_worker_html.ts` → generates semantic HTML via Pollinations (Claude Sonnet 4.6)
    - `ai_worker_image.ts` → generates folk-art illustration via Pollinations.ai, uploads to Spaces CDN
6. Results page displays the HTML and illustration once all steps complete

## Installation

```bash
git clone <repo-url>
cd existential-signals
yarn install
```

## Configuration

Create a `.env` file:

```text
POLLINATIONS_API_KEY=sk_...      # Pollinations.ai API key (text + image generation)

MARIADB_HOST=localhost            # Database connection
MARIADB_USER=root
MARIADB_PASSWORD=
MARIADB_DATABASE=existential
MARIADB_PORT=3306

SPACES_ENDPOINT=                  # DigitalOcean Spaces (S3-compatible)
SPACES_BUCKET=
SPACES_KEY=
SPACES_SECRET=
```

## Usage

**Development (two terminals):**

```bash
export $(cat .env | xargs) && yarn start:dev         # Terminal 1: TypeScript Express API on port 3000
yarn dev                                               # Terminal 2: Vite dev server on port 5173
```

Open <http://localhost:5173> for development. Backend TypeScript compiles and runs directly via `tsx`.

**Production:**

```bash
yarn build:server    # Compile TypeScript backend to dist-server/
yarn build           # Build React app to dist/
yarn start           # Start Express server from compiled JavaScript (dist-server/)
```

**Lint & Format:**

```bash
yarn lint     # ESLint
yarn format   # Prettier
```

## Project Structure

```text
existential-signals/
├── src/                         # TypeScript backend
│   ├── server.ts              # Express server with API routes and SPA fallback
│   ├── ai.ts                  # Pollinations.ai integration (text + images)
│   ├── ai_worker_results.ts   # Step 1: Structured JSON results
│   ├── ai_worker_html.ts      # Step 2: Semantic HTML
│   ├── ai_worker_image.ts     # Step 3: Folk-art illustration
│   ├── utils.ts               # DB connection, file storage, Spaces upload
│   ├── types.ts               # Shared TypeScript interfaces
│   └── *.js                   # Utility scripts (not compiled)
├── dist-server/                 # Compiled TypeScript output (production)
├── client/src/                  # React frontend
│   ├── App.jsx                # Root component with page routing
│   ├── pages/                 # Welcome, Questionnaire, Results
│   ├── components/            # Question, ChoiceButton, ProgressBar
│   └── hooks/                 # useQuestionnaire (data-driven state)
├── data/
│   ├── questions.json         # Question definitions with branching
│   ├── prompt-*.txt           # AI prompt templates
│   └── incoming.jsonl         # File-based storage fallback
├── tsconfig.server.json         # TypeScript backend configuration
├── CLAUDE.md
└── README.md
```

## API Endpoints

| Method | Path                         | Description                                  |
| ------ | ---------------------------- | -------------------------------------------- |
| GET    | `/api/questions`             | Returns questions.json                       |
| POST   | `/api/submit`                | Submit answers, returns `{ ok, token }`      |
| GET    | `/api/results/:token`        | Get results as JSON `{ token, html, image }` |
| GET    | `/api/results/:token/status` | Poll for result readiness `{ ready }`        |
| GET    | `/results/:token`            | React SPA results page (bookmarkable)        |
| GET    | `/results/:token/image`      | Regenerate result image                      |

## Dependencies

**Backend (TypeScript):**

- `typescript` - TypeScript compiler
- `tsx` - Run TypeScript directly (dev & worker spawning)
- `@types/express` - Express type definitions

**Runtime:**

- `express` - Web server
- `mariadb` - Database driver
- `@aws-sdk/client-s3` - DigitalOcean Spaces uploads
- Pollinations.ai - All AI generation via REST API (text + images, no SDK needed)

**Frontend:**

- `react` / `react-dom` - Frontend UI
- `vite` - Frontend build tool

## License

GPL-3.0 - See [LICENSE](LICENSE) for details.
