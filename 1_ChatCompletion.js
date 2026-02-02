/**
 * =============================================================================
 * SAP AI Core Workshop - Task 1: Chat Completion
 * =============================================================================
 *
 * This example demonstrates the basics of using SAP AI Core's Orchestration
 * Service to perform chat completions with Large Language Models (LLMs).
 *
 * LEARNING OBJECTIVES:
 * - Initialize the OrchestrationClient from @sap-ai-sdk/orchestration
 * - Configure a model for chat completion
 * - Send messages with different roles (system, user)
 * - Retrieve and display the AI response
 *
 * PREREQUISITES:
 * - SAP AI Core instance with Generative AI Hub enabled
 * - Authentication configured via `cds bind -2 <aicore-instance>`
 *
 * RUN THIS EXAMPLE:
 * $ cds bind --exec -- node 1_ChatCompletion.js
 *
 * =============================================================================
 */

// -----------------------------------------------------------------------------
// IMPORTS
// -----------------------------------------------------------------------------

/**
 * OrchestrationClient: The main client for interacting with SAP AI Core's
 * Orchestration Service. It provides a unified interface for various LLM
 * operations including chat completion, templating, filtering, and more.
 */
import { OrchestrationClient } from "@sap-ai-sdk/orchestration";

/**
 * @sap/cds: SAP Cloud Application Programming Model (CAP) framework.
 * We use it here primarily for logging capabilities that integrate well
 * with SAP BTP environments.
 */
import cds from "@sap/cds";

// -----------------------------------------------------------------------------
// CONFIGURATION
// -----------------------------------------------------------------------------

/**
 * Create a logger instance for this task.
 * The logger provides structured logging with different levels (info, warn, error).
 * The string "1_ChatCompletion" identifies this module in log outputs.
 */
const Logger = cds.log("1_ChatCompletion");

/**
 * Initialize the OrchestrationClient with model configuration.
 *
 * The OrchestrationClient accepts a configuration object that specifies:
 * - llm: The language model configuration (can also use 'promptTemplating' for templates)
 * - model_name: The name of the deployed model in SAP AI Core
 *
 * Available models depend on your SAP AI Core configuration. Common options include:
 * - "gpt-4o"       : GPT-4 Optimized - Best quality, higher cost
 * - "gpt-4o-mini"  : GPT-4 Mini - Good balance of quality and cost
 * - "gpt-5"        : GPT-5 - Latest generation model
 *
 * Note: The model must be deployed in your SAP AI Core instance before use.
 * Check the SAP AI Launchpad to verify available deployments.
 */
const orchestrationClient = new OrchestrationClient({
  promptTemplating: {
    model: {
      name: "gpt-5",
      // Configure model parameters
      params: {
        // max_tokens: 4000,      // Reasoning models need higher limits for chain-of-thought + output
        // temperature: 0.7,   // Creativity (0.0 = deterministic, 1.0 = creative)
        // top_p: 1.0,         // Nucleus sampling parameter
      },
    },
  },
});

// -----------------------------------------------------------------------------
// MAIN EXECUTION
// -----------------------------------------------------------------------------

/**
 * Perform a chat completion request.
 *
 * The chatCompletion method sends a conversation to the LLM and returns
 * the model's response. The conversation is represented as an array of
 * messages, where each message has:
 *
 * - role: The role of the message sender
 *   - "system": Instructions that guide the AI's behavior (set once at the start)
 *   - "user": Messages from the human user
 *   - "assistant": Previous responses from the AI (for multi-turn conversations)
 *
 * - content: The text content of the message
 *
 * MESSAGE ROLES EXPLAINED:
 *
 * 1. System Message:
 *    - Sets the AI's persona, behavior, and constraints
 *    - Only one system message is typically used, placed first
 *    - Example: "You are a helpful assistant that speaks formally."
 *
 * 2. User Message:
 *    - Contains the user's questions or instructions
 *    - Multiple user messages can be included for context
 *
 * 3. Assistant Message:
 *    - Previous AI responses (used in multi-turn conversations)
 *    - Helps maintain conversation context
 */
const response = await orchestrationClient.chatCompletion({
  messages: [
    // System message: Defines the AI assistant's behavior and personality
    {
      role: "system",
      content: "You are a helpful assistant.",
    },
    // User message: The actual question or request
    {
      role: "user",
      content: 'Why is the phrase "Hello world!" so famous?',
    },
  ],
});

// -----------------------------------------------------------------------------
// RESPONSE HANDLING
// -----------------------------------------------------------------------------

/**
 * Extract and display the AI's response.
 *
 * The response object contains various information:
 * - getContent(): Returns the text content of the AI's response
 * - getTokenUsage(): Returns token usage statistics (prompt + completion tokens)
 * - getFinishReason(): Returns why the model stopped generating (e.g., "stop", "length")
 *
 * For debugging, you can also access:
 * - response.data: The raw API response
 * - response.data.choices: Array of generated responses (usually one)
 */
Logger.info("=== AI Response ===");
Logger.info(response.getContent());

/**
 * Optional: Display additional response metadata
 * Uncomment the following lines to see more details about the response.
 */
// Logger.info("=== Token Usage ===");
// Logger.info(response.getTokenUsage());
// Logger.info("=== Finish Reason ===");
// Logger.info(response.getFinishReason());