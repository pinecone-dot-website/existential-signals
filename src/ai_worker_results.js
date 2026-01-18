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
        let rows;
        try {
            // Try JSON_EXTRACT-based lookup (preferred)
            const sql = "SELECT result_raw FROM incoming WHERE JSON_UNQUOTE(JSON_EXTRACT(result_raw, '$.form_response.token')) = ? ORDER BY received_at DESC LIMIT 1";
            const res = await conn.query(sql, [token]);
            rows = Array.isArray(res) && Array.isArray(res[0]) ? res[0] : res;
        } catch (err) {
            console.warn("ai_worker_results: JSON_EXTRACT query failed, falling back to LIKE search -", err?.message);
            const likeSql = "SELECT result_raw FROM incoming WHERE result_raw LIKE ? ORDER BY received_at DESC LIMIT 1";
            const pattern = `%\"token\":\"${token}\"%`;
            const res2 = await conn.query(likeSql, [pattern]);
            rows = Array.isArray(res2) && Array.isArray(res2[0]) ? res2[0] : res2;
        }

        if (!rows || rows.length === 0) {
            await conn.end?.();
            throw new Error("No matching submission found in DB for token: " + token);
        }

        // rows[0].result_raw may be the JSON string
        const row = rows[0];
        const raw = typeof row.result_raw === "string" ? row.result_raw : JSON.stringify(row.result_raw);
        const payload = JSON.parse(raw);

        const { qaPairs } = extractAnswers(payload);
        const raw_results = await generateResultsOpenAI(qaPairs);

        // Write raw results to results table
        await conn.query(
            "INSERT INTO results (token, raw_results) VALUES (?, ?)",
            [token, raw_results]
        );
        await conn.end?.();

        // Spawn AI worker in detached process to create html
        try {
            const workerPath = new URL("./ai_worker_html.js", import.meta.url).pathname;
            const child = spawn(process.execPath, [workerPath, token], {
                detached: true,
                stdio: "inherit",
            });
            child.unref();
            console.log("Spawned ai_worker_html for", token);
        } catch (err) {
            console.error("Failed to spawn ai_worker_html:", err);
        }
    } catch (err) {
        console.error("ai_worker_results error:", err);
        process.exit(1);
    }
}

main();
