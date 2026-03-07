# Pollinations.ai Image Generation API

## Endpoints

### GET /image/{prompt}

Generates images or videos, returning binary data (image/jpeg or video/mp4).

**Base URL:** `https://gen.pollinations.ai`

**Authentication:**

- Header: `Authorization: Bearer YOUR_API_KEY`
- Query parameter: `?key=YOUR_API_KEY`

**URL Format:**

```
https://gen.pollinations.ai/image/{prompt}?model={model}&width={width}&height={height}&...
```

**Query Parameters:**

| Parameter         | Type    | Default  | Description                                                         |
| ----------------- | ------- | -------- | ------------------------------------------------------------------- |
| `model`           | string  | "zimage" | Model selection: `flux`, `zimage`, `flux-pro`, `zimage-turbo`, etc. |
| `width`           | integer | 1024     | Image width in pixels                                               |
| `height`          | integer | 1024     | Image height in pixels                                              |
| `seed`            | integer | —        | Reproducibility control; -1 for random                              |
| `enhance`         | boolean | false    | AI prompt optimization/enhancement                                  |
| `negative_prompt` | string  | —        | Terms to exclude from generation (supported by flux, zimage models) |
| `safe`            | boolean | true     | Safety filtering toggle                                             |
| `quality`         | string  | —        | `low`, `medium`, `high`, or `hd`                                    |
| `image`           | string  | —        | Reference image URL(s); pipe or comma-separated for multiple        |
| `transparent`     | boolean | false    | Transparency support in output                                      |
| `duration`        | integer | —        | Video length in seconds (1-10)                                      |
| `aspectRatio`     | string  | —        | Video format: `16:9` or `9:16`                                      |
| `audio`           | boolean | false    | Include audio in video generation                                   |

**Response:**

- **Content-Type:** `image/jpeg` (images) or `video/mp4` (videos)
- Returns binary image/video data directly

**Examples:**

_Basic image generation:_

```
https://gen.pollinations.ai/image/a%20cat%20in%20space?model=flux
```

_With URL parameters:_

```
https://gen.pollinations.ai/image/a%20serene%20landscape?model=flux&width=1920&height=1080&quality=hd&seed=42
```

_With negative prompt:_

```
https://gen.pollinations.ai/image/portrait%20of%20a%20person?model=flux&negative_prompt=blurry,low%20quality&enhance=true
```

_Video generation:_

```
https://gen.pollinations.ai/image/a%20dancing%20figure?model=zimage&duration=5&aspectRatio=16:9&audio=true
```

**Node.js Example (Download Image):**

```javascript
const https = require("https");
const fs = require("fs");

const prompt = "a folk art illustration of a mountain landscape";
const url = new URL("https://gen.pollinations.ai/image/" + encodeURIComponent(prompt));
url.searchParams.append("model", "zimage-turbo");
url.searchParams.append("width", "1024");
url.searchParams.append("height", "1024");
url.searchParams.append("quality", "high");
url.searchParams.append("key", "YOUR_API_KEY");

https
    .get(url, (response) => {
        const fileStream = fs.createWriteStream("output.jpg");
        response.pipe(fileStream);
        fileStream.on("finish", () => {
            fileStream.close();
            console.log("Image saved");
        });
    })
    .on("error", (err) => {
        console.error(err);
    });
```

**Node.js Example (Using OpenAI SDK):**

```javascript
const OpenAI = require("openai").default;

const client = new OpenAI({
    baseURL: "https://gen.pollinations.ai",
    apiKey: "YOUR_API_KEY",
});

// Text-to-image can be called as chat completion with vision/image context
// Or use direct image endpoint
const imageUrl = `https://gen.pollinations.ai/image/a%20folk%20art%20illustration?model=zimage-turbo&key=YOUR_API_KEY`;
```

---

## Available Models

| Model          | Best For                   | Speed  | Quality   |
| -------------- | -------------------------- | ------ | --------- |
| `flux`         | Detailed, realistic images | Slower | High      |
| `flux-pro`     | Professional quality       | Slower | Very High |
| `zimage`       | General purpose            | Medium | Good      |
| `zimage-turbo` | Fast generation            | Fast   | Good      |

---

## Key Points

- **Direct URL Generation:** The simplest approach—just URL-encode the prompt and add parameters
- **Reproducibility:** Use the same `seed` value to regenerate identical images
- **Prompt Enhancement:** `enhance=true` uses AI to optimize your prompt before generation
- **Negative Prompts:** Specify what you don't want (works best with `flux` and `zimage` models)
- **Quality Options:** `low`, `medium`, `high`, `hd` trade speed for fidelity
- **Video Generation:** Set `duration` (1-10 seconds) and optionally `aspectRatio` for video output
- **Reference Images:** Use `image` parameter with URL(s) for style transfer or guided generation
- **Safety Filtering:** Default is `safe=true`; set to `false` to disable safety checks

---

## Integration with Existential Webhook

In `src/ai.js`, image generation is called like:

```javascript
const imageUrl = `https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}?model=z-image-turbo&key=${process.env.POLLINATIONS_API_KEY}`;
```

Parameters are URL-encoded in the query string for simplicity.
