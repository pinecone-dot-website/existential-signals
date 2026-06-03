/**
 * Credit canary for Pollinations.ai.
 *
 * Pollinations exposes no balance/usage endpoint (auth.pollinations.ai is gone,
 * gen.pollinations.ai 404s on /usage, /credits, /account). The only programmatic
 * signal for "do we have pollen left" is to make a real, minimal request and read
 * the status: 200 = funded, 402/quota error = empty.
 *
 * This fires one tiny text call (claude) and one tiny image call (z-image-turbo),
 * mirroring the two capabilities the app actually depends on, and prints a verdict.
 *
 * Usage: yarn check:credits   (loads .env automatically)
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env if POLLINATIONS_API_KEY isn't already in the environment.
if (!process.env.POLLINATIONS_API_KEY) {
    const envPath = path.join(__dirname, "..", ".env");
    if (fs.existsSync(envPath)) {
        for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
            const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
            if (m && !process.env[m[1]]) {
                process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
            }
        }
    }
}

const POLLINATIONS_BASE = "https://gen.pollinations.ai";
const POLLINATIONS_KEY = process.env.POLLINATIONS_API_KEY;

// Status codes / message fragments that mean "out of pollen", not "broken".
const QUOTA_STATUSES = new Set([402, 429]);
const QUOTA_HINTS = ["insufficient", "quota", "pollen", "balance", "payment", "credit"];

function looksLikeQuota(status: number, body: string): boolean {
    if (QUOTA_STATUSES.has(status)) return true;
    const lower = body.toLowerCase();
    return QUOTA_HINTS.some((h) => lower.includes(h));
}

interface ProbeResult {
    label: string;
    ok: boolean;
    quota: boolean;
    status: number;
    detail: string;
}

async function probeText(): Promise<ProbeResult> {
    const label = "text  (claude)";
    try {
        const resp = await fetch(`${POLLINATIONS_BASE}/v1/chat/completions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(POLLINATIONS_KEY ? { Authorization: `Bearer ${POLLINATIONS_KEY}` } : {}),
            },
            body: JSON.stringify({
                model: "claude",
                max_tokens: 4,
                messages: [{ role: "user", content: "ok" }],
            }),
            signal: AbortSignal.timeout(30000),
        });
        const body = await resp.text();
        if (resp.ok) {
            return { label, ok: true, quota: false, status: resp.status, detail: "200 OK" };
        }
        return {
            label,
            ok: false,
            quota: looksLikeQuota(resp.status, body),
            status: resp.status,
            detail: body.slice(0, 200),
        };
    } catch (err) {
        return { label, ok: false, quota: false, status: 0, detail: String(err) };
    }
}

async function probeImage(): Promise<ProbeResult> {
    const label = "image (z-image-turbo)";
    const params = new URLSearchParams({ model: "z-image-turbo", width: "256", height: "256" });
    try {
        const resp = await fetch(
            `${POLLINATIONS_BASE}/image/${encodeURIComponent("a small red circle")}?${params}`,
            {
                headers: POLLINATIONS_KEY ? { Authorization: `Bearer ${POLLINATIONS_KEY}` } : {},
                signal: AbortSignal.timeout(60000),
            },
        );
        if (resp.ok) {
            const type = resp.headers.get("content-type") ?? "";
            const bytes = (await resp.arrayBuffer()).byteLength;
            return {
                label,
                ok: type.startsWith("image/"),
                quota: false,
                status: resp.status,
                detail: `200 OK, ${type}, ${bytes} bytes`,
            };
        }
        const body = await resp.text();
        return {
            label,
            ok: false,
            quota: looksLikeQuota(resp.status, body),
            status: resp.status,
            detail: body.slice(0, 200),
        };
    } catch (err) {
        return { label, ok: false, quota: false, status: 0, detail: String(err) };
    }
}

async function main(): Promise<void> {
    if (!POLLINATIONS_KEY) {
        console.error("✗ POLLINATIONS_API_KEY is not set (.env not found or missing the key).");
        process.exit(2);
    }

    console.log("Pollinations credit canary — firing two minimal calls...\n");
    const [text, image] = await Promise.all([probeText(), probeImage()]);

    let allOk = true;
    let anyQuota = false;
    for (const r of [text, image]) {
        const mark = r.ok ? "✓" : "✗";
        console.log(`${mark} ${r.label.padEnd(22)} ${r.detail}`);
        if (!r.ok) allOk = false;
        if (r.quota) anyQuota = true;
    }

    console.log("");
    if (allOk) {
        console.log("✅ Funded — both capabilities responded. There's pollen in the tank.");
        console.log("   (No balance endpoint exists; check pollinations.ai for the exact amount.)");
        process.exit(0);
    }
    if (anyQuota) {
        console.log("🛑 Out of pollen — a call was rejected with a quota/payment error. Refill at pollinations.ai.");
        process.exit(1);
    }
    console.log("⚠️  A call failed, but it doesn't look like a credit problem (network/model/API issue). See details above.");
    process.exit(1);
}

main();
