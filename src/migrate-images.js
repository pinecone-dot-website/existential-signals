/**
 * Migration script: Move images from database blobs to DigitalOcean Spaces
 *
 * Usage: node src/migrate-images.js
 */

import { getDbConnection, uploadToSpaces } from "./utils.js";

async function main() {
    console.log("Starting image migration to Spaces...\n");

    const conn = await getDbConnection();

    // Get all records with blob images (not URLs)
    const sql = "SELECT token, image FROM results WHERE image IS NOT NULL";
    const res = await conn.query(sql);
    const rows = Array.isArray(res) && Array.isArray(res[0]) ? res[0] : res;

    let migrated = 0;
    let skipped = 0;
    let failed = 0;

    for (const row of rows) {
        let image = row.image;

        // Convert Buffer to string if needed
        if (Buffer.isBuffer(image)) {
            image = image.toString("utf8");
        }

        // Skip if already a URL
        if (image.startsWith("http")) {
            console.log(`SKIP: ${row.token} (already migrated)`);
            skipped++;
            continue;
        }

        console.log(`MIGRATING: ${row.token}...`);

        try {
            // Convert base64 to Buffer and upload
            const imageBuffer = Buffer.from(image, "base64");
            const key = `existential/${row.token}.png`;
            const imageUrl = await uploadToSpaces(key, imageBuffer, "image/png");

            // Update database with URL
            await conn.query("UPDATE results SET image = ? WHERE token = ?", [imageUrl, row.token]);

            console.log(`  -> ${imageUrl}`);
            migrated++;
        } catch (err) {
            console.error(`  FAILED: ${err.message}`);
            failed++;
        }
    }

    await conn.end?.();

    console.log("\n--- Migration Complete ---");
    console.log(`Migrated: ${migrated}`);
    console.log(`Skipped:  ${skipped}`);
    console.log(`Failed:   ${failed}`);
}

main().catch((err) => {
    console.error("Migration error:", err);
    process.exit(1);
});
