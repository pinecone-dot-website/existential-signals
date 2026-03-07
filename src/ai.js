import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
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

// Uses ANTHROPIC_API_KEY environment variable by default
const anthropic = new Anthropic();

// Uses OPENAI_API_KEY environment variable (image generation only)
const openai = new OpenAI();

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

    const resp = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 4096,
        system: promptResultsSystem,
        messages: [{ role: "user", content: user }],
        tools: [
            {
                name: "existential_results",
                description: "Return the structured existential analysis results",
                input_schema: {
                    type: "object",
                    properties: resultProperties,
                    required: resultRequiredKeys,
                },
            },
        ],
        tool_choice: { type: "tool", name: "existential_results" },
    });

    const toolBlock = resp.content.find((block) => block.type === "tool_use");
    if (!toolBlock) {
        throw new Error("No structured output returned from Anthropic");
    }
    return toolBlock.input;
}

async function generateHTML(results) {
    const user = promptHTMLUser.replace("{{RESULTS}}", JSON.stringify(results, null, 2));

    const resp = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 8192,
        system: promptHTMLSystem,
        messages: [{ role: "user", content: user }],
    });

    return resp.content[0].text;
}

async function generateImageOpenAI(html) {
    const prompt = promptImage.replace("{{SUMMARY}}", html);

    const response = await openai.responses.create({
        model: "gpt-5",
        input: prompt,
        tools: [
            {
                type: "image_generation",
                size: "1024x1536",
                output_format: "webp",
                quality: "medium",
                background: "opaque",
            },
        ],
    });

    const imageData = response.output
        .filter((output) => output.type === "image_generation_call")
        .map((output) => output.result);

    if (imageData.length > 0) {
        return imageData[0];
    }

    return null;
}

export { generateResults, generateHTML, generateImageOpenAI };
