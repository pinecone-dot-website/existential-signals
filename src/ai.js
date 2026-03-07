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

// Pollinations.ai for all AI generation
const POLLINATIONS_BASE = "https://gen.pollinations.ai";
const POLLINATIONS_KEY = process.env.POLLINATIONS_API_KEY;
const TEXT_MODEL = "claude-sonnet-4-20250514";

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

async function generateImage(summary) {
    // Pollinations has URL length limits, so we condense the style instructions
    const prompt = [
        `Mid-century folk-art gouache painting inspired by: ${summary}.`,
        "Stylized human figure with elongated limbs, gestural posture, characterful simplified face.",
        "Surrounded by decorative botanicals, celestial bodies, starbursts, scattered motifs.",
        "Palette: ochre, rust, terracotta, mustard, burnt sienna, cream, olive, warm peach, teal accent.",
        "Painterly texture: visible brushstrokes, ink bleed, mottled pigment, risograph quality.",
        "Warm, whimsical, emotionally resonant. Textless wordless pure illustration.",
    ].join(" ");

    const params = new URLSearchParams({
        model: "z-image-turbo",
        width: "768",
        height: "1152",
        seed: String(Math.floor(Math.random() * 2147483647)),
        negative_prompt:
            "text, words, letters, writing, typography, labels, captions, signs, numbers, watermark",
    });

    const url = `${POLLINATIONS_BASE}/image/${encodeURIComponent(prompt)}?${params}`;
    const headers = {};
    if (POLLINATIONS_KEY) {
        headers["Authorization"] = `Bearer ${POLLINATIONS_KEY}`;
    }
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(120000) });

    if (!response.ok) {
        throw new Error(`Pollinations image generation failed: ${response.status}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    return buffer.toString("base64");
}

export { generateResults, generateHTML, generateImage };
