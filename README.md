# Existential Webhook

A Node.js webhook service that receives Typeform responses and generates personalized existential/philosophical analysis using OpenAI's structured output API.

## Overview

Users complete a philosophical questionnaire about how they experience meaning, handle uncertainty, and navigate paradox. The service processes their responses and generates:

- A playful archetype (mythic/fictional/cultural metaphor)
- Reflective summary and analysis
- Misalignment signals and alignment moves
- Reflective prompts for further exploration
- A curated reading list
- Alternative archetype suggestions

## How It Works

```
Typeform Survey → Webhook → Answer Extraction → OpenAI Analysis → HTML Output
```

1. User completes the Philosophy questionnaire on Typeform
2. Typeform sends webhook POST to `/typeform` endpoint
3. `extractAnswers()` parses the nested JSON into question-answer pairs
4. `generateResultsOpenAI()` sends the profile to OpenAI with strict JSON schema
5. `generateHTMLOpenAI()` converts the results into a styled HTML page
6. HTML is saved to `./html/{token}.html`

## Questionnaire Structure

The survey contains 12 core questions with branching logic:

| Question | Topic                                          |
| -------- | ---------------------------------------------- |
| Q1       | Source of meaning (what shows up first)        |
| Q2       | Branching follow-up based on Q1 answer (Q2A-E) |
| Q3       | Handling unresolved situations                 |
| Q4       | Paradox tolerance (Likert scale)               |
| Q5       | Emotional expression patterns                  |
| Q6       | Alignment preferences                          |
| Q7       | Sources of restlessness                        |
| Q8x      | Branching follow-up based on Q7 answer (Q8A-E) |
| Q9       | Temporal orientation for meaning               |
| Q10      | Commitment triggers                            |
| Q11      | Meaning erosion recovery                       |
| Q12      | Relationship to rules/structure                |
| Q13      | Responsibility triggers                        |

## Installation

```bash
# Clone the repository
git clone <repo-url>
cd existential-webhook

# Install dependencies
yarn install

# Set up environment variables (optional)
export PORT=3000
```

## Configuration

Create a `.env` file or set environment variables:

```
PORT=3000                    # Server port (default: 3000)
OPENAI_API_KEY=sk-...        # Your OpenAI API key
```

Note: Currently the API key is hardcoded in `ai.js` - move to environment variable for production.

## Usage

### Start the server

```bash
node server.js
```

Server listens on `http://localhost:3000/typeform`

### Test with Mock Data

Use the mock responses in `./mock_responses/` for local testing:

```bash
curl -X POST http://localhost:3000/typeform \
  -H "Content-Type: application/json" \
  -d @mock_responses/mock_response_6.json
```

## Project Structure

```
existential-webhook/
├── server.js              # Express server, webhook handler, answer extraction
├── ai.js                  # OpenAI integration, schema definitions, prompts
├── html/                  # Generated HTML output files
├── mock_responses/        # Sample Typeform payloads for testing
│   ├── mock_response.json
│   ├── mock_response_2.json
│   ├── ...
│   └── mock_response_8.json
├── CLAUDE.md              # AI assistant instructions
└── README.md
```

## AI Output Schema

The OpenAI response is validated against a strict schema:

```javascript
{
  archetype_name: string,        // 2-4 word evocative label
  archetype_description: string, // 2-3 sentence metaphorical description
  summary: string,               // Multi-paragraph analysis
  reflection: string,            // Exactly 2 paragraphs
  misalignment_signals: string[],// 3-5 warning signs
  alignment_moves: string[],     // 3-5 experiments to try
  prompts: string[],             // 3-5 reflective questions
  alt_archetypes: string[],      // Exactly 2 alternatives
  evidence: string,              // Narrative paragraph with Q citations
  reading_list: string[]         // 3 books with rationale
}
```

## Design Philosophy

The AI system prompt enforces several constraints:

- Archetypes are **metaphors**, not psychology or identity labels
- Speculation must be clearly labeled ("you may notice...", "it might feel like...")
- No trait labeling unless directly supported by answers
- Prefers restating measured inputs over interpreting personality
- Includes a "draft disclaimer" - keep what's useful, discard the rest

## Mock Response Profiles

| File                 | Q1                     | Q7                               | Profile                           |
| -------------------- | ---------------------- | -------------------------------- | --------------------------------- |
| mock_response.json   | C (image/metaphor)     | C (disconnected)                 | Symbolic, pattern-seeking         |
| mock_response_2.json | B (feeling)            | E (overwhelmed)                  | Emotional, possibility-oriented   |
| mock_response_3.json | A (idea)               | A (acting without understanding) | Conceptual, clarity-seeking       |
| mock_response_4.json | D (urge to act)        | D (stagnant)                     | Action-oriented, momentum-driven  |
| mock_response_5.json | E (concern for others) | B (understand but can't act)     | Relational, paralysis-prone       |
| mock_response_6.json | C (image/metaphor)     | C (disconnected)                 | Minimal format, narrative-focused |
| mock_response_7.json | A (idea)               | A (acting without understanding) | Deliberately contradictory        |
| mock_response_8.json | E (concern for others) | C (disconnected)                 | Consensus Pathfinder archetype    |
| mock_response_9.json | B (feeling)            | D (stagnant)                     | Random mixed profile              |

## Dependencies

- `express` - Web server
- `openai` - OpenAI API client

## License

MIT
