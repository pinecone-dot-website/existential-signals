import express, { Request, Response } from "express";
import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

import { handleRawSubmission, getDbConnection, uploadToSpaces } from "./utils.js";
import { generateImage } from "./ai.js";
import { SubmitBody } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// JSON body parsing
app.use(express.json({ limit: "2mb" }));

// Serve .well-known directory (llms.txt, etc.)
const wellKnownPath = path.join(__dirname, "..", ".well-known");
app.use("/.well-known", express.static(wellKnownPath, { dotfiles: "allow" }));

// In production, serve the built React app from dist
const distPath = path.join(__dirname, "..", "dist");
app.use(express.static(distPath));

// Helper to resolve worker path in dev vs prod
function workerPath(filename: string): string {
    if (process.env.NODE_ENV === "production") {
        return path.join(__dirname, filename.replace(".ts", ".js"));
    }
    return new URL(filename, import.meta.url).pathname;
}

// ==================== API ROUTES ====================

// GET /api/questions - return questions.json
app.get("/api/questions", async (req: Request, res: Response) => {
    try {
        const questionsPath = path.join(__dirname, "..", "data", "questions.json");
        const questionsData = await fs.readFile(questionsPath, "utf8");
        res.json(JSON.parse(questionsData));
    } catch (err) {
        console.error("Error reading questions.json:", err);
        res.status(500).json({ error: "Failed to load questions" });
    }
});

// POST /api/submit - accept answers from React app, store, spawn worker, return token
app.post("/api/submit", async (req: Request<{}, {}, SubmitBody>, res: Response) => {
    try {
        const { answers } = req.body; // { questionId: choiceIndex }

        if (!answers || typeof answers !== "object") {
            return res.status(400).json({ error: "Invalid answers format" });
        }

        // Load questions and build a flat map of all question IDs (including nested variants)
        const questionsPath = path.join(__dirname, "..", "data", "questions.json");
        const questionsData = JSON.parse(await fs.readFile(questionsPath, "utf8")) as {
            fields: Array<{
                id: string;
                title: string;
                choices: string[];
                variants?: Array<{
                    id: string;
                    title: string;
                    choices: string[];
                }>;
            }>;
        };

        const fieldsById = new Map<string, { title: string; choices: string[] }>();
        for (const field of questionsData.fields) {
            fieldsById.set(field.id, field);
            if (field.variants) {
                for (const variant of field.variants) {
                    fieldsById.set(variant.id, variant);
                }
            }
        }

        // Generate a unique token
        const token = `react_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const submitted_at = new Date().toISOString();

        // Build simple payload: { submitted_at, answers: { questionTitle: answerText } }
        const formattedAnswers: Record<string, string> = {};

        for (const [questionId, choiceIndex] of Object.entries(answers)) {
            const field = fieldsById.get(questionId);
            if (!field) continue;

            const questionTitle = field.title;
            const answerText = field.choices[choiceIndex];
            formattedAnswers[questionTitle] = answerText;
        }

        const payload = {
            submitted_at,
            answers: formattedAnswers,
        };

        // Store payload with token in its own column
        await handleRawSubmission(payload, token);

        // Return token immediately
        res.status(200).json({ ok: true, token });

        // Spawn AI worker in detached process
        try {
            const isProd = process.env.NODE_ENV === "production";
            const wpth = workerPath("./ai_worker_results.ts");
            const cmd = isProd ? process.execPath : "npx";
            const args = isProd ? [wpth, token] : ["tsx", wpth, token];
            const child = spawn(cmd, args, {
                detached: true,
                stdio: "inherit",
            });
            child.unref();
            console.log("Spawned ai_worker_results for", token);
        } catch (err) {
            console.error("Failed to spawn ai_worker_results:", err);
        }
    } catch (err) {
        console.error("Submit error:", err);
        res.status(500).json({ ok: false, error: "Server error" });
    }
});

// GET /api/results/:token - get results data as JSON
app.get("/api/results/:token", async (req: Request, res: Response) => {
    try {
        const { token } = req.params;
        const conn = await getDbConnection();

        let rows: unknown;
        try {
            const sql = "SELECT html, image FROM results WHERE token = ? LIMIT 1";
            const res_query = await conn.query(sql, [token]);
            rows =
                Array.isArray(res_query) && Array.isArray(res_query[0]) ? res_query[0] : res_query;
        } finally {
            try {
                await conn.end?.();
            } catch (_err) {
                // Ignore connection cleanup errors
            }
        }

        const rowArray = rows as Array<{ html?: string; image?: string }>;
        if (!rowArray || rowArray.length === 0) {
            return res.status(404).json({ error: "Result not found", token });
        }

        // Strip markdown code fence if present
        let html = rowArray[0].html;
        if (html && html.startsWith("```html")) {
            html = html.replace(/^```html\s*/, "").replace(/\s*```$/, "");
        }

        res.json({
            token,
            html,
            image: rowArray[0].image,
        });
    } catch (err) {
        console.error("Results fetch error:", err);
        res.status(500).json({ error: "Server error" });
    }
});

// GET /api/results/:token/status - check if results are ready
app.get("/api/results/:token/status", async (req: Request, res: Response) => {
    try {
        const { token } = req.params;
        const conn = await getDbConnection();

        let rows: unknown;
        try {
            const sql = "SELECT raw_results, html, image FROM results WHERE token = ? LIMIT 1";
            const res_query = await conn.query(sql, [token]);
            rows =
                Array.isArray(res_query) && Array.isArray(res_query[0]) ? res_query[0] : res_query;
        } finally {
            try {
                await conn.end?.();
            } catch (_err) {
                // Ignore connection cleanup errors
            }
        }

        const rowArray = rows as Array<{
            raw_results?: string;
            html?: string;
            image?: string;
        }>;
        if (!rowArray || rowArray.length === 0) {
            return res.json({
                ready: false,
                token,
                steps: { analysis: false, html: false, image: false },
                completed: 0,
            });
        }

        const row = rowArray[0];
        const steps = {
            analysis: row.raw_results != null,
            html: row.html != null,
            image: row.image != null,
        };
        const completed = Object.values(steps).filter(Boolean).length;
        const ready = completed === 3;

        res.json({ ready, token, steps, completed });
    } catch (err) {
        console.error("Status check error:", err);
        res.status(500).json({ error: "Server error" });
    }
});

// ==================== RESULTS ROUTES ====================

app.get("/results/:token/image", async (req: Request, res: Response) => {
    const { token } = req.params;
    console.log("image regen starting:", token);

    const conn = await getDbConnection();

    let rows: unknown;
    try {
        const sql = "SELECT raw_results, image FROM results WHERE token = ? LIMIT 1";
        const res_query = await conn.query(sql, [token]);
        rows = Array.isArray(res_query) && Array.isArray(res_query[0]) ? res_query[0] : res_query;
    } finally {
        try {
            await conn.end?.();
        } catch (_err) {
            // Ignore connection cleanup errors
        }
    }

    const rowArray = rows as Array<{ raw_results?: string }>;
    if (!rowArray || rowArray.length === 0) {
        return res.status(404).json({ error: "Result not found for token: " + token });
    }

    const rawResults =
        typeof rowArray[0].raw_results === "string"
            ? JSON.parse(rowArray[0].raw_results)
            : rowArray[0].raw_results;
    const summary = `${rawResults.archetype_name}: ${rawResults.archetype_description}`;
    const imageData = await generateImage(summary);

    if (!imageData || !imageData.base64) {
        return res.status(500).json({ error: "Image generation failed" });
    }

    // Upload to DigitalOcean Spaces
    const imageBuffer = Buffer.from(imageData.base64, "base64");
    const key = `existential/${token}.png`;
    const imageUrl = await uploadToSpaces(key, imageBuffer, "image/png");

    const newConn = await getDbConnection();
    await newConn.query("UPDATE results SET image = ? WHERE token = ?", [imageUrl, token]);

    await newConn.end?.();
    console.log("image regen complete:", token);
    res.json({ ok: true, image: imageUrl });
});

// GET /results/:token is handled by React SPA (falls through to SPA fallback)

// ==================== SPA FALLBACK ====================

// Serve React app for all other routes (SPA fallback)
app.get("/{*splat}", async (req: Request, res: Response) => {
    try {
        const indexPath = path.join(distPath, "index.html");
        await fs.access(indexPath);
        res.sendFile(indexPath);
    } catch {
        // If dist/index.html doesn't exist (dev mode), show a message
        res.send(`
            <html>
            <body style="font-family: sans-serif; padding: 2rem;">
                <h1>Development Mode</h1>
                <p>Run <code>yarn dev</code> to start the Vite dev server on port 5173.</p>
                <p>Or run <code>yarn build</code> to build the React app.</p>
            </body>
            </html>
        `);
    }
});

const port = Number(process.env.PORT) || 3000;
const server = app.listen(port, "127.0.0.1", () =>
    console.log(`Listening on http://localhost:${port}`),
);
server.setTimeout(300000); // 5 minutes
