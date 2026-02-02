/**
 * =============================================================================
 * SAP AI Core Workshop - Task 4: Multimodal Inputs
 * =============================================================================
 *
 * This example demonstrates how to use multimodal capabilities to analyze
 * images with the AI model. We'll combine image analysis with structured
 * outputs to classify aircraft from images.
 *
 * LEARNING OBJECTIVES:
 * - Send images to the AI model (base64 encoding)
 * - Use multimodal message format (text + image)
 * - Combine image analysis with structured outputs
 * - Classify and extract information from images
 *
 * PREREQUISITES:
 * - Completed Tasks 1-3
 * - A vision-capable model deployed (e.g., gpt-5, gpt-4o)
 * - Test image in img/test_image.jpg
 *
 * RUN THIS EXAMPLE:
 * $ cds bind --exec -- node 4_MultimodalInputs.js
 *
 * =============================================================================
 */

// -----------------------------------------------------------------------------
// IMPORTS
// -----------------------------------------------------------------------------

import { OrchestrationClient } from "@sap-ai-sdk/orchestration";
import cds from "@sap/cds";
import { toJsonSchema } from "@langchain/core/utils/json_schema";
import { z } from "zod";

/**
 * Node.js built-in modules for file system operations.
 * We use these to read and encode the image file.
 */
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

// -----------------------------------------------------------------------------
// CONFIGURATION
// -----------------------------------------------------------------------------

const Logger = cds.log("4_MultimodalInputs");

/**
 * Get the directory path of the current module.
 * This is needed because we're using ES modules (import/export).
 */
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// -----------------------------------------------------------------------------
// IMAGE LOADING UTILITIES
// -----------------------------------------------------------------------------

/**
 * Load an image file and convert it to base64 format.
 *
 * MULTIMODAL IMAGE FORMATS:
 * The AI model accepts images in two formats:
 *
 * 1. Base64 Data URL:
 *    - Format: "data:image/jpeg;base64,<base64-encoded-data>"
 *    - Use for local files or dynamically generated images
 *    - Supported types: jpeg, png, gif, webp
 *
 * 2. HTTP URL:
 *    - Format: "https://example.com/image.jpg"
 *    - Use for publicly accessible images
 *    - Must be accessible from SAP AI Core
 *
 * @param {string} imagePath - Path to the image file
 * @returns {string} Base64 data URL
 */
function loadImageAsBase64(imagePath) {
  // Read the image file as a binary buffer
  const imageBuffer = readFileSync(imagePath);

  // Convert to base64 string
  const base64Image = imageBuffer.toString("base64");

  // Determine the MIME type based on file extension
  const extension = imagePath.toLowerCase().split(".").pop();
  const mimeTypes = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
  };
  const mimeType = mimeTypes[extension] || "image/jpeg";

  // Return as data URL
  return `data:${mimeType};base64,${base64Image}`;
}

// -----------------------------------------------------------------------------
// SCHEMA DEFINITION
// -----------------------------------------------------------------------------

/**
 * Define the schema for aircraft analysis results.
 * This combines image analysis with structured output.
 */
const AircraftAnalysisSchema = z
  .object({
    // Primary identification
    aircraftType: z
      .enum([
        "Commercial Airliner",
        "Military Aircraft",
        "Private/Business Jet",
        "Cargo Aircraft",
        "Helicopter",
        "General Aviation",
        "Experimental",
        "Unknown",
      ])
      .describe("The primary category of the aircraft"),

    manufacturer: z
      .string()
      .describe(
        "The manufacturer of the aircraft (e.g., Boeing, Airbus, Lockheed Martin)",
      ),

    model: z
      .string()
      .describe(
        "The specific model designation (e.g., 747-400, A320neo, F-16)",
      ),

    // Confidence and reasoning
    confidence: z
      .number()
      .describe("Confidence level of the identification from 0.0 to 1.0"),

    // Visual characteristics
    visualFeatures: z.object({
      engineCount: z.number().describe("Number of visible engines"),
      enginePlacement: z
        .enum([
          "wing-mounted",
          "fuselage-mounted",
          "tail-mounted",
          "mixed",
          "unknown",
        ])
        .describe("Where the engines are positioned"),
      wingConfiguration: z
        .enum([
          "low-wing",
          "high-wing",
          "mid-wing",
          "delta",
          "swept",
          "straight",
          "unknown",
        ])
        .describe("Wing position and configuration"),
      fuselageType: z
        .enum(["narrow-body", "wide-body", "regional", "fighter", "other"])
        .describe("Type of fuselage"),
      landingGear: z
        .enum(["retracted", "extended", "not-visible", "unknown"])
        .describe("State of landing gear if visible"),
    }),

    // Notable features identified
    distinctiveFeatures: z
      .array(z.string())
      .describe(
        "List of distinctive visual features that helped identify the aircraft",
      ),

    // Additional context
    possibleVariants: z
      .array(z.string())
      .describe("Other possible aircraft models this could be"),

    analysisNotes: z
      .string()
      .describe("Additional notes about the analysis and any limitations"),
  })
  .strict()
  .describe("Comprehensive aircraft analysis from image");

// -----------------------------------------------------------------------------
// MAIN EXECUTION
// -----------------------------------------------------------------------------

Logger.info("=== Task 4: Multimodal Image Analysis ===\n");

// Load the test image
const imagePath = join(__dirname, "img", "test_image.jpg");
Logger.info(`Loading image from: ${imagePath}`);

