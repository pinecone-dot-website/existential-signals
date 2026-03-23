/**
 * AI Worker: HTML Generation (Step 2 of 3)
 *
 * This worker is spawned by ai_worker_results.ts after structured results are stored.
 * It retrieves the raw_results JSON from the database, generates semantic HTML
 * via Anthropic, stores it, and then spawns the next worker in the chain (ai_worker_image.ts).
 *
 * Usage: tsx ai_worker_html.ts <token>
 */

import { generateHTML } from "./ai.js";
import { getDbConnection } from "./utils.js";
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
    try {
        const token = process.argv[2];
        if (!token) {
            console.error("ai_worker_html: missing token arg");
            process.exit(1);
        }

        console.log("ai_worker_html: starting AI work for", token);

        const conn = await getDbConnection();

        // Fetch the raw_results JSON from the results table
        const sql = "SELECT raw_results FROM results WHERE token = ? LIMIT 1";
        const res = await conn.query(sql, [token]);
        const rows = Array.isArray(res) && Array.isArray(res[0]) ? res[0] : res;

        if (!rows || (rows as Array<unknown>).length === 0) {
            await conn.end?.();
            throw new Error("No matching results found in DB for token: " + token);
        }

        // Generate HTML from the structured results via OpenAI
        const row = (rows as Array<{ raw_results: string | Record<string, unknown> }>)[0];
        const parsedResults =
            typeof row.raw_results === "string" ? JSON.parse(row.raw_results) : row.raw_results;
        const html = await generateHTML(parsedResults);

        // Update the results table with the generated HTML
        await conn.query("UPDATE results SET html = ? WHERE token = ? LIMIT 1", [html, token]);
        await conn.end?.();

        console.log("ai_worker_html: wrote HTML to DB for", token);

        // Spawn the next worker in the chain to generate the image
        spawnNextWorker(token);
    } catch (err) {
        console.error("ai_worker_html error:", err);
        process.exit(1);
    }
}

/**
 * Spawns ai_worker_image.ts as a detached child process using tsx.
 * The process is unref'd so this worker can exit independently.
 */
function spawnNextWorker(token: string) {
    try {
        const isProd = process.env.NODE_ENV === "production";
        const ext = isProd ? ".js" : ".ts";
        const wpth = path.join(__dirname, `ai_worker_image${ext}`);
        const cmd = isProd ? process.execPath : "npx";
        const args = isProd ? [wpth, token] : ["tsx", wpth, token];
        const child = spawn(cmd, args, {
            detached: true,
            stdio: "inherit",
        });
        child.unref();
        console.log("ai_worker_html: spawned ai_worker_image for", token);
    } catch (err) {
        console.error("ai_worker_html: failed to spawn ai_worker_image:", err);
    }
}

main();
