/**
 * =============================================================================
 * SAP AI Core Workshop - Task 3: Structured Outputs
 * =============================================================================
 *
 * This example demonstrates how to get type-safe, structured JSON responses
 * from the AI model using Zod schemas and JSON Schema response format.
 *
 * LEARNING OBJECTIVES:
 * - Define output schemas using Zod
 * - Configure response_format for JSON outputs
 * - Parse and validate structured AI responses
 * - Use strict mode for guaranteed schema compliance
 *
 * PREREQUISITES:
 * - Completed Tasks 1-2
 * - Understanding of JSON Schema concepts
 *
 * RUN THIS EXAMPLE:
 * $ cds bind --exec -- node 3_StructuredOutputs.js
 *
 * =============================================================================
 */

// -----------------------------------------------------------------------------
// IMPORTS
// -----------------------------------------------------------------------------

import { OrchestrationClient } from "@sap-ai-sdk/orchestration";
import cds from "@sap/cds";
import { toJsonSchema } from "@langchain/core/utils/json_schema";

/**
 * Zod: A TypeScript-first schema validation library.
 *
 * Zod allows you to define schemas that:
 * - Describe the expected shape of data
 * - Validate data at runtime
 * - Provide type inference in TypeScript
 * - Generate JSON Schema for the AI model
 *
 * Install: npm install zod
 */
import { z } from "zod";

// -----------------------------------------------------------------------------
// CONFIGURATION
// -----------------------------------------------------------------------------

const Logger = cds.log("3_StructuredOutputs");

// -----------------------------------------------------------------------------
// EXAMPLE 1: SIMPLE STRUCTURED OUTPUT
// -----------------------------------------------------------------------------

/**
 * Define a simple schema for article analysis.
 *
 * ZOD SCHEMA BASICS:
 * - z.object({}) defines an object schema
 * - z.string() defines a string field
 * - z.number() defines a number field
 * - z.array() defines an array
 * - z.enum() defines allowed values
 * - .describe() adds descriptions for the AI model
 * - .strict() ensures no extra properties
 */

Logger.info("=== Example 1: Simple Structured Output ===\n");

// Define the schema for article analysis
const ArticleAnalysisSchema = z
  .object({
    title: z.string().describe("The title or headline of the article"),
    summary: z
      .string()
      .describe("A brief 2-3 sentence summary of the main points"),
    keyPoints: z
      .array(z.string())
      .describe("List of 3-5 key takeaways from the article"),
    sentiment: z
      .enum(["positive", "negative", "neutral", "mixed"]) // classification task
      .describe("The overall sentiment of the article"),
    wordCount: z
      .number()
      .describe("Estimated word count of the original article"),
  })
  .strict() // Ensures no additional properties are returned
  .describe("Analysis of a news article or blog post");

const articleResponseFormat = {
  type: "json_schema",
  json_schema: {
    name: "article_analysis",
    strict: true,
    schema: toJsonSchema(ArticleAnalysisSchema),
  },
};

// Create client for structured output
const simpleClient = new OrchestrationClient({
  promptTemplating: {
    model: {
      name: "gpt-5",
    },
    prompt: {
      response_format: articleResponseFormat,
    },
  },
});

// Make request with structured output format
const simpleResponse = await simpleClient.chatCompletion({
  messages: [
    {
      role: "system",
      content: `You are an expert content analyst. Analyze articles and provide structured insights.`,
    },
    {
      role: "user",
      content: `
        Analyze the following article:
        
        "The Future of Sustainable Aviation"
        
        The aviation industry is undergoing a major transformation as airlines 
        and manufacturers invest heavily in sustainable technologies. Electric 
        aircraft are now being tested for short-haul flights, while sustainable 
        aviation fuel (SAF) is gaining traction for longer routes. Major airlines 
        have committed to net-zero emissions by 2050, driving innovation in 
        aircraft design and operations. However, challenges remain, including 
        the high cost of SAF and the limited range of electric aircraft. Despite 
        these obstacles, industry experts remain optimistic about achieving 
        significant emissions reductions in the coming decades.
      `,
    },
  ],
});

// Parse and display the structured response
const articleAnalysis = JSON.parse(simpleResponse.getContent());
Logger.info("Article Analysis (Structured):");
Logger.info(JSON.stringify(articleAnalysis, null, 2));
Logger.info("\n" + "=".repeat(80) + "\n");


// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------

Logger.info("\n" + "=".repeat(80));
Logger.info(`
STRUCTURED OUTPUTS SUMMARY:

1. ZOD SCHEMA DEFINITION:
- z.object({}) for objects
- z.string(), z.number(), z.boolean() for primitives
- z.array() for lists
- z.enum() for fixed values
- .describe() for AI guidance
- .strict() for exact schema matching

2. RESPONSE FORMAT CONFIGURATION:
- type: "json_schema"
- json_schema.name: identifier for the schema
- json_schema.strict: true for guaranteed compliance
- json_schema.schema: your Zod schema

3. BEST PRACTICES:
- Add detailed descriptions to help the AI
- Use .strict() to prevent extra fields
- Parse response with JSON.parse()

4. USE CASES:
- Content analysis and summarization
- Entity extraction
- Classification tasks
- Data transformation
- API response generation
`);
