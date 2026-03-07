# Pollinations.ai Available Models

## Text Generation Models

Accessed via `/v1/chat/completions` (OpenAI-compatible) and `/text/{prompt}` endpoints.

### OpenAI Models

| Model          | Description              | Features                                             |
| -------------- | ------------------------ | ---------------------------------------------------- |
| `openai`       | OpenAI GPT-5 Mini        | Fast & Balanced, tools, streaming                    |
| `openai-fast`  | OpenAI GPT-5 Nano        | Ultra Fast & Affordable, tools                       |
| `openai-large` | OpenAI GPT-5.2           | Most Powerful & Intelligent, tools, reasoning (paid) |
| `openai-audio` | OpenAI GPT-4o Mini Audio | Voice Input & Output, tools                          |

### Anthropic Models

| Model          | Description       | Features                                  |
| -------------- | ----------------- | ----------------------------------------- |
| `claude-fast`  | Claude Haiku 4.5  | Fast & Intelligent, tools, streaming      |
| `claude`       | Claude Sonnet 4.6 | Most Capable & Balanced, tools (paid)     |
| `claude-large` | Claude Opus 4.6   | Most Intelligent, tools, reasoning (paid) |

### Other Providers

| Model                                   | Provider      | Notes                          |
| --------------------------------------- | ------------- | ------------------------------ |
| `gemini`, `gemini-fast`, `gemini-large` | Google Gemini | Vision, reasoning variants     |
| `deepseek`                              | DeepSeek      | Fast inference                 |
| `grok`                                  | xAI Grok      | Real-time knowledge            |
| `mistral`                               | Mistral       | Open-source alternative        |
| `qwen-coder`                            | Alibaba Qwen  | Code generation specialization |
| `qwen-safety`                           | Alibaba Qwen  | Content safety/moderation      |

### Supported Features by Model

- **Streaming:** Server-Sent Events real-time token delivery
- **Function Calling:** Tool use and schema enforcement
- **Vision:** Image input and analysis
- **Structured Output:** JSON schema enforcement
- **Reasoning:** Extended thinking (select models)

### Text Model Parameters

- `temperature`: 0.0–2.0 (0=deterministic, 2=very random)
- `seed`: Integer for reproducibility; -1 for random
- `system`: System prompt
- `max_tokens`: Maximum response length
- `json`: Boolean for JSON output format
- `stream`: Boolean for streaming responses

---

## Image Generation Models

Accessed via `/image/{prompt}` endpoint. Returns JPEG or PNG.

### Standard Quality Models

| Model            | Best For                        | Speed     | Quality   |
| ---------------- | ------------------------------- | --------- | --------- |
| `zimage`         | Folk-art, stylized illustration | Medium    | Good      |
| `z-image-turbo`  | Fast folk-art generation        | Fast      | Good      |
| `nanobanana`     | Quick, general purpose          | Very Fast | Fair      |
| `nanobanana-2`   | Improved quality                | Medium    | Good      |
| `nanobanana-pro` | High-quality stylized           | Slower    | Very Good |
| `seedream`       | Dreamlike, creative styles      | Medium    | Good      |
| `seedream-pro`   | Professional illustration       | Slower    | Excellent |
| `gptimage`       | OpenAI-powered generation       | Medium    | Good      |
| `gptimage-large` | High-detail OpenAI              | Slower    | Excellent |
| `klein`          | Flux variant (fast)             | Fast      | Good      |
| `klein-large`    | Flux variant (detailed)         | Slower    | Very Good |
| `kontext`        | Image editing/manipulation      | Medium    | Good      |

### Advanced Models

| Model          | Best For                      | Speed  | Quality      |
| -------------- | ----------------------------- | ------ | ------------ |
| `flux`         | General purpose, high quality | Medium | Excellent    |
| `flux-2-dev`   | Latest Flux development       | Slower | State-of-art |
| `imagen-4`     | Google's latest               | Medium | Excellent    |
| `grok-imagine` | xAI Grok vision               | Medium | Very Good    |

### Image Generation Parameters

