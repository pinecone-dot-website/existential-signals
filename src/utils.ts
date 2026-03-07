import { S3, PutObjectCommand, S3ServiceException } from "@aws-sdk/client-s3";
import fs from "fs/promises";
import path from "path";
import { DbConnection, SubmissionPayload } from "./types.js";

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
            // @ts-ignore SPACES_KEY and SPACES_SECRET must be present in production
            accessKeyId: process.env.SPACES_KEY!,
            // @ts-ignore SPACES_SECRET must be present in production
            secretAccessKey: process.env.SPACES_SECRET!,
        },
    });
}

/**
 * Uploads a file to DigitalOcean Spaces and returns the public URL.
 * @param key - The object key (path/filename in bucket)
 * @param body - The file contents
 * @param contentType - MIME type (e.g., "image/png")
 * @returns The public URL of the uploaded file
 */
async function uploadToSpaces(
    key: string,
    body: Buffer | string,
    contentType: string,
): Promise<string> {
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

/**
 * Store a raw submission in the database.
 * @param request_body - The submission payload
 * @param token - Unique submission token
 * @returns The stored payload
 */
async function handleRawSubmission(
    request_body: SubmissionPayload,
    token: string | null = null,
): Promise<SubmissionPayload> {
    console.log("\n--- Submission ---", token);
    const connection = await getDbConnection();
    await connection.query(
        "INSERT INTO incoming (token, result_raw, received_at) VALUES (?, ?, NOW())",
        [token, JSON.stringify(request_body)],
    );
    await connection.end?.();

    return request_body;
}

/**
 * Get a database connection with fallback chain:
 * 1. MariaDB (preferred)
 * 2. MySQL2/promise
 * 3. File-based fallback (appends to incoming.jsonl)
 * @returns Database connection object
 */
async function getDbConnection(): Promise<DbConnection> {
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
            (err as Error)?.message,
        );
        try {
            // @ts-ignore mysql2 types may not be available
            const mysql = await import("mysql2/promise");
            const conn = await (mysql as { createConnection: Function }).createConnection({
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
                (err2 as Error)?.message,
            );
        }
    }

    // Fallback: file-based mock connection that appends JSONL to ./data/incoming.jsonl
    const dataDir = path.resolve(process.cwd(), "data");
    await fs.mkdir(dataDir, { recursive: true });
    const file = path.join(dataDir, "incoming.jsonl");

    return {
        query: async (sql: string, params?: unknown[]) => {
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

export { handleRawSubmission, getDbConnection, uploadToSpaces };
