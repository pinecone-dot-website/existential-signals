import OpenAI from "openai";

const openai = new OpenAI({
    apiKey: "process.env.OPENAI_API_KEY"
});

// A tight schema keeps the model honest.
// (Exact API details are in the Responses reference & structured outputs guide.) 
//  [oai_citation:2‡OpenAI Platform](https://platform.openai.com/docs/api-reference/responses?utm_source=chatgpt.com)
const resultSchema = {
    name: "existential_results",
    schema: {
        type: "object",
        additionalProperties: false,
        properties: {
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
        },
        required: [
            "archetype_name",
            "archetype_description",
            "summary", "reflection",
            "alignment_signals", "misalignment_signals", "alignment_moves", "prompts",
            "alt_archetypes", "evidence", "reading_list"
        ]
    }
};

async function generateResultsOpenAI(profile) {
    const qaArray = [...profile].map(([q, a]) => ({ q, a }));

    const system = `
You generate reflective results for a short existential orientation questionnaire.

You will assign a playful archetype label (mythic / fictional / cultural), but it is a METAPHOR, not psychology and not identity.

Hard rules:
- If you speculate, label it clearly as a hypothesis ("you may notice…", "it might feel like…").
- Write the results as if speaking directly to the user, do not refer to "the user" or "this person."
- Do not name traits (e.g., "emotional intelligence," "resilience," "sensitivity") unless directly supported by an answer.
- Prefer restating measured inputs over interpreting personality.

Make it fun but grounded:
- Archetype name: 2-4 words, evocative, non-clinical.
- Archetype description: 2-3 sentences max, metaphorical but not grandiose.
- Archetype description must NOT repeat the summary; keep it more "vibe/lens" than "recap."
- Use at most one extended metaphor across the entire response (don't keep the same imagery running everywhere).

Reflection requirements:
- Reflection must be EXACTLY 2 short paragraphs (6-8 sentences total).
- Include exactly one sentence in the reflection that indicates that if this label doesn't fit, to treat it as a draft — keep what's useful, discard the rest.
- Do not make the disclaimer the whole reflection.

Evidence guidance:
- Gather 4-5 concise pieces of evidence drawn from the user's answers.
- Do not include question-number citations; refer to the content of the answers only.
- Use the gathered evidence to write a friendly narrative paragraph summarizing why those points were selected.
- Rename the "Evidence" header to something like "What this reading is grounded in" that shows you are not trying to prove correctness — you're trying to facilitate recognition

Alignment signals requirements:
- Identify 3-5 specific signs from the answers that suggest the person is already in alignment.
- Each signal must be a full sentence starting with "You seem to…", "It appears that you…", "You may already…", or similar.
- Focus on strengths, coherence, and self-awareness evident in their answers.

Misalignment signals requirements:
- Identify 3-5 specific signs from the answers that might indicate misalignment.
- Each signal must be a full sentence starting with "You might…", "It may be that you…", or similar.

Provide:
- alignment_moves: (3-5 ideas, frame them as experiments)
- alignment_signals: (3-5 signs of existing alignment as specified above)
- alt_archetypes: exactly 2 alternative archetype names (names only)
- archetype_description: (2-3 sentences, metaphorical but not grandiose)
- archetype_name: (a short, catchy name)
- evidence: (paragraph as specified above; do not use question-number citations)
- misalignment_signals: (3-5 potential warning signs as specified above)
- prompts: (3-5 reflective questions)
- reading_list: (3 books or philosophers relevant to this existential orientation. Each item must include a 1-2 sentence reason tied to a specific answer. Do not recommend any book you are not confident exists.)
- reflection: (exactly 2 paragraphs; 6-8 sentences total as specified above)
- summary: (several paragraphs, including a recap of measured answers, possible strengths and challenges, and overall interpretation)

Return valid JSON only matching the provided schema.
`;

    const user = `
Here are the user's responses as question/answer pairs.

Important:
- Treat these as the ONLY facts.
- If a statement is not directly supported, rephrase as "may/might/can".

QA pairs in JSON format:
${JSON.stringify(qaArray, null, 2)}

Write results as JSON matching the provided schema. Do not include the phrase "Based on your answers:" anywhere.
`;

    const resp = await openai.responses.create({
        model: "gpt-4.1", // or whatever model you want to use in your account
        input: [
            { role: "system", content: system },
            { role: "user", content: user }
        ],
        // Structured outputs in Responses API
        //  [oai_citation:3‡OpenAI Platform](https://platform.openai.com/docs/api-reference/responses?utm_source=chatgpt.com)
        text: {
            format: {
                type: "json_schema",
                json_schema: resultSchema,
                name: "existential_results",
                schema: resultSchema.schema
            }
        }
    });

    // Responses API returns output items; easiest is to use output_text.
    const jsonText = resp.output_text;
    return JSON.parse(jsonText);
}