| Parameter         | Type    | Default  | Description                               |
| ----------------- | ------- | -------- | ----------------------------------------- |
| `model`           | string  | "zimage" | Model selection                           |
| `width`           | integer | 1024     | Image width in pixels                     |
| `height`          | integer | 1024     | Image height in pixels                    |
| `seed`            | integer | —        | Reproducibility control; -1 for random    |
| `negative_prompt` | string  | —        | Terms to exclude from generation          |
| `enhance`         | boolean | false    | AI prompt optimization                    |
| `quality`         | string  | —        | low, medium, high, or hd (gptimage only)  |
| `transparent`     | boolean | false    | Background removal support                |
| `image`           | string  | —        | Reference image URL(s) for style transfer |
| `safe`            | boolean | true     | Safety filtering toggle                   |

---

## Video Generation Models

Returns MP4 files via `/image/{prompt}` with video-capable models.

| Model          | Duration Range  | Aspect Ratios | Audio    | Features                            |
| -------------- | --------------- | ------------- | -------- | ----------------------------------- |
| `veo`          | 4-8 seconds     | 16:9, 9:16    | No       | Google's video; frame interpolation |
| `seedance`     | 2-10 seconds    | Variable      | No       | BytePlus fast video                 |
| `seedance-pro` | 2-10 seconds    | Variable      | No       | BytePlus professional               |
| `wan`          | 2-15 seconds    | 16:9, 9:16    | Yes      | Alibaba Wan 2.6 with soundtrack     |
| `ltx-2`        | ~10 seconds max | 16:9, 9:16    | Yes      | Fast text-to-video with audio       |
| `grok-video`   | Variable        | Variable      | Optional | xAI Grok video generation           |

### Video Parameters

| Parameter     | Type    | Description                                 |
| ------------- | ------- | ------------------------------------------- |
| `duration`    | integer | Seconds (model-dependent limits)            |
| `aspectRatio` | string  | "16:9" or "9:16"                            |
| `audio`       | boolean | Enable soundtrack generation (if supported) |
| `seed`        | integer | Reproducibility control                     |

---

## Audio Models

### Text-to-Speech (TTS)

Endpoint: `/v1/audio/speech` (OpenAI-compatible)

**Available Voices:** alloy, echo, fable, onyx, nova, shimmer, ash, ballad, coral, sage, verse, rachel, domi, bella, elli, charlotte, dorothy, sarah, emily, lily, matilda, adam, antoni, arnold, josh, sam, daniel, charlie, james, fin, callum, liam, george, brian, bill

**Output Formats:** mp3, opus, aac, flac, wav, pcm

### Music Generation

- **elevenmusic:** 3-300 second generation
    - `instrumental`: Boolean for instrumental-only mode

### Transcription

| Model              | Provider       | Features                             |
| ------------------ | -------------- | ------------------------------------ |
| `whisper-large-v3` | OpenAI Whisper | High accuracy; 90+ languages         |
| `whisper-1`        | OpenAI Whisper | Standard version via OVHcloud        |
| `scribe`           | ElevenLabs     | Word-level timestamps; 90+ languages |

---

## Model Discovery Endpoints

- **`/v1/models`** — OpenAI-compatible format listing all available models
- **`/text/models`** — Detailed text models with pricing and context windows
- **`/image/models`** — Image and video models with capabilities
- **`/audio/models`** — Audio model specifications

All endpoints accessible without authentication; results filtered by API key permissions when authenticated.

---

## Selection Guide for Existential Webhook

### Image Generation

**Recommended Order:**

1. **`z-image-turbo`** (preferred) — Best balance of speed and folk-art style quality
2. **`zimage`** (fallback) — Slightly slower, may have better server availability
3. **`flux`** (final fallback) — Highly available, excellent quality but different aesthetic

### Text Generation

- **`claude`** (Sonnet 4.6) — Structured results with tool use (primary)
- **`claude-fast`** (Haiku 4.5) — Faster alternative for non-tool tasks
- **`openai`** — Alternative for prompt optimization and HTML generation

### Availability Notes

- Text models are generally reliable
- Image models can have temporary outages (e.g., zimage servers)
- Implement fallbacks for production use
- Monitor error messages for "No active [model] servers available"
