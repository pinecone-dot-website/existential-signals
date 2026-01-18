/**
 * AI Worker: Image Generation (Step 3 of 3)
 *
 * This worker is spawned by ai_worker_html.js after HTML is stored.
 * It retrieves the HTML from the database, generates a mid-century folk-art
 * style illustration via OpenAI's image generation, uploads it to DigitalOcean
 * Spaces, and stores the public URL in the results table.
 *
 * Usage: node ai_worker_image.js <token>
 */

import { generateImageOpenAI } from "./ai.js";
import { getDbConnection, uploadToSpaces } from "./utils.js";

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

        // Generate the illustration via OpenAI image generation (returns base64)
        const row = rows[0];
        const base64Image = await generateImageOpenAI(row.html);

        if (!base64Image) {
            await conn.end?.();
            throw new Error("Image generation returned null for token: " + token);
        }

        // Convert base64 to Buffer and upload to DigitalOcean Spaces
        const imageBuffer = Buffer.from(base64Image, "base64");
        const key = `existential/${token}.png`;
        const imageUrl = await uploadToSpaces(key, imageBuffer, "image/png");

        // Update the results table with the image URL
        await conn.query(
            "UPDATE results SET image = ? WHERE token = ?",
            [imageUrl, token]
        );
        await conn.end?.();

        console.log("ai_worker_image: uploaded image and saved URL for", token);

    } catch (err) {
        console.error("ai_worker_image error:", err);
        process.exit(1);
    }
}

main();
