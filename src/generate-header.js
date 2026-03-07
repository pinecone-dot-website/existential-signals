import OpenAI from "openai";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", "data");
const imgDir = path.join(__dirname, "..", "client", "public");

const promptHeader = fs.readFileSync(path.join(dataDir, "prompt-header.txt"), "utf8");

const openai = new OpenAI();

async function generateHeaderImage() {
    console.log("Generating header image...");

    const response = await openai.responses.create({
        model: "gpt-5",
        input: promptHeader,
        tools: [
            {
                type: "image_generation",
                size: "1536x1024", // landscape
                output_format: "webp",
                quality: "medium",
                background: "opaque",
            },
        ],
    });

    const imageData = response.output
        .filter((output) => output.type === "image_generation_call")
        .map((output) => output.result);

    if (imageData.length > 0) {
        const base64Data = imageData[0];
        const buffer = Buffer.from(base64Data, "base64");
        const outputPath = path.join(imgDir, "header.webp");
        fs.writeFileSync(outputPath, buffer);
        console.log(`Header image saved to: ${outputPath}`);
        return outputPath;
    }

    console.log("No image data returned");
    return null;
}

generateHeaderImage().catch(console.error);
