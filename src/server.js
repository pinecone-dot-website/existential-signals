import express from "express";
import { spawn } from "child_process";

import { extractAnswers, handleRawSubmission, getDbConnection } from "./utils.js";
import { generateImageOpenAI } from "./ai.js";

const app = express();

// Typeform sends JSON
app.use(express.json({ limit: "2mb" }));

// Serve static files from public directory
app.use(express.static("public"));

app.get("/", (req, res) => {
    res.send("Hello, this is the Typeform webhook endpoint.");
});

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

app.get("/:token/image", async (req, res) => {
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

    const image = await generateImageOpenAI(rows[0].html);

    const newConn = await getDbConnection();
    await newConn.query(
        "UPDATE results SET image = ? WHERE token = ?",
        [image, token]
    );

    await newConn.end?.();
    console.log("image regen complete:", token);
});

app.get("/:token", async (req, res) => {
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
            return res.status(404).json({ error: "Result not found for token: " + token });
        }

        // Strip markdown code fence if present
        let html = rows[0].html;
        if (html.startsWith("```html")) {
            html = html.replace(/^```html\s*/, "").replace(/\s*```$/, "");
        }

        const dynamicContent = rows[0].html;
        const encodedImage = `data:image/png;base64,${rows[0].image}`;
        const htmlDocument = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Existential Results</title>
    <link rel="stylesheet" href="/existential/styles.css">
</head>
<body>

<img src="${encodedImage}"/>

${dynamicContent}
</body>
</html>`;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.send(htmlDocument);
    } catch (err) {
        console.error("Token endpoint error:", err);
        res.status(500).json({ error: "Server error" });
    }
});

const port = process.env.PORT || 3000;
const server = app.listen(port, '127.0.0.1', () => console.log(`Listening on http://localhost:${port}/typeform`));
server.setTimeout(300000);  // 5 minutes