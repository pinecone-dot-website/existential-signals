import {
    S3, PutObjectCommand,
    S3Client,
    S3ServiceException,
} from "@aws-sdk/client-s3";
import fs from "fs/promises";
import path from "path";

function s3Client() {
    const s3Client = new S3({
        forcePathStyle: false, // Configures to use subdomain/virtual calling format.
        endpoint: "https://nyc3.digitaloceanspaces.com",
        region: "us-east-1",
        credentials: {
            accessKeyId: process.env.SPACES_KEY,
            secretAccessKey: process.env.SPACES_SECRET
        }
    });

    return s3Client
}

async function uploadToS3(bucket, key, body, contentType) {
    const s3Client = s3Client();

    const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body, //await readFile(filePath),
    });

    try {
        const response = await s3Client.send(command);
        console.log("s3Client upload response:", response);
    } catch (caught) {
        if (
            caught instanceof S3ServiceException &&
            caught.name === "EntityTooLarge"
        ) {
            console.error(
                `Error from S3 while uploading object to ${bucketName}. \
The object was too large. To upload objects larger than 5GB, use the S3 console (160GB max) \
or the multipart upload API (5TB max).`,
            );
        } else if (caught instanceof S3ServiceException) {
            console.error(
                `Error from S3 while uploading object to ${bucketName}.  ${caught.name}: ${caught.message}`,
            );
        } else {
            throw caught;
        }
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

async function handleRawSubmission(request_body) {
    console.log("\n--- Typeform submission ---");
    // console.log("request_body",request_body");
    const connection = await getDbConnection();
    await connection.query(
        "INSERT INTO incoming (result_raw, received_at) VALUES (?, NOW())",
        [JSON.stringify(request_body)]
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
            user: process.env.MARIADB_USER || process.env.MYSQL_USER || process.env.MARIADB_USER || undefined,
            password: process.env.MARIADB_PASSWORD || process.env.MYSQL_PASSWORD || undefined,
            database: process.env.MARIADB_DATABASE || process.env.MYSQL_DATABASE || undefined,
            port: process.env.MARIADB_PORT ? Number(process.env.MARIADB_PORT) : process.env.MYSQL_PORT ? Number(process.env.MYSQL_PORT) : undefined,
        });
        return conn;
    } catch (err) {
        console.warn("getDbConnection: 'mariadb' driver not available or connection failed, trying mysql2 -", err?.message);
        try {
            const mysql = await import("mysql2/promise");
            const conn = await mysql.createConnection({
                host: process.env.MYSQL_HOST || process.env.MARIADB_HOST || undefined,
                user: process.env.MYSQL_USER || process.env.MARIADB_USER || undefined,
                password: process.env.MYSQL_PASSWORD || process.env.MARIADB_PASSWORD || undefined,
                database: process.env.MYSQL_DATABASE || process.env.MARIADB_DATABASE || undefined,
                port: process.env.MYSQL_PORT ? Number(process.env.MYSQL_PORT) : process.env.MARIADB_PORT ? Number(process.env.MARIADB_PORT) : undefined,
            });
            return conn;
        } catch (err2) {
            console.warn("getDbConnection: mysql2 not available or connection failed, falling back to file storage -", err2?.message);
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

export { extractAnswers, handleRawSubmission, getDbConnection };