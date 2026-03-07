import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", "data");

// Load prompts from files
const promptResultsSystem = fs.readFileSync(
    path.join(dataDir, "prompt-results-system.txt"),
    "utf8",
);
const promptResultsUser = fs.readFileSync(path.join(dataDir, "prompt-results-user.txt"), "utf8");
const promptHTMLSystem = fs.readFileSync(path.join(dataDir, "prompt-html-system.txt"), "utf8");
const promptHTMLUser = fs.readFileSync(path.join(dataDir, "prompt-html-user.txt"), "utf8");
const promptImage = fs.readFileSync(path.join(dataDir, "prompt-image.txt"), "utf8");

// Pollinations.ai for all AI generation
const POLLINATIONS_BASE = "https://gen.pollinations.ai";
const POLLINATIONS_KEY = process.env.POLLINATIONS_API_KEY;
const TEXT_MODEL = "claude";

/**
 * Build request headers for Pollinations API calls.
 * Includes Content-Type and Bearer token authorization if API key is set.
 * @returns {Object} Headers object for fetch requests
 */
function pollinationsHeaders() {
    const headers = { "Content-Type": "application/json" };
    if (POLLINATIONS_KEY) {
        headers["Authorization"] = `Bearer ${POLLINATIONS_KEY}`;
    }
    return headers;
}

// Schema for structured output via tool use
const resultProperties = {
    alignment_moves: { type: "array", items: { type: "string" } },
    alignment_signals: { type: "array", items: { type: "string" } },
    alt_archetypes: { type: "array", items: { type: "string" } },
    archetype_description: { type: "string" },
    archetype_name: { type: "string" },
    evidence: { type: "string" },
    misalignment_signals: { type: "array", items: { type: "string" } },
    prompts: { type: "array", items: { type: "string" } },
    reading_list: { type: "array", items: { type: "string" } },
    reflection: { type: "string" },
    summary: { type: "string" },
};

const resultRequiredKeys = [
    "archetype_name",
    "archetype_description",
    "summary",
    "reflection",
    "alignment_signals",
    "misalignment_signals",
    "alignment_moves",
    "prompts",
    "alt_archetypes",
    "evidence",
    "reading_list",
];

/**
 * Generate structured existential analysis results from questionnaire answers.
 * Uses Claude model with tool use to enforce JSON schema compliance.
 * @param {Map<string, string>} profile - Map of question titles to selected answers
 * @returns {Promise<Object>} Structured results including archetype, summary, signals, and recommendations
 * @throws {Error} If API call fails or structured output is not returned
 */
async function generateResults(profile) {
    const qaArray = [...profile].map(([q, a]) => ({ q, a }));
    const user = promptResultsUser.replace("{{QA_PAIRS}}", JSON.stringify(qaArray, null, 2));

    const resp = await fetch(`${POLLINATIONS_BASE}/v1/chat/completions`, {
        method: "POST",
        headers: pollinationsHeaders(),
        body: JSON.stringify({
            model: TEXT_MODEL,
            max_tokens: 4096,
            messages: [
                { role: "system", content: promptResultsSystem },
                { role: "user", content: user },
            ],
            tools: [
                {
                    type: "function",
                    function: {
                        name: "existential_results",
                        description: "Return the structured existential analysis results",
                        parameters: {
                            type: "object",
                            properties: resultProperties,
                            required: resultRequiredKeys,
                        },
                    },
                },
            ],
            tool_choice: { type: "function", function: { name: "existential_results" } },
        }),
    });

    if (!resp.ok) {
        const body = await resp.text();
        throw new Error(`Pollinations text generation failed: ${resp.status} ${body}`);
    }

    const data = await resp.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
        throw new Error("No structured output returned from Pollinations");
    }
    return JSON.parse(toolCall.function.arguments);
}

/**
 * Convert structured results to semantic HTML snippet.
 * Generates a complete, styled-free HTML fragment ready for display.
 * @param {Object} results - Structured results object from generateResults()
 * @returns {Promise<string>} Valid HTML5 fragment with semantic elements
 * @throws {Error} If API call fails
 */
async function generateHTML(results) {
    const user = promptHTMLUser.replace("{{RESULTS}}", JSON.stringify(results, null, 2));

    const resp = await fetch(`${POLLINATIONS_BASE}/v1/chat/completions`, {
        method: "POST",
        headers: pollinationsHeaders(),
        body: JSON.stringify({
            model: TEXT_MODEL,
            max_tokens: 8192,
            messages: [
                { role: "system", content: promptHTMLSystem },
                { role: "user", content: user },
            ],
        }),
    });

    if (!resp.ok) {
        const body = await resp.text();
        throw new Error(`Pollinations text generation failed: ${resp.status} ${body}`);
    }

    const data = await resp.json();
    return data.choices[0].message.content;
}

/**
 * Optimize image generation prompt for URL length constraints.
 * Uses qwen-safety model to intelligently compress the prompt while preserving
 * artistic direction and style cues.
 * @param {string} prompt - Full image generation prompt
 * @returns {Promise<string>} Compacted prompt (under 3000 characters) optimized for image API
 * @throws {Error} If API call fails
 */
async function compactImagePrompt(prompt) {
    const resp = await fetch(`${POLLINATIONS_BASE}/v1/chat/completions`, {
        method: "POST",
        headers: pollinationsHeaders(),
        body: JSON.stringify({
            model: "qwen-safety",
            max_tokens: 3000,
            messages: [
                {
                    role: "system",
                    content:
                        "You are a prompt optimizer. Compress the given image generation prompt into a concise, vivid description (under 3000 characters) that preserves all essential artistic direction and style cues. Return only the optimized prompt, nothing else.",
                },
                { role: "user", content: prompt },
            ],
        }),
    });

    if (!resp.ok) {
        throw new Error(`Prompt compaction failed: ${resp.status}`);
    }

    const data = await resp.json();
    return data.choices[0].message.content.trim();
}

/**
 * Generate a folk-art illustration based on existential profile summary.
 * Creates a mid-century style image with stylized figures, botanicals, and celestial motifs.
 * @param {string} summary - Summary text from analysis results (injected into image prompt)
 * @returns {Promise<Object>} Object with base64 image and compacted prompt
 * @returns {Promise<Object#base64>} Base64-encoded JPEG image
 * @returns {Promise<Object#prompt>} Compacted prompt sent to image generation API
 * @throws {Error} If prompt compaction or image generation fails
 */
async function generateImage(summary) {
    const fullPrompt = promptImage.replace("{{SUMMARY}}", summary);
    const compactedPrompt = await compactImagePrompt(fullPrompt);

    const params = new URLSearchParams({
        model: "z-image-turbo",
        width: "768",
        height: "1152",
        seed: String(Math.floor(Math.random() * 2147483647)),
        negative_prompt:
            "text, words, letters, writing, typography, labels, captions, signs, numbers, watermark",
        nologo: "true",
        quality: "high",
    });

    const url = `${POLLINATIONS_BASE}/image/${encodeURIComponent(compactedPrompt)}?${params}`;
    const headers = {};
    if (POLLINATIONS_KEY) {
        headers["Authorization"] = `Bearer ${POLLINATIONS_KEY}`;
    }
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(120000) });

    if (!response.ok) {
        throw new Error(`Pollinations image generation failed: ${response.status}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    const base64 = buffer.toString("base64");

    return { base64, prompt: compactedPrompt };
}

export { generateResults, generateHTML, generateImage };
