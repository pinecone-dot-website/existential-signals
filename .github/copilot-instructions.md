# Copilot instructions for existential-webhook

## Project Overview

This is a Node.js webhook service that receives Typeform responses and generates personalized existential/philosophical analysis using OpenAI's structured output API. Users answer questions about meaning, paradox tolerance, and emotional expression, then receive an archetype-based analysis.

## Architecture

### Request Flow
1. Typeform webhook POSTs to `/typeform` endpoint
2. `extractAnswers()` parses Typeform's nested JSON structure into question-answer pairs
3. Answers are passed to `generateResultsOpenAI()` which calls OpenAI with strict JSON schema
4. `generateHTMLOpenAI()` converts the structured results into HTML
5. HTML is saved to `./html/{token}.html`

### Key Files
- **server.js** - Express server with webhook handler and Typeform answer extraction
- **ai.js** - OpenAI integration using Responses API with structured outputs

## Questionnaire Structure

The form has branching logic:
- Q1 → Q2 → Q2[A-E] based on Q2 answer → Q3...Q6
- Q7 → Q7[A-E] based on Q7 answer → Q8...Q12

Questions are identified by their title prefix (Q1., Q2A., Q7C., etc.).

## Code Style

- ES Modules (`import`/`export`)
- Async/await for all async operations
- Express for HTTP handling
- No TypeScript, plain JavaScript

## AI Integration Guidelines

When modifying the AI prompts in `ai.js`:

- Archetypes must be **metaphors**, not psychological labels
- Speculation must use hedging language ("you may...", "it might...")
- Never infer trauma, diagnosis, or attachment style
- Avoid absolute language ("always", "never", "definitely")
- Reflection must be exactly 2 paragraphs with a "draft disclaimer"
- The analysis should feel supportive and exploratory, not prescriptive
- The tone should be friendly and engaging, avoiding clinical or pathologizing language

## Schema Requirements

The `resultSchema` in `ai.js` enforces:
- `archetype_name`: 2-4 words, evocative, non-clinical
- `archetype_description`: 2-3 sentences, metaphorical
- `reflection`: exactly 2 paragraphs, 6-8 sentences total
- `alt_archetypes`: exactly 2 alternatives
- `misalignment_signals`: 3-5 items starting with "You might..."
- `alignment_moves`: 3-5 experiments
- `reading_list`: 3 books with rationale tied to specific answers

## Testing

Mock responses are in `./mock_responses/`. Use the minimal format (like `mock_response_6.json`) for new test cases:

```json
{
  "event_type": "form_response",
  "form_response": {
    "token": "unique_token",
    "submitted_at": "2026-01-07T00:00:00Z",
    "definition": {
      "fields": [
        { "id": "fieldId", "title": "Q1. Question text..." }
      ]
    },
    "answers": [
      { "type": "choice", "field": { "id": "fieldId" }, "choice": { "label": "Answer text" } }
    ]
  }
}
```

Test with:
```bash
curl -X POST http://localhost:3000/typeform \
  -H "Content-Type: application/json" \
  -d @mock_responses/mock_response_6.json
```

## Environment

- Node.js with ES Modules
- Port defaults to 3000
- OpenAI API key currently hardcoded in `ai.js` (should be moved to env var)

## Do Not

- Add psychological trait labels not directly supported by answers
- Use clinical or diagnostic language
- Make the archetype feel like an identity assignment
- Require question-number citations in any content.
- Recommend books without confirming they exist