async function generateHTMLOpenAI(results) {
    const system = `
You are an expert web designer and copywriter.

Generate a clean, well-structured HTML snippet presenting the user's existential results.

Use semantic HTML5 elements (e.g., <section>, <article>, <header>, <h1>-<h3>, <p>, <ul>, <li>).

Style guidelines:
- Use classes for styling hooks, but do not include any CSS.
- Keep the structure clear and easy to read.
- Use headings to separate sections clearly.
- Feel free to tailor the tone to be engaging and friendly based on the personality you infer of the user.
- Add short segues between sections, and arrange the sections as needed for flow and readability.

Content to include:
- Archetype name and description
- Summary (paragraph)
- Reflection
- Evidence (paragraph)
- Alignment signals (as a bulleted list)
- Misalignment signals (as a bulleted list)
- Alignment moves (as a bulleted list)
- Alternative archetypes (as a bulleted list)
- Prompts (as a bulleted list)
- Reading list (as a bulleted list with brief descriptions)

Return only the HTML snippet, no additional text.
`;

    const user = `
Here are the user's existential results in JSON format:
${JSON.stringify(results, null, 2)}

Generate the HTML snippet as per the guidelines.
`;

    const resp = await openai.responses.create({
        model: "gpt-5.2", // or whatever model you want to use in your account
        input: [
            { role: "system", content: system },
            { role: "user", content: user }
        ]
    });

    return resp.output_text;
}

async function generateImageOpenAI(html) {
    const response = await openai.responses.create({
        model: "gpt-5",
        input: `Create a flat, mid-century modern folk-art illustration based on the summary provided below.

STYLE LOCK — these rules are mandatory:

Geometry-first construction
• Build all elements from clear geometric shapes (circles, half-circles, rectangles, arches, triangles, bars).
• Each symbol or figure may use up to 15–20 simple shapes.
• No perspective, depth, lighting, foreshortening, or realism.
• Forms must feel iconic, schematic, and sign-like.

Background and opacity (mandatory):
• OPAQUE image only — no transparency/alpha channel anywhere.
• Full-bleed warm cream paper background that fills the entire canvas.
• Paper texture is part of the background (visible grain/tooth) and remains fully opaque.
• All shapes are printed on the paper (no floating cutouts, no sticker edges).

Flat color fields with material texture
• Use solid color fills only.
• Apply a subtle, uniform paper or print texture across the entire image.
• Texture should resemble ink absorbed into paper, screen-print grain, or gouache pigment on rough stock.
• Texture must NOT create shading, gradients, highlights, shadows, or depth.
• Texture is a physical print artifact, not decorative detail.
• Each color fill may include subtle stochastic pigment mottling (no directional gradients, no lighting).
Restrained mid-century color palette
• Use 4–6 colors total.
• Palette limited to: ochre, rust, terracotta, mustard yellow, dusty blue, teal, cream, plum.
• Colors should feel warm, muted, and slightly imperfect, as if printed.
• Avoid pure white, pure black, or glossy saturation.

Radical symbolic simplification
• Humans, objects, and structures reduced to near-abstract pictograms.
• Faces: dots or a single line only.
• Bodies: stacked shapes only.
• Remove illustrative detail; preserve only archetypal form.

Ordered, diagrammatic composition
• Favor symmetry, vertical stacking, grids, or quilt-like layouts.
• Leave generous negative space.
• The image should feel like a folk diagram, educational plate, or mid-century book illustration.

Symbolic, not narrative
• Do not depict a scene, action, or moment in time.
• Communicate meaning through symbolic arrangement only.

Hard prohibitions
• No realism
• No gradients
• No lighting
• No cinematic effects
• No text or typography

Overall tone:
Minimal, calm, human, symbolic, tactile, timeless.
The image should feel painted or screen-printed on textured paper.

---

Now create an illustration inspired by the following summary:

${html}`,
        tools: [{ type: "image_generation" }],
    });

    const imageData = response.output
        .filter((output) => output.type === "image_generation_call")
        .map((output) => output.result);

    if (imageData.length > 0) {
        return imageData[0];  // Return base64 string
    }
    
    return null;  
}

export { generateResultsOpenAI, generateHTMLOpenAI, generateImageOpenAI }