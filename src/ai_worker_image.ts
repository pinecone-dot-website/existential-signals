/**
 * AI Worker: Image Generation (Step 3 of 3)
 *
 * This worker is spawned by ai_worker_html.ts after HTML is stored.
 * It retrieves the raw_results from the database, generates a mid-century folk-art
 * style illustration via Pollinations.ai, uploads it to DigitalOcean
 * Spaces, and stores the public URL in the results table.
 *
 * Usage: tsx ai_worker_image.ts <token>
 */

import { generateImage } from "./ai.js";
import { getDbConnection, uploadToSpaces } from "./utils.js";
import { ExistentialResults } from "./types.js";

async function main() {
    try {
        const token = process.argv[2];
        if (!token) {
            console.error("ai_worker_image: missing token arg");
            process.exit(1);
        }

        console.log("ai_worker_image: starting AI work for", token);

        const conn = await getDbConnection();

        // Fetch the raw_results from the results table to extract summary for image generation
        const sql = "SELECT raw_results FROM results WHERE token = ? LIMIT 1";
        const res = await conn.query(sql, [token]);
        const rows = Array.isArray(res) && Array.isArray(res[0]) ? res[0] : res;

        if (!rows || (rows as Array<unknown>).length === 0) {
            await conn.end?.();
            throw new Error("No matching results found in DB for token: " + token);
        }

        // Generate the illustration using the summary from raw_results
        const row = (rows as Array<{ raw_results: string | ExistentialResults }>)[0];
        const rawResults =
            typeof row.raw_results === "string" ? JSON.parse(row.raw_results) : row.raw_results;
        const summary = `${rawResults.archetype_name}: ${rawResults.archetype_description}`;
        const imageData = await generateImage(summary);

        if (!imageData || !imageData.base64) {
            await conn.end?.();
            throw new Error("Image generation returned null for token: " + token);
        }

        // Convert base64 to Buffer and upload to DigitalOcean Spaces
        const imageBuffer = Buffer.from(imageData.base64, "base64");
        const key = `existential/${token}.png`;
        const imageUrl = await uploadToSpaces(key, imageBuffer, "image/png");

        // Update the results table with the image URL and compacted prompt
        await conn.query("UPDATE results SET image = ?, imageprompt = ? WHERE token = ?", [
            imageUrl,
            imageData.prompt,
            token,
        ]);
        await conn.end?.();

        console.log("ai_worker_image: uploaded image and saved URL for", token);
    } catch (err) {
        console.error("ai_worker_image error:", err);
        process.exit(1);
    }
}

main();