let imageBase64;
try {
  imageBase64 = loadImageAsBase64(imagePath);
  Logger.info("Image loaded successfully");
  Logger.info(`Image data URL length: ${imageBase64.length} characters\n`);
} catch (error) {
  Logger.error(`Failed to load image: ${error.message}`);
  Logger.info("Please ensure img/test_image.jpg exists");
  process.exit(1);
}

// -----------------------------------------------------------------------------
// MULTIMODAL CHAT COMPLETION
// -----------------------------------------------------------------------------

/**
 * Create the orchestration client for multimodal analysis.
 *
 * IMPORTANT: Not all models support vision/multimodal inputs.
 * Supported models include:
 * - gpt-5 (with vision)
 * - gpt-4o
 * - gpt-4o-mini
 * - gpt-4-turbo (with vision)
 *
 * Check your SAP AI Core deployment for available models.
 */
const multimodalClient = new OrchestrationClient({
  promptTemplating: {
    model: {
      name: "gpt-5",
    },
    prompt: {
      // Request structured output using our schema
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "aircraft_analysis",
          strict: true,
          schema: toJsonSchema(AircraftAnalysisSchema),
        },
      },
    },
  },
});

/**
 * Perform multimodal chat completion with image analysis.
 *
 * MULTIMODAL MESSAGE FORMAT:
 * Instead of a simple string content, we use an array of content parts:
 * - { type: "text", text: "..." } for text content
 * - { type: "image_url", image_url: { url: "..." } } for images
 *
 * You can include multiple images in a single message.
 */
Logger.info("Analyzing aircraft in image...\n");

const response = await multimodalClient.chatCompletion({
  messages: [
    // System message: Define the AI's role and expertise
    {
      role: "system",
      content: `You are an expert aviation analyst and aircraft spotter with extensive 
knowledge of commercial, military, and private aircraft. Your task is to analyze 
images of aircraft and provide detailed identification and analysis.

When analyzing an aircraft image:
1. First identify the general category (commercial, military, private, etc.)
2. Look for distinctive features (engine count, wing shape, livery, etc.)
3. Match these features to known aircraft models
4. Provide your confidence level based on image quality and visible features
5. Note any alternative possibilities if the identification is uncertain`,
    },
    // User message with multimodal content (text + image)
    {
      role: "user",
      content: [
        // Text part: The instruction
        {
          type: "text",
          text: `Please analyze this aircraft image and identify:
1. The type and category of aircraft
2. The manufacturer and model
3. Key visual features that support your identification
4. Your confidence level in the identification

Provide a comprehensive analysis.`,
        },
        // Image part: The aircraft image
        {
          type: "image_url",
          image_url: {
            url: imageBase64,
          },
        },
      ],
    },
  ],
});

// -----------------------------------------------------------------------------
// RESPONSE PROCESSING
// -----------------------------------------------------------------------------

/**
 * Parse and display the structured analysis results.
 */
const analysis = JSON.parse(response.getContent());

Logger.info("=".repeat(60));
Logger.info("AIRCRAFT ANALYSIS RESULTS");
Logger.info("=".repeat(60));

Logger.info(`\n📋 IDENTIFICATION:`);
Logger.info(`   Type:         ${analysis.aircraftType}`);
Logger.info(`   Manufacturer: ${analysis.manufacturer}`);
Logger.info(`   Model:        ${analysis.model}`);
Logger.info(`   Confidence:   ${(analysis.confidence * 100).toFixed(1)}%`);

Logger.info(`\n🔍 VISUAL FEATURES:`);
Logger.info(
  `   Engines:      ${analysis.visualFeatures.engineCount} (${analysis.visualFeatures.enginePlacement})`,
);
Logger.info(`   Wings:        ${analysis.visualFeatures.wingConfiguration}`);
Logger.info(`   Fuselage:     ${analysis.visualFeatures.fuselageType}`);
Logger.info(`   Landing Gear: ${analysis.visualFeatures.landingGear}`);

Logger.info(`\n✨ DISTINCTIVE FEATURES:`);
analysis.distinctiveFeatures.forEach((feature, index) => {
  Logger.info(`   ${index + 1}. ${feature}`);
});

if (analysis.possibleVariants.length > 0) {
  Logger.info(`\n🔄 POSSIBLE VARIANTS:`);
  analysis.possibleVariants.forEach((variant) => {
    Logger.info(`   - ${variant}`);
  });
}

Logger.info(`\n📝 ANALYSIS NOTES:`);
Logger.info(`   ${analysis.analysisNotes}`);

// Output raw JSON for reference
Logger.info("\n" + "=".repeat(60));
Logger.info("RAW JSON OUTPUT:");
Logger.info("=".repeat(60));
Logger.info(JSON.stringify(analysis, null, 2));

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------

Logger.info("\n" + "=".repeat(80));
Logger.info(`
MULTIMODAL INPUTS SUMMARY:

1. IMAGE FORMATS:
   - Base64 Data URL: "data:image/jpeg;base64,..."
   - HTTP URL: "https://example.com/image.jpg"
   - Supported types: JPEG, PNG, GIF, WebP

2. MESSAGE FORMAT:
   content: [
     { type: "text", text: "Your question" },
     { type: "image_url", image_url: { url: "..." } }
   ]

3. BEST PRACTICES:
   - Use vision-capable models (gpt-5, gpt-4o)
   - Optimize image size for faster processing
   - Provide clear instructions in the text prompt
   - Combine with structured outputs for consistent results

4. USE CASES:
   - Object detection and classification
   - Document analysis (OCR)
   - Visual inspection and quality control
   - Image-based data extraction
   - Chart and diagram interpretation
`);
