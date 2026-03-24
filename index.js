import { GoogleGenAI } from "@google/genai";
import fs from "node:fs";

// 1. Initialize API with your Key
const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_STUDIO_API_KEY });

// Define the two types of models we'll need
const textModel = ai.getGenerativeModel({ model: "gemini-1.5-flash" }); // Fast and cheap for analysis
const imageModel = ai.getGenerativeModel({
  model: "gemini-3.1-flash-image-preview",
}); // High quality for generation

// Helper function: Convert image file to base64 format for API input
function fileToGenerativePart(path, mimeType) {
  return {
    inlineData: {
      data: fs.readFileSync(path).toString("base64"),
      mimeType,
    },
  };
}

// ------------------------------------------------------------------
// STEP 1 & 2: Analyze Image and Plan Shot-List
// ------------------------------------------------------------------
async function analyzeProductAndPlanShots(imagePath) {
  const imagePart = fileToGenerativePart(imagePath, "image/png");

  // We are creating a prompt to ask Gemini to be both an analyst and a creative director.
  const prompt = `
    Task: Analyze this product image in detail.
    Subject: Identify the product type, colors, textures, and number of items. (E.g., Two monster trucks, one red with mud splatter, one bright green with mud, both with suspension).

    Then, based on that analysis, generate exactly three (3) distinct, industry-standard product photography prompts to showcase these specific items.
    Focus on creating high-quality, professional shots.
    Structure the response as a valid JSON array of strings, like this:
    ["Prompt 1: Descriptive text...", "Prompt 2: Descriptive text...", "Prompt 3: Descriptive text..."]

    Common shots that work best:
    1. 'Hero Shot': Clean, front-view, soft studio lighting, single color background.
    2. 'Action Shot': The products in dynamic action (racing, mud splatter).
    3. 'Lifestyle Shot': Integrated into a real-world environment (e.g., on rugged rocks outdoors).
    4. 'Macro/Texture Shot': Very close up on unique details.
    `;

  console.log("Analyzing product image and planning shots...");
  try {
    const result = await textModel.generateContent([
      imagePart,
      { text: prompt },
    ]);
    const responseText = result.response.text();

    // Clean up the response to ensure it's valid JSON (remove any code-block markers like ```json)
    const jsonString = responseText.replace(/```json|```/g, "").trim();

    const shotPlan = JSON.parse(jsonString);
    console.log("------------------------------------------");
    console.log("SHOT PLAN GENERATED:");
    shotPlan.forEach((s, i) => console.log(`${i + 1}. ${s}`));
    console.log("------------------------------------------");
    return shotPlan;
  } catch (error) {
    console.error("Error analyzing image/generating plan:", error);
    return null;
  }
}

// ------------------------------------------------------------------
// STEP 3: Execute and Save the Staged Images
// ------------------------------------------------------------------
async function executeShotPlan(imagePath, shotPlan) {
  if (!shotPlan || shotPlan.length === 0) return;

  // Crucial: Create the visual reference point again
  const product_image_parts = [
    fileToGenerativePart(imagePath, "image/png"), // The specific products to match
  ];

  for (let i = 0; i < shotPlan.length; i++) {
    const currentPrompt = shotPlan[i];
    console.log(`\nStarting Generation [${i + 1}/3]: ${currentPrompt}`);

    try {
      const response = await imageModel.generateContent(
        [
          ...product_image_parts, // The specific visual context
          { text: currentPrompt }, // The creative direction
        ],
        {
          config: {
            responseModalities: ["IMAGE"],
            imageConfig: {
              aspectRatio: "16:9",
              // For testing: Lower tokens and faster generation
              imageSize: "1K", // 1K (1024px) is great for testing
              quality: "FAST", // Specific 2026 setting for low-cost, fast drafts
            },
          },
        },
      );

      // Handle and Save the result
      const parts = response.candidates[0].content.parts;
      if (parts[0] && parts[0].inlineData) {
        const imageData = parts[0].inlineData.data;
        const buffer = Buffer.from(imageData, "base64");
        const filename = `shot_${i + 1}_draft.png`;
        fs.writeFileSync(filename, buffer);
        console.log(`✅ Success: Saved as ${filename}`);
      }
    } catch (error) {
      console.error(`Error generating shot ${i + 1}:`, error);
    }
  }
  console.log("\nWorkflow Complete.");
}

// ------------------------------------------------------------------
// MAIN FUNCTION: Run the entire loop
// ------------------------------------------------------------------
async function runFullWorkflow() {
  const sourceImage = "toy_car.png";

  // Step 1: Analysis and Planning
  const plannedShots = await analyzeProductAndPlanShots(sourceImage);

  // Step 2: Generation Execution
  if (plannedShots) {
    await executeShotPlan(sourceImage, plannedShots);
  }
}

runFullWorkflow();
