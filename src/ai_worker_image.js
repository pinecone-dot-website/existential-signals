import { generateImageOpenAI } from "./ai.js";
import { getDbConnection } from "./utils.js";

async function main() {
    try {
        const token = process.argv[2];

        const conn = await getDbConnection();

        const sql = "SELECT html FROM results WHERE token = ? LIMIT 1";
        const res = await conn.query(sql, [token]);
        const rows = Array.isArray(res) && Array.isArray(res[0]) ? res[0] : res;

        if (!rows || rows.length === 0) {
            await conn.end?.();
            throw new Error("No matching submission found in DB for token: " + token);
        }

        const row = rows[0];
        const image = await generateImageOpenAI(row.html);

        //  // Reopen the database connection
        // const newConn = await getDbConnection();

        // // Update results table with image
        await conn.query(
            "UPDATE results SET image = ? WHERE token = ?",
            [image, token]
        );

        await conn.end?.();
        // console.log("ai_worker_image: wrote results to DB for", token);
    } catch (err) {
        console.error("ai_worker_image error:", err);
        process.exit(1);
    }
}

main();