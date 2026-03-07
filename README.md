# Existential Webhook

A Node.js webhook service with React frontend that presents an existential questionnaire and generates personalized philosophical analysis using Anthropic's Claude API (text) and Pollinations.ai (image generation).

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
React Questionnaire → Express API → Anthropic Analysis → HTML Generation → Pollinations Image → Results Page
```

1. User completes the questionnaire at `/`
2. React app POSTs answers to `/api/submit`
3. Server stores the submission, returns a token, and spawns a worker chain
4. User is navigated to `/results/:token` (bookmarkable) and polls for progress
5. **Worker chain** (each spawns the next as a detached process):
    - `ai_worker_results.js` → generates structured JSON analysis via Anthropic
    - `ai_worker_html.js` → generates semantic HTML via Anthropic
    - `ai_worker_image.js` → generates folk-art illustration via Pollinations.ai, uploads to Spaces CDN
6. Results page displays the HTML and illustration once all steps complete

## Installation

```bash
git clone <repo-url>
cd existential-webhook
yarn install
```

## Configuration

Create a `.env` file:

```text
ANTHROPIC_API_KEY=sk-ant-...     # Anthropic API key (text generation)
POLLINATIONS_API_KEY=sk_...      # Pollinations.ai API key (image generation)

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
export $(cat .env | xargs) && nodemon src/server.js   # Terminal 1: Express API on port 3000
yarn dev                                               # Terminal 2: Vite dev server on port 5173
```

Open <http://localhost:5173> for development.

**Production:**

```bash
yarn build    # Build React app to dist/
yarn start    # Start Express server (serves API + built React app)
```

**Lint & Format:**

```bash
yarn lint     # ESLint
yarn format   # Prettier
```

## Project Structure

```text
existential-webhook/
├── src/
│   ├── server.js              # Express server with API routes and SPA fallback
│   ├── ai.js                  # Anthropic + Pollinations.ai integration
│   ├── ai_worker_results.js   # Step 1: Structured JSON results
│   ├── ai_worker_html.js      # Step 2: Semantic HTML
│   ├── ai_worker_image.js     # Step 3: Folk-art illustration
│   └── utils.js               # DB connection, file storage, Spaces upload
├── client/src/
│   ├── App.jsx                # Root component with page routing
│   ├── pages/                 # Welcome, Questionnaire, Results
│   ├── components/            # Question, ChoiceButton, ProgressBar
│   └── hooks/                 # useQuestionnaire (data-driven state)
├── data/
│   ├── questions.json         # Question definitions with branching
│   ├── prompt-*.txt           # AI prompt templates
│   └── incoming.jsonl         # File-based storage fallback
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

- `@anthropic-ai/sdk` - Anthropic Claude API client (text generation)
- Pollinations.ai - Image generation via REST API (no SDK needed)
- `express` - Web server
- `mariadb` - Database driver
- `@aws-sdk/client-s3` - DigitalOcean Spaces uploads
- `react` / `react-dom` - Frontend UI
- `vite` - Frontend build tool

## License

GPL-3.0 - See [LICENSE](LICENSE) for details.
