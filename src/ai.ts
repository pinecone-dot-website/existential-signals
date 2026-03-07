import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { ExistentialResults, ImageResult } from "./types.js";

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
 * @returns Headers object for fetch requests
 */
function pollinationsHeaders(): Record<string, string> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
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
 * @param profile - Map of question titles to selected answers
 * @returns Structured results including archetype, summary, signals, and recommendations
 * @throws If API call fails or structured output is not returned
 */
async function generateResults(profile: Map<string, string>): Promise<ExistentialResults> {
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

    const data = (await resp.json()) as {
        choices?: Array<{
            message?: {
                tool_calls?: Array<{
                    function: {
                        arguments: string;
                    };
                }>;
            };
        }>;
    };
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
        throw new Error("No structured output returned from Pollinations");
    }
    return JSON.parse(toolCall.function.arguments);
}

/**
 * Convert structured results to semantic HTML snippet.
 * Generates a complete, styled-free HTML fragment ready for display.
 * @param results - Structured results object from generateResults()
 * @returns Valid HTML5 fragment with semantic elements
 * @throws If API call fails
 */
async function generateHTML(results: ExistentialResults | string): Promise<string> {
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

    const data = (await resp.json()) as {
        choices: Array<{
            message: {
                content: string;
            };
        }>;
    };
    return data.choices[0].message.content;
}

/**
 * Optimize image generation prompt for URL length constraints.
 * Uses qwen-safety model to intelligently compress the prompt while preserving
 * artistic direction and style cues.
 * @param prompt - Full image generation prompt
 * @returns Compacted prompt (under 3000 characters) optimized for image API
 * @throws If API call fails
 */
async function compactImagePrompt(prompt: string): Promise<string> {
    console.log("compactImagePrompt: input prompt length:", prompt.length);

    const resp = await fetch(`${POLLINATIONS_BASE}/v1/chat/completions`, {
        method: "POST",
        headers: pollinationsHeaders(),
        body: JSON.stringify({
            model: TEXT_MODEL,
            max_tokens: 500,
            messages: [
                {
                    role: "system",
                    content:
                        "You are a prompt optimizer for image generation. Compress the given visual art prompt into a concise, vivid description (under 800 characters) that preserves all essential artistic direction, style cues, color palette, and mood. Return only the optimized prompt, no explanations.",
                },
                { role: "user", content: prompt },
            ],
        }),
    });

    if (!resp.ok) {
        const errorBody = await resp.text();
        console.error("compactImagePrompt: API error response:", errorBody);
        throw new Error(`Prompt compaction failed: ${resp.status} ${errorBody}`);
    }

    const data = (await resp.json()) as {
        choices: Array<{
            message: {
                content: string;
            };
        }>;
    };
    const compacted = data.choices[0].message.content.trim();
    console.log("compactImagePrompt: output prompt length:", compacted.length);
    return compacted;
}

/**
 * Generate a folk-art illustration based on existential profile summary.
 * Creates a mid-century style image with stylized figures, botanicals, and celestial motifs.
 * @param summary - Summary text from analysis results (injected into image prompt)
 * @returns Object with base64 image and compacted prompt
 * @throws If prompt compaction or image generation fails
 */
async function generateImage(summary: string): Promise<ImageResult> {
    const fullPrompt = promptImage.replace("{{SUMMARY}}", summary);
    console.log("generateImage: full prompt length:", fullPrompt.length);

    const compactedPrompt = await compactImagePrompt(fullPrompt);
    console.log("generateImage: compacted prompt length:", compactedPrompt.length);
    console.log("generateImage: compacted prompt:", compactedPrompt);

    const params = new URLSearchParams({
        model: "z-image-turbo",
        width: "768",
        height: "1152",
        seed: String(Math.floor(Math.random() * 2147483647)),
        negative_prompt:
            "text, words, letters, writing, typography, labels, captions, signs, numbers, watermark",
        quality: "high",
    });

    const url = `${POLLINATIONS_BASE}/image/${encodeURIComponent(compactedPrompt)}?${params}`;
    console.log("generateImage: URL length:", url.length);
    console.log("generateImage: requesting image from", url.substring(0, 100) + "...");

    const headers: Record<string, string> = {};
    if (POLLINATIONS_KEY) {
        headers["Authorization"] = `Bearer ${POLLINATIONS_KEY}`;
    }
    let response = await fetch(url, { headers, signal: AbortSignal.timeout(120000) });

    // Fallback to flux if zimage is unavailable
    if (!response.ok) {
        const errorBody = await response.text();
        if (errorBody.includes("No active zimage servers available")) {
            console.log("generateImage: zimage unavailable, falling back to flux");
            params.set("model", "flux");
            const fallbackUrl = `${POLLINATIONS_BASE}/image/${encodeURIComponent(compactedPrompt)}?${params}`;
            response = await fetch(fallbackUrl, { headers, signal: AbortSignal.timeout(120000) });
        }
    }

    if (!response.ok) {
        const errorBody = await response.text();
        console.error("generateImage: API error response:", errorBody);
        throw new Error(`Pollinations image generation failed: ${response.status} ${errorBody}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    const base64 = buffer.toString("base64");

    return { base64, prompt: compactedPrompt };
}

export { generateResults, generateHTML, generateImage };
