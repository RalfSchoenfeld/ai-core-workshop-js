/**
 * =============================================================================
 * SAP AI Core Workshop - Task 5: Handle Documents (PDF Extraction)
 * =============================================================================
 *
 * This example demonstrates two approaches for extracting information from PDF
 * documents using AI models:
 *
 * 1. DIRECT PDF (Gemini): Send the PDF directly as a base64-encoded data URL
 *    - Only Gemini models support this approach
 *
 * 2. PDF-TO-IMAGE (GPT-5): Convert PDF pages to images first, then send images
 *    - Required for models that don't support PDFs directly (GPT, Claude, etc.)
 *    - Uses the pdf-to-img library for conversion
 *
 * IMPORTANT - REQUEST SIZE CONSIDERATIONS:
 * - Base64 encoding increases file size by ~33%
 * - Large PDFs or high-resolution images can exceed API limits
 * - Consider limiting the number of pages for large documents
 * - Typical limits: 20MB per request, but varies by model/provider
 * - For very large documents, consider chunking or summarizing
 *
 * LEARNING OBJECTIVES:
 * - Load and process PDF documents for AI analysis
 * - Send PDFs directly to models that support it (Gemini)
 * - Convert PDFs to images for models that require it (GPT-5, Claude)
 * - Extract structured information from technical documentation
 *
 * PREREQUISITES:
 * - Completed Tasks 1-4
 * - PDF file in img/AC_A340_20260212.pdf
 * - For image conversion: npm install pdf-to-img
 *
 * RUN THIS EXAMPLE:
 * $ cds bind --exec -- node 5_HandleDocuments.js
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
 */
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

// -----------------------------------------------------------------------------
// CONFIGURATION
// -----------------------------------------------------------------------------

const Logger = cds.log("5_HandleDocuments");

/**
 * Get the directory path of the current module.
 */
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// -----------------------------------------------------------------------------
// DOCUMENT LOADING UTILITIES
// -----------------------------------------------------------------------------

/**
 * Load a PDF file and convert it to base64 format.
 *
 * NOTE: Base64 encoding increases the file size by approximately 33%.
 * A 10MB PDF becomes ~13.3MB when base64 encoded.
 * Consider this when working with large documents to avoid exceeding API limits.
 *
 * @param {string} pdfPath - Path to the PDF file
 * @returns {string} Base64 data URL for the PDF
 */
function loadPdfAsBase64(pdfPath) {
  const pdfBuffer = readFileSync(pdfPath);
  const base64Pdf = pdfBuffer.toString("base64");
  return `data:application/pdf;base64,${base64Pdf}`;
}

/**
 * Convert PDF pages to base64 images using pdf-to-img.
 *
 * This approach is required for models that don't support PDFs directly
 * (e.g., GPT-5, Claude, etc.).
 *
 * NOTE ON REQUEST SIZES:
 * - Each page image at 2x scale can be 500KB-2MB depending on content
 * - Multiple pages quickly add up - 10 pages could be 5-20MB
 * - Consider reducing scale (1.0 instead of 2.0) for large documents
 * - Limit maxPages to avoid exceeding API request size limits
 *
 * @param {string} pdfPath - Path to the PDF file
 * @param {number} maxPages - Maximum number of pages to convert (default: 5)
 * @returns {Promise<string[]>} Array of base64 data URLs for each page
 */
async function convertPdfToImages(pdfPath, maxPages = 5) {
  // Dynamically import pdf-to-img (requires: npm install pdf-to-img)
  const { pdf } = await import("pdf-to-img");

  const images = [];
  let pageCount = 0;

  // pdf-to-img v5: pdf() returns a Promise that resolves to a document
  // The document is an async iterable
  // Scale of 0.5 provides smaller file sizes with acceptable quality
  // Increase to 1.0 or 2.0 for higher quality if needed
  const document = await pdf(pdfPath, { scale: 0.5 });

  // Convert PDF pages to PNG images
  for await (const image of document) {
    if (pageCount >= maxPages) break;

    // Convert Buffer to base64 data URL
    const base64Image = image.toString("base64");
    images.push(`data:image/png;base64,${base64Image}`);
    pageCount++;
  }

  return images;
}

// -----------------------------------------------------------------------------
// SCHEMA DEFINITION
// -----------------------------------------------------------------------------

/**
 * Define the schema for aircraft document analysis results.
 * This extracts key specifications from technical documentation.
 */
