/**
 * AI Worker: Results Generation (Step 1 of 3)
 *
 * This worker is spawned as a detached child process after a user submits the questionnaire.
 * It retrieves the raw submission from the database, generates structured JSON results
 * via Anthropic, stores them, and then spawns the next worker in the chain (ai_worker_html.js).
 *
 * Usage: node ai_worker_results.js <token>
 */

import { generateResults } from "./ai.js";
import { getDbConnection } from "./utils.js";
import { spawn } from "child_process";

async function main() {
    try {
        const token = process.argv[2];
        if (!token) {
            console.error("ai_worker_results: missing token arg");
            process.exit(1);
        }

        console.log("ai_worker_results: starting AI work for", token);

        const conn = await getDbConnection();

        // Fetch the raw submission payload from the incoming table by token
        const sql =
            "SELECT result_raw FROM incoming WHERE token = ? ORDER BY received_at DESC LIMIT 1";
        const res = await conn.query(sql, [token]);
        const rows = Array.isArray(res) && Array.isArray(res[0]) ? res[0] : res;

        if (!rows || rows.length === 0) {
            await conn.end?.();
            throw new Error("No matching submission found in DB for token: " + token);
        }

        // Parse the raw payload - handle both string and object formats
        const row = rows[0];
        const raw =
            typeof row.result_raw === "string" ? row.result_raw : JSON.stringify(row.result_raw);
        const payload = JSON.parse(raw);

        // Convert answers object to Map and generate structured results via OpenAI
        const qaPairs = new Map(Object.entries(payload.answers));
        const raw_results = await generateResults(qaPairs);

        // Store the raw results in the results table for the next worker
        await conn.query("INSERT INTO results (token, raw_results) VALUES (?, ?)", [
            token,
            JSON.stringify(raw_results),
        ]);
        await conn.end?.();

        console.log("ai_worker_results: wrote results to DB for", token);

        // Spawn the next worker in the chain to generate HTML
        spawnNextWorker(token);
    } catch (err) {
        console.error("ai_worker_results error:", err);
        process.exit(1);
    }
}

/**
 * Spawns ai_worker_html.js as a detached child process.
 * The process is unref'd so this worker can exit independently.
 */
function spawnNextWorker(token) {
    try {
        const workerPath = new URL("./ai_worker_html.js", import.meta.url).pathname;
        const child = spawn(process.execPath, [workerPath, token], {
            detached: true,
            stdio: "inherit",
        });
        child.unref();
        console.log("ai_worker_results: spawned ai_worker_html for", token);
    } catch (err) {
        console.error("ai_worker_results: failed to spawn ai_worker_html:", err);
    }
}

main();
