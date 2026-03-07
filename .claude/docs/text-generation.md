# Pollinations.ai Text Generation API

## Endpoints

### POST /v1/chat/completions

OpenAI-compatible endpoint for chat-based text generation.

**Base URL:** `https://gen.pollinations.ai`

**Authentication:**

- Header: `Authorization: Bearer YOUR_API_KEY`
- Query parameter: `?key=YOUR_API_KEY`

**Request Body:**

```json
{
    "model": "openai",
    "messages": [
        {
            "role": "system|user|assistant",
            "content": "text content"
        }
    ],
    "temperature": 0.7,
    "seed": -1,
    "stream": false,
    "response_format": {
        "type": "json_object"
    }
}
```

**Parameters:**

| Parameter         | Type    | Default  | Description                                                  |
| ----------------- | ------- | -------- | ------------------------------------------------------------ |
| `model`           | string  | "openai" | Model identifier                                             |
| `messages`        | array   | —        | Required. Array of message objects with `role` and `content` |
| `temperature`     | float   | —        | 0.0–2.0. Controls randomness; higher = more creative         |
| `seed`            | integer | —        | Reproducible outputs; -1 generates random results            |
| `stream`          | boolean | false    | Server-Sent Events streaming support                         |
| `response_format` | object  | —        | `{type: "json_object"}` enforces JSON-structured responses   |

**Response (non-streaming):**

```json
{
    "id": "chatcmpl-...",
    "object": "chat.completion",
    "created": 1234567890,
    "model": "openai",
    "choices": [
        {
            "index": 0,
            "message": {
                "role": "assistant",
                "content": "response text"
            },
            "finish_reason": "stop"
        }
    ],
    "usage": {
        "prompt_tokens": 10,
        "completion_tokens": 20,
        "total_tokens": 30
    }
}
```

**Example (Python with OpenAI SDK):**

```python
from openai import OpenAI

client = OpenAI(
    base_url="https://gen.pollinations.ai",
    api_key="YOUR_API_KEY"
)

response = client.chat.completions.create(
    model="openai",
    messages=[
        {
            "role": "system",
            "content": "You are a helpful assistant."
        },
        {
            "role": "user",
            "content": "Hello!"
        }
    ],
    temperature=0.7,
    response_format={"type": "json_object"}
)

print(response.choices[0].message.content)
```

**Example (Node.js):**

```javascript
const response = await fetch("https://gen.pollinations.ai/v1/chat/completions", {
    method: "POST",
    headers: {
        Authorization: "Bearer YOUR_API_KEY",
        "Content-Type": "application/json",
    },
    body: JSON.stringify({
        model: "openai",
        messages: [
            { role: "system", content: "You are helpful." },
            { role: "user", content: "Hello!" },
        ],
        temperature: 0.7,
    }),
});

const data = await response.json();
console.log(data.choices[0].message.content);
```

---

### GET /text/{prompt}

Simple text generation returning plain text output.

**URL:** `https://gen.pollinations.ai/text/{prompt}`

**Query Parameters:**

| Parameter     | Type    | Description             |
| ------------- | ------- | ----------------------- |
| `model`       | string  | Model selection         |
| `seed`        | integer | Reproducibility control |
| `system`      | string  | System prompt           |
| `json`        | boolean | JSON output format      |
| `temperature` | float   | 0.0–2.0                 |
| `stream`      | boolean | Streaming support       |

**Example:**

```
https://gen.pollinations.ai/text/Write%20a%20haiku%20about%20mountains?model=openai&temperature=0.8
```

---

## Key Points

- **OpenAI Compatibility:** The `/v1/chat/completions` endpoint follows OpenAI's API spec, so you can use OpenAI SDK with a custom base URL
- **JSON Schema Enforcement:** Use `response_format: {type: "json_object"}` to enforce structured outputs
- **Streaming:** Set `stream: true` for real-time token streaming
- **Reproducibility:** Use the same `seed` value to get identical outputs
- **Temperature Range:** 0.0 (deterministic) to 2.0 (very random); default typically ~0.7