const AircraftDocumentSchema = z
  .object({
    documentType: z
      .enum([
        "Technical Specifications",
        "Maintenance Manual",
        "Operations Guide",
        "Training Material",
        "Safety Bulletin",
        "Marketing Brochure",
        "Unknown",
      ])
      .describe("The type of document being analyzed"),

    aircraftModel: z
      .string()
      .describe("The aircraft model(s) covered in the document"),

    manufacturer: z
      .string()
      .describe("The aircraft manufacturer"),

    keySpecifications: z
      .object({
        dimensions: z
          .object({
            length: z.string().optional().describe("Aircraft length"),
            wingspan: z.string().optional().describe("Wingspan"),
            height: z.string().optional().describe("Aircraft height"),
          })
          .describe("Physical dimensions of the aircraft"),

        performance: z
          .object({
            maxRange: z.string().optional().describe("Maximum range"),
            cruiseSpeed: z.string().optional().describe("Cruise speed"),
            maxAltitude: z.string().optional().describe("Maximum altitude/ceiling"),
            maxPayload: z.string().optional().describe("Maximum payload"),
          })
          .describe("Performance specifications"),

        capacity: z
          .object({
            maxPassengers: z.string().optional().describe("Maximum passenger capacity"),
            cargoVolume: z.string().optional().describe("Cargo volume"),
            fuelCapacity: z.string().optional().describe("Fuel capacity"),
          })
          .describe("Capacity specifications"),

        engines: z
          .object({
            type: z.string().optional().describe("Engine type/model"),
            count: z.number().optional().describe("Number of engines"),
            thrust: z.string().optional().describe("Engine thrust rating"),
          })
          .describe("Engine specifications"),
      })
      .describe("Key technical specifications extracted from the document"),

    highlights: z
      .array(z.string())
      .describe("Key highlights or notable features mentioned in the document"),

    summary: z
      .string()
      .describe("A brief summary of the document content"),
  })
  .describe("Extracted information from aircraft technical documentation");

// -----------------------------------------------------------------------------
// HELPER FUNCTION: Display Analysis Results
// -----------------------------------------------------------------------------

function displayAnalysisResults(analysis, methodName) {
  Logger.info("=".repeat(70));
  Logger.info(`AIRCRAFT DOCUMENT ANALYSIS RESULTS (${methodName})`);
  Logger.info("=".repeat(70));

  Logger.info(`\n📋 DOCUMENT INFORMATION:`);
  Logger.info(`   Type:         ${analysis.documentType}`);
  Logger.info(`   Aircraft:     ${analysis.aircraftModel}`);
  Logger.info(`   Manufacturer: ${analysis.manufacturer}`);

  Logger.info(`\n📐 DIMENSIONS:`);
  if (analysis.keySpecifications.dimensions.length) {
    Logger.info(`   Length:       ${analysis.keySpecifications.dimensions.length}`);
  }
  if (analysis.keySpecifications.dimensions.wingspan) {
    Logger.info(`   Wingspan:     ${analysis.keySpecifications.dimensions.wingspan}`);
  }
  if (analysis.keySpecifications.dimensions.height) {
    Logger.info(`   Height:       ${analysis.keySpecifications.dimensions.height}`);
  }

  Logger.info(`\n🚀 PERFORMANCE:`);
  if (analysis.keySpecifications.performance.maxRange) {
    Logger.info(`   Max Range:    ${analysis.keySpecifications.performance.maxRange}`);
  }
  if (analysis.keySpecifications.performance.cruiseSpeed) {
    Logger.info(`   Cruise Speed: ${analysis.keySpecifications.performance.cruiseSpeed}`);
  }
  if (analysis.keySpecifications.performance.maxAltitude) {
    Logger.info(`   Max Altitude: ${analysis.keySpecifications.performance.maxAltitude}`);
  }
  if (analysis.keySpecifications.performance.maxPayload) {
    Logger.info(`   Max Payload:  ${analysis.keySpecifications.performance.maxPayload}`);
  }

  Logger.info(`\n👥 CAPACITY:`);
  if (analysis.keySpecifications.capacity.maxPassengers) {
    Logger.info(`   Passengers:   ${analysis.keySpecifications.capacity.maxPassengers}`);
  }
  if (analysis.keySpecifications.capacity.cargoVolume) {
    Logger.info(`   Cargo Volume: ${analysis.keySpecifications.capacity.cargoVolume}`);
  }
  if (analysis.keySpecifications.capacity.fuelCapacity) {
    Logger.info(`   Fuel:         ${analysis.keySpecifications.capacity.fuelCapacity}`);
  }

  Logger.info(`\n⚙️ ENGINES:`);
  if (analysis.keySpecifications.engines.type) {
    Logger.info(`   Type:         ${analysis.keySpecifications.engines.type}`);
  }
  if (analysis.keySpecifications.engines.count) {
    Logger.info(`   Count:        ${analysis.keySpecifications.engines.count}`);
  }
  if (analysis.keySpecifications.engines.thrust) {
    Logger.info(`   Thrust:       ${analysis.keySpecifications.engines.thrust}`);
  }

  Logger.info(`\n✨ KEY HIGHLIGHTS:`);
  analysis.highlights.forEach((highlight, index) => {
    Logger.info(`   ${index + 1}. ${highlight}`);
  });

  Logger.info(`\n📝 SUMMARY:`);
  Logger.info(`   ${analysis.summary}`);
}

// -----------------------------------------------------------------------------
// MAIN EXECUTION
// -----------------------------------------------------------------------------

async function main() {
  Logger.info("=== Task 5: PDF Document Analysis ===\n");

  // Load the PDF file path
  const pdfPath = join(__dirname, "img", "AC_A340_20260212.pdf");
  Logger.info(`PDF file path: ${pdfPath}`);

  // Get the response format configuration (shared between both approaches)
  const responseFormat = {
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "aircraft_document_analysis",
        strict: true,
        schema: toJsonSchema(AircraftDocumentSchema),
      },
    },
  };

  // System prompt (shared between both approaches)
  const systemPrompt = `You are an expert aviation technical analyst specializing in aircraft 
documentation. Your task is to analyze PDF documents containing aircraft specifications 
and extract key information in a structured format.

Focus on extracting:
1. Aircraft model and manufacturer information
2. Technical specifications (dimensions, performance, capacity)
3. Engine details
4. Notable features and highlights
5. A concise summary of the document`;

  // =============================================================================
  // APPROACH 1: Direct PDF with Gemini
  // =============================================================================
  // Gemini models natively support PDF files as input.
  // This is the simplest approach when using Gemini.
  //
  // REQUEST SIZE NOTE:
  // - The PDF is sent as a base64 data URL
  // - Base64 encoding adds ~33% overhead
  // - Gemini supports large context windows, but consider chunking very large PDFs
  // =============================================================================

  Logger.info("\n" + "=".repeat(80));
  Logger.info("APPROACH 1: Direct PDF with Gemini");
  Logger.info("=".repeat(80));

  const geminiClient = new OrchestrationClient({
    promptTemplating: {
      model: {
        name: "gemini-2.5-pro",
      },
      prompt: responseFormat,
    },
  });

  Logger.info("\n📄 Sending PDF directly to Gemini...\n");

  const pdfBase64 = loadPdfAsBase64(pdfPath);
  Logger.info(`PDF loaded, base64 length: ${pdfBase64.length} characters`);
  Logger.info(`Estimated size: ~${(pdfBase64.length / 1024 / 1024).toFixed(2)} MB`);

  const geminiResponse = await geminiClient.chatCompletion({
    messages: [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Please analyze this aircraft technical document and extract all relevant 
specifications and information. Focus on dimensions, performance data, capacity, 
engine specifications, and any notable features or highlights.`,
          },
          {
            type: "image_url",
            image_url: {
              url: pdfBase64,
            },
          },
        ],
      },
    ],
  });

  Logger.info("✅ Gemini PDF analysis successful!\n");

  const geminiAnalysis = JSON.parse(geminiResponse.getContent());
  displayAnalysisResults(geminiAnalysis, "Gemini - Direct PDF");

  // =============================================================================
  // APPROACH 2: PDF-to-Image with Claude
  // =============================================================================
  // Claude models do not support PDFs directly. We need to convert PDF pages to
  // images first using the pdf-to-img library.
  //
  // REQUEST SIZE CONSIDERATIONS:
  // - Each page image can be 500KB-2MB at 2x scale
  // - Multiple images add up quickly
  // - Limit the number of pages to avoid exceeding request limits (~20MB typical)
  // - Consider using scale: 1.0 for larger documents
  // =============================================================================

  Logger.info("\n" + "=".repeat(80));
  Logger.info("APPROACH 2: PDF-to-Image with Claude");
  Logger.info("=".repeat(80));

  const claudeClient = new OrchestrationClient({
    promptTemplating: {
      model: {
        name: "anthropic--claude-4.5-sonnet",
      },
      prompt: responseFormat,
    },
  });

  Logger.info("\n📸 Converting PDF to images for Claude...\n");

  // Convert PDF pages to images (limit to 5 pages to manage request size)
  // For larger documents, consider:
  // - Reducing maxPages
  // - Using lower scale (1.0 instead of 2.0)
  // - Processing in batches
  const pageImages = await convertPdfToImages(pdfPath, 5);
  Logger.info(`Converted ${pageImages.length} page(s) to images`);

  // Build content array with all page images
  const contentParts = [
    {
      type: "text",
      text: `Please analyze this aircraft technical document (${pageImages.length} pages) 
and extract all relevant specifications and information. Focus on dimensions, 
performance data, capacity, engine specifications, and any notable features or highlights.`,
    },
  ];

  // Add each page image and log sizes
  let totalSize = 0;
  pageImages.forEach((imageBase64, index) => {
    contentParts.push({
      type: "image_url",
      image_url: {
        url: imageBase64,
      },
    });
    const sizeKB = imageBase64.length / 1024;
    totalSize += sizeKB;
    Logger.info(`  Page ${index + 1}: ${sizeKB.toFixed(0)} KB`);
  });
  Logger.info(`  Total images size: ~${(totalSize / 1024).toFixed(2)} MB`);

  // WARNING: Check total request size before sending
  // If totalSize > 15MB, consider reducing pages or image quality
  if (totalSize / 1024 > 15) {
    Logger.warn(`⚠️ Large request size detected. Consider reducing pages or image scale.`);
  }

  const claudeResponse = await claudeClient.chatCompletion({
    messages: [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: contentParts,
      },
    ],
  });

  Logger.info("\n✅ Claude image analysis successful!\n");

  // Claude may return JSON wrapped in markdown code blocks, so we need to strip them
  let claudeContent = claudeResponse.getContent();
  if (claudeContent.startsWith("```")) {
    // Remove markdown code blocks (```json ... ``` or ``` ... ```)
    claudeContent = claudeContent.replace(/^```(?:json)?\s*\n?/, "").replace(/\n?```\s*$/, "");
  }
  const claudeAnalysis = JSON.parse(claudeContent);
  displayAnalysisResults(claudeAnalysis, "Claude - PDF-to-Image");

  // -----------------------------------------------------------------------------
  // SUMMARY
  // -----------------------------------------------------------------------------

  Logger.info("\n" + "=".repeat(80));
  Logger.info(`
PDF DOCUMENT HANDLING SUMMARY:

1. TWO APPROACHES DEMONSTRATED:
   
   a) Direct PDF (Gemini):
      - Send PDF directly as base64 data URL
      - Simpler, fewer dependencies
      - Only supported by Gemini models
   
   b) PDF-to-Image (Claude):
      - Convert PDF pages to images first
      - Required for GPT, Claude, and other models
      - Uses pdf-to-img library (npm install pdf-to-img)

2. REQUEST SIZE CONSIDERATIONS:
   - Base64 encoding adds ~33% overhead to file size
   - Image-based approach: each page can be 500KB-2MB
   - Typical API limit: ~20MB per request
   - For large documents:
     * Limit number of pages
     * Reduce image scale (1.0 instead of 2.0)
     * Process in batches
     * Consider document chunking strategies

3. PDF FORMAT:
   - MIME type: application/pdf
   - Encoding: base64 data URL
   - Format: "data:application/pdf;base64,<base64-encoded-data>"

4. IMAGE FORMAT:
   - MIME type: image/png
   - Encoding: base64 data URL
   - Format: "data:image/png;base64,<base64-encoded-data>"

5. MODEL COMPATIBILITY:
   - Gemini: Supports PDFs directly ✓
   - GPT-5, GPT-4o: Require PDF-to-image conversion
   - Claude: Requires PDF-to-image conversion

6. USE CASES:
   - Technical documentation analysis
   - Specification extraction
   - Invoice/receipt processing
   - Contract analysis
   - Form data extraction
`);
}

// Run the main function
main().catch((error) => {
  Logger.error(`Fatal error: ${error.message}`);
  // Log more details about the error if available
  if (error.response) {
    Logger.error(`Response status: ${error.response.status}`);
    Logger.error(`Response data: ${JSON.stringify(error.response.data, null, 2)}`);
  }
  if (error.cause) {
    Logger.error(`Cause: ${error.cause}`);
  }
  process.exit(1);
});
