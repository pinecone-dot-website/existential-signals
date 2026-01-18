import { generateHTMLOpenAI } from "./ai.js";
import { getDbConnection } from "./utils.js";
import { spawn } from "child_process";

async function main() {
    const token = process.argv[2];
    if (!token) {
        console.error("ai_worker_html: missing token arg");
        process.exit(1);
    }

    console.log("ai_worker_html: starting AI work for", token);

    const conn = await getDbConnection();

    const sql = "SELECT raw_results FROM results WHERE token = ? LIMIT 1";
    const res = await conn.query(sql, [token]);
    const rows = Array.isArray(res) && Array.isArray(res[0]) ? res[0] : res;

    if (!rows || rows.length === 0) {
        await conn.end?.();
        throw new Error("No matching submission found in DB for token: " + token);
    }

    const row = rows[0];

    // generate HTML from raw results
    const html = await generateHTMLOpenAI(row.raw_results);

    // Write HTML to results table
    await conn.query(
        "UPDATE results SET html = ? WHERE token = ? LIMIT 1",
        [html, token]
    );
    await conn.end?.();

    // Spawn AI worker in detached process to create image
    try {
        const workerPath = new URL("./ai_worker_image.js", import.meta.url).pathname;
        const child = spawn(process.execPath, [workerPath, token], {
            detached: true,
            stdio: "inherit",
        });
        child.unref();
        console.log("Spawned ai_worker_image for", token);
    } catch (err) {
        console.error("Failed to spawn ai_worker_image:", err);
    }
}

main();