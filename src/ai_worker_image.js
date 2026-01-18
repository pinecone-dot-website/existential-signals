/**
 * AI Worker: Image Generation (Step 3 of 3)
 *
 * This worker is spawned by ai_worker_html.js after HTML is stored.
 * It retrieves the HTML from the database, generates a mid-century folk-art
 * style illustration via OpenAI's image generation, and stores the base64
 * image data in the results table. This is the final step in the pipeline.
 *
 * Usage: node ai_worker_image.js <token>
 */

import { generateImageOpenAI } from "./ai.js";
import { getDbConnection } from "./utils.js";

async function main() {
    try {
        const token = process.argv[2];
        if (!token) {
            console.error("ai_worker_image: missing token arg");
            process.exit(1);
        }

        console.log("ai_worker_image: starting AI work for", token);

        const conn = await getDbConnection();

        // Fetch the HTML from the results table to use as context for image generation
        const sql = "SELECT html FROM results WHERE token = ? LIMIT 1";
        const res = await conn.query(sql, [token]);
        const rows = Array.isArray(res) && Array.isArray(res[0]) ? res[0] : res;

        if (!rows || rows.length === 0) {
            await conn.end?.();
            throw new Error("No matching results found in DB for token: " + token);
        }

        // Generate the illustration via OpenAI image generation
        const row = rows[0];
        const image = await generateImageOpenAI(row.html);

        // Update the results table with the base64 image data
        await conn.query(
            "UPDATE results SET image = ? WHERE token = ?",
            [image, token]
        );
        await conn.end?.();

        console.log("ai_worker_image: wrote image to DB for", token);

    } catch (err) {
        console.error("ai_worker_image error:", err);
        process.exit(1);
    }
}

main();
