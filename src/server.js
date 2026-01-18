import express from "express";
import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

import { extractAnswers, handleRawSubmission, getDbConnection, uploadToSpaces } from "./utils.js";
import { generateImageOpenAI } from "./ai.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// JSON body parsing
app.use(express.json({ limit: "2mb" }));

// Serve static files from public directory (for results page styles)
app.use(express.static("public"));

// In production, serve the built React app from dist
const distPath = path.join(__dirname, "..", "dist");
app.use(express.static(distPath));

// ==================== API ROUTES ====================

// GET /api/questions - return questions.json
app.get("/api/questions", async (req, res) => {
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
app.post("/api/submit", async (req, res) => {
    try {
        const { answers } = req.body; // { questionId: choiceIndex }

        if (!answers || typeof answers !== "object") {
            return res.status(400).json({ error: "Invalid answers format" });
        }

        // Load questions to build Typeform-compatible payload
        const questionsPath = path.join(__dirname, "..", "data", "questions.json");
        const questionsData = JSON.parse(await fs.readFile(questionsPath, "utf8"));
        const fieldsById = new Map(questionsData.fields.map(f => [f.id, f]));

        // Generate a unique token
        const token = `react_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const submitted_at = new Date().toISOString();

        // Build Typeform-compatible payload structure
        const formattedAnswers = [];
        const definitionFields = [];

        for (const [questionId, choiceIndex] of Object.entries(answers)) {
            const field = fieldsById.get(questionId);
            if (!field) continue;

            definitionFields.push({
                id: questionId,
                title: field.title,
                type: "multiple_choice",
            });

            const choiceLabel = field.choices[choiceIndex];
            formattedAnswers.push({
                type: "choice",
                field: { id: questionId },
                choice: { label: choiceLabel },
            });
        }

        const typeformPayload = {
            form_response: {
                token,
                submitted_at,
                definition: {
                    id: questionsData.form_id,
                    title: "Existential Questionnaire",
                    fields: definitionFields,
                },
                answers: formattedAnswers,
            },
        };

        // Store raw payload
        await handleRawSubmission(typeformPayload);

        // Return token immediately
        res.status(200).json({ ok: true, token });

        // Spawn AI worker in detached process
        try {
            const workerPath = new URL("./ai_worker_results.js", import.meta.url).pathname;
            const child = spawn(process.execPath, [workerPath, token], {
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
app.get("/api/results/:token", async (req, res) => {
    try {
        const { token } = req.params;
        const conn = await getDbConnection();

        let rows;
        try {
            const sql = "SELECT html, image FROM results WHERE token = ? LIMIT 1";
            const res_query = await conn.query(sql, [token]);
            rows = Array.isArray(res_query) && Array.isArray(res_query[0]) ? res_query[0] : res_query;
        } finally {
            try { await conn.end?.(); } catch (_) { }
        }

        if (!rows || rows.length === 0) {
            return res.status(404).json({ error: "Result not found", token });
        }

        // Strip markdown code fence if present
        let html = rows[0].html;
        if (html && html.startsWith("```html")) {
            html = html.replace(/^```html\s*/, "").replace(/\s*```$/, "");
        }

        // Handle both URL (new) and base64 blob (legacy) image formats
        let image = rows[0].image;
        if (image) {
            // Convert Buffer to string if needed (LONGBLOB returns Buffer)
            if (Buffer.isBuffer(image)) {
                image = image.toString("utf8");
            }
            // Legacy base64 blob - convert to data URL
            if (!image.startsWith("http")) {
                image = `data:image/png;base64,${image}`;
            }
        }

        res.json({
            token,
            html,
            image,
        });
    } catch (err) {
        console.error("Results fetch error:", err);
        res.status(500).json({ error: "Server error" });
    }
});

// GET /api/results/:token/status - check if results are ready
app.get("/api/results/:token/status", async (req, res) => {
    try {
        const { token } = req.params;
        const conn = await getDbConnection();

        let rows;
        try {
            const sql = "SELECT token FROM results WHERE token = ? LIMIT 1";
            const res_query = await conn.query(sql, [token]);
            rows = Array.isArray(res_query) && Array.isArray(res_query[0]) ? res_query[0] : res_query;
        } finally {
            try { await conn.end?.(); } catch (_) { }
        }

        const ready = rows && rows.length > 0;
        res.json({ ready, token });
    } catch (err) {
        console.error("Status check error:", err);
        res.status(500).json({ error: "Server error" });
    }
});

// ==================== TYPEFORM WEBHOOK (legacy) ====================

app.post("/typeform", async (req, res) => {
    try {
        const payload = await handleRawSubmission(req.body);
        const { token, submitted_at, qaPairs } = extractAnswers(payload);
        // Important: reply 2xx so Typeform knows it was received
        res.status(200).json({ ok: true });

        // Kick off AI processing in a detached child process so we don't block the response.
        try {
            const tokenSafe = token || String(Date.now());
            const workerPath = new URL("./ai_worker.js", import.meta.url).pathname;
            const child = spawn(process.execPath, [workerPath, tokenSafe], {
                detached: true,
                stdio: "inherit",
            });
            child.unref();
            console.log("Spawned ai_worker for", tokenSafe);
        } catch (err) {
            console.error("Failed to spawn AI worker:", err);
        }
    } catch (err) {
        console.error("Webhook error:", err);
        res.status(500).json({ ok: false });
    }
});

// ==================== RESULTS ROUTES ====================

app.get("/results/:token/image", async (req, res) => {
    const { token } = req.params;
    console.log("image regen starting:", token);

    const conn = await getDbConnection();

    let rows;
    try {
        const sql = "SELECT html, image FROM results WHERE token = ? LIMIT 1";
        const res_query = await conn.query(sql, [token]);
        rows = Array.isArray(res_query) && Array.isArray(res_query[0]) ? res_query[0] : res_query;
    } finally {
        try { await conn.end?.(); } catch (_) { }
    }

    if (!rows || rows.length === 0) {
        return res.status(404).json({ error: "Result not found for token: " + token });
    }

    await conn.end?.();

    const base64Image = await generateImageOpenAI(rows[0].html);

    if (!base64Image) {
        return res.status(500).json({ error: "Image generation failed" });
    }

    // Upload to DigitalOcean Spaces
    const imageBuffer = Buffer.from(base64Image, "base64");
    const key = `existential/${token}.png`;
    const imageUrl = await uploadToSpaces(key, imageBuffer, "image/png");

    const newConn = await getDbConnection();
    await newConn.query(
        "UPDATE results SET image = ? WHERE token = ?",
        [imageUrl, token]
    );

    await newConn.end?.();
    console.log("image regen complete:", token);
    res.json({ ok: true, image: imageUrl });
});

// GET /results/:token is handled by React SPA (falls through to SPA fallback)

// ==================== SPA FALLBACK ====================

// Serve React app for all other routes (SPA fallback)
app.get("/{*splat}", async (req, res) => {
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

const port = process.env.PORT || 3000;
const server = app.listen(port, '127.0.0.1', () => console.log(`Listening on http://localhost:${port}`));
server.setTimeout(300000);  // 5 minutes
