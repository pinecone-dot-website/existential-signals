/**
 * AI Worker: Results Generation (Step 1 of 3)
 *
 * This worker is spawned as a detached child process after a user submits the questionnaire.
 * It retrieves the raw submission from the database, generates structured JSON results
 * via OpenAI, stores them, and then spawns the next worker in the chain (ai_worker_html.js).
 *
 * Usage: node ai_worker_results.js <token>
 */

import { generateResultsOpenAI } from "./ai.js";
import { getDbConnection, extractAnswers } from "./utils.js";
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

        // Fetch the raw submission payload from the incoming table
        // Try JSON_EXTRACT first (more efficient), fall back to LIKE search if unsupported
        let rows;
        try {
            const sql = `
                SELECT result_raw FROM incoming
                WHERE JSON_UNQUOTE(JSON_EXTRACT(result_raw, '$.form_response.token')) = ?
                ORDER BY received_at DESC LIMIT 1
            `;
            const res = await conn.query(sql, [token]);
            rows = Array.isArray(res) && Array.isArray(res[0]) ? res[0] : res;
        } catch (err) {
            console.warn("ai_worker_results: JSON_EXTRACT query failed, falling back to LIKE search -", err?.message);
            const likeSql = "SELECT result_raw FROM incoming WHERE result_raw LIKE ? ORDER BY received_at DESC LIMIT 1";
            const pattern = `%"token":"${token}"%`;
            const res2 = await conn.query(likeSql, [pattern]);
            rows = Array.isArray(res2) && Array.isArray(res2[0]) ? res2[0] : res2;
        }

        if (!rows || rows.length === 0) {
            await conn.end?.();
            throw new Error("No matching submission found in DB for token: " + token);
        }

        // Parse the raw payload - handle both string and object formats
        const row = rows[0];
        const raw = typeof row.result_raw === "string" ? row.result_raw : JSON.stringify(row.result_raw);
        const payload = JSON.parse(raw);

        // Extract Q&A pairs and generate structured results via OpenAI
        const { qaPairs } = extractAnswers(payload);
        const raw_results = await generateResultsOpenAI(qaPairs);

        // Store the raw results in the results table for the next worker
        await conn.query(
            "INSERT INTO results (token, raw_results) VALUES (?, ?)",
            [token, JSON.stringify(raw_results)]
        );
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
