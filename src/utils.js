import { S3, PutObjectCommand, S3ServiceException } from "@aws-sdk/client-s3";
import fs from "fs/promises";
import path from "path";

/**
 * Creates an S3 client configured for DigitalOcean Spaces.
 * Requires SPACES_KEY and SPACES_SECRET environment variables.
 */
function createS3Client() {
    return new S3({
        forcePathStyle: false,
        endpoint: process.env.SPACES_ENDPOINT || "https://sfo3.digitaloceanspaces.com",
        region: "us-east-1", // Required by AWS SDK, but DO ignores it
        credentials: {
            accessKeyId: process.env.SPACES_KEY,
            secretAccessKey: process.env.SPACES_SECRET,
        },
    });
}

/**
 * Uploads a file to DigitalOcean Spaces and returns the public URL.
 * @param {string} key - The object key (path/filename in bucket)
 * @param {Buffer|string} body - The file contents
 * @param {string} contentType - MIME type (e.g., "image/png")
 * @returns {string} The public URL of the uploaded file
 */
async function uploadToSpaces(key, body, contentType) {
    const client = createS3Client();
    const bucket = process.env.SPACES_BUCKET || "pinecone-spaces";

    const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        ACL: "public-read",
    });

    try {
        await client.send(command);
        const endpoint = process.env.SPACES_ENDPOINT || "https://sfo3.digitaloceanspaces.com";
        const url = `${endpoint.replace("https://", `https://${bucket}.`)}/${key}`;
        console.log("uploadToSpaces: uploaded to", url);
        return url;
    } catch (err) {
        if (err instanceof S3ServiceException) {
            console.error(`uploadToSpaces error: ${err.name}: ${err.message}`);
        }
        throw err;
    }
}

function extractAnswers(payload) {
    const fr = payload?.form_response;
    const answers = fr?.answers ?? [];
    const definition = fr?.definition;

    // Build map: field.id -> field.title
    const idToTitle = new Map();
    if (definition?.fields) {
        for (const f of definition.fields) {
            idToTitle.set(f.id, f.title);
        }
    }

    const qaPairs = new Map();

    for (const a of answers) {
        const title = idToTitle.get(a.field?.id);
        if (!title) continue;

        // Typeform answers can be different shapes; normalize to a display string
        let val = null;
        if (a.type === "choice") val = a.choice?.label;
        else if (a.type === "choices") val = a.choices?.labels?.join(", ");
        else if (a.type === "text") val = a.text;
        else if (a.type === "number") val = String(a.number);
        else if (a.type === "boolean") val = String(a.boolean);
        else if (a.type === "date") val = a.date;
        else if (a.type === "email") val = a.email;
        else if (a.type === "phone_number") val = a.phone_number;
        else if (a.type === "url") val = a.url;
        else if (a.type === "opinion_scale") val = String(a.opinion_scale);
        else if (a.type === "rating") val = String(a.rating);

        if (val !== null) {
            qaPairs.set(title, val);
        }
    }

    console.log("extractAnswers", { token: fr?.token, submitted_at: fr?.submitted_at, qaPairs });

    return {
        token: fr?.token,
        submitted_at: fr?.submitted_at,
        qaPairs,
    };
}

async function handleRawSubmission(request_body, token = null) {
    console.log("\n--- Submission ---", token);
    const connection = await getDbConnection();
    await connection.query(
        "INSERT INTO incoming (token, result_raw, received_at) VALUES (?, ?, NOW())",
        [token, JSON.stringify(request_body)],
    );
    await connection.end();

    return request_body;
}

async function getDbConnection() {
    // Prefer MariaDB driver, fall back to mysql2, then to file-based storage.
    try {
        const mariadb = await import("mariadb");
        const conn = await mariadb.createConnection({
            host: process.env.MARIADB_HOST || process.env.MYSQL_HOST || undefined,
            user:
                process.env.MARIADB_USER ||
                process.env.MYSQL_USER ||
                process.env.MARIADB_USER ||
                undefined,
            password: process.env.MARIADB_PASSWORD || process.env.MYSQL_PASSWORD || undefined,
            database: process.env.MARIADB_DATABASE || process.env.MYSQL_DATABASE || undefined,
            port: process.env.MARIADB_PORT
                ? Number(process.env.MARIADB_PORT)
                : process.env.MYSQL_PORT
                  ? Number(process.env.MYSQL_PORT)
                  : undefined,
        });
        return conn;
    } catch (err) {
        console.warn(
            "getDbConnection: 'mariadb' driver not available or connection failed, trying mysql2 -",
            err?.message,
        );
        try {
            const mysql = await import("mysql2/promise");
            const conn = await mysql.createConnection({
                host: process.env.MYSQL_HOST || process.env.MARIADB_HOST || undefined,
                user: process.env.MYSQL_USER || process.env.MARIADB_USER || undefined,
                password: process.env.MYSQL_PASSWORD || process.env.MARIADB_PASSWORD || undefined,
                database: process.env.MYSQL_DATABASE || process.env.MARIADB_DATABASE || undefined,
                port: process.env.MYSQL_PORT
                    ? Number(process.env.MYSQL_PORT)
                    : process.env.MARIADB_PORT
                      ? Number(process.env.MARIADB_PORT)
                      : undefined,
            });
            return conn;
        } catch (err2) {
            console.warn(
                "getDbConnection: mysql2 not available or connection failed, falling back to file storage -",
                err2?.message,
            );
        }
    }

    // Fallback: file-based mock connection that appends JSONL to ./data/incoming.jsonl
    const dataDir = path.resolve(process.cwd(), "data");
    await fs.mkdir(dataDir, { recursive: true });
    const file = path.join(dataDir, "incoming.jsonl");

    return {
        query: async (sql, params) => {
            const entry = {
                received_at: new Date().toISOString(),
                sql: String(sql),
                params,
            };
            await fs.appendFile(file, JSON.stringify(entry) + "\n", "utf8");
            return [{ affectedRows: 1 }, null];
        },
        end: async () => {
            return;
        },
    };
}

export { extractAnswers, handleRawSubmission, getDbConnection, uploadToSpaces };
