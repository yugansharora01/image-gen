import { GoogleGenAI } from "@google/genai";
import fs from "node:fs";

// Initialize with your API Key
const ai = new GoogleGenAI({
  apiKey: process.env.GOOGLE_STUDIO_API_KEY,
});

async function generateImage() {
  const prompt =
    "A futuristic cyberpunk city at sunset, 4k resolution, cinematic lighting";

  try {
    const response = await ai.generateContent({
      model: "gemini-3.1-flash-image-preview",
      contents: prompt,
      config: {
        // Explicitly ask for image output
        responseModalities: ["IMAGE"],
        imageConfig: {
          aspectRatio: "16:9",
          imageSize: "1K", // Options: 1K, 2K, 4K
        },
      },
    });

    // Handle the response parts
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        const imageData = part.inlineData.data;
        const buffer = Buffer.from(imageData, "base64");

        // Save the image locally
        fs.writeFileSync("generated_city.png", buffer);
        console.log("Image saved as generated_city.png");
      }
    }
  } catch (error) {
    console.error("Error generating image:", error);
  }
}

generateImage();
