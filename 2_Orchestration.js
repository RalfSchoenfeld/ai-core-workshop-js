/**
 * =============================================================================
 * SAP AI Core Workshop - Task 2: Orchestration Features
 * =============================================================================
 *
 * This example demonstrates advanced orchestration features including:
 * - Prompt Templating: Use placeholders for dynamic content
 * - Content Filtering: Filter harmful or inappropriate content
 * - Data Masking: Protect sensitive information (PII)
 *
 * LEARNING OBJECTIVES:
 * - Use prompt templates with {{placeholders}}
 * - Configure Azure Content Safety filters
 * - Implement data masking for PII protection
 * - Combine multiple orchestration modules
 *
 * PREREQUISITES:
 * - Completed Task 1 (Chat Completion)
 * - SAP AI Core instance with content filtering enabled
 *
 * RUN THIS EXAMPLE:
 * $ cds bind --exec -- node 2_Orchestration.js
 *
 * =============================================================================
 */

// -----------------------------------------------------------------------------
// IMPORTS
// -----------------------------------------------------------------------------

import {
  OrchestrationClient,
  buildAzureContentSafetyFilter,
} from "@sap-ai-sdk/orchestration";
import cds from "@sap/cds";

// -----------------------------------------------------------------------------
// CONFIGURATION
// -----------------------------------------------------------------------------

const Logger = cds.log("2_Orchestration");

// -----------------------------------------------------------------------------
// EXAMPLE 1: PROMPT TEMPLATING
// -----------------------------------------------------------------------------

/**
 * Prompt Templating allows you to create reusable prompt structures with
 * placeholders that are filled in at runtime.
 *
 * SYNTAX:
 * - Use {{variableName}} for placeholders
 * - Placeholders are replaced with values from inputParams
 *
 * BENEFITS:
 * - Reusable prompts across different inputs
 * - Cleaner code separation between template and data
 * - Easier maintenance and testing
 */

Logger.info("=== Example 1: Prompt Templating ===\n");

const templatingClient = new OrchestrationClient({
  promptTemplating: {
    model: {
      name: "gpt-5",
      params: {},
    },
    prompt: {
      template: [
        {
          role: "system",
          content:
            "You are an expert {{?role}} assistant. Provide helpful, accurate information about {{?domain}}.",
        },
        {
          role: "user",
          content: "{{?userQuestion}}",
        },
      ],
    },
  },
});

// Execute with template variables
const templatingResponse = await templatingClient.chatCompletion({
  // placeholderValues provides values for the {{?placeholders}}
  placeholderValues: {
    role: "aviation",
    domain: "aircraft and flight operations",
    userQuestion:
      "What are the main differences between Boeing and Airbus aircraft?",
  },
});

Logger.info("Templating Response:");
Logger.info(templatingResponse.getContent());
Logger.info("\n" + "=".repeat(80) + "\n");

// -----------------------------------------------------------------------------
// EXAMPLE 2: CONTENT FILTERING
// -----------------------------------------------------------------------------

/**
 * Content Filtering uses Azure Content Safety to filter harmful content.
 *
 * FILTER CATEGORIES:
 * - Hate: Content that expresses discrimination or prejudice
 * - Violence: Content depicting or promoting violence
 * - Sexual: Sexually explicit content
 * - SelfHarm: Content related to self-harm
 *
 * FILTER LEVELS (0-6):
 * - 0: No filtering (allow all)
 * - 2: Low sensitivity (block severe content)
 * - 4: Medium sensitivity (block moderate content)
 * - 6: High sensitivity (block mild content)
 *
 * You can apply filters to:
 * - Input: Filter user messages before sending to the model
 * - Output: Filter model responses before returning to the user
 */

Logger.info("=== Example 2: Content Filtering ===\n");

const filteringClient = new OrchestrationClient({
  promptTemplating: {
    model: {
      name: "gpt-5",
      params: {},
    },
  },
  // Configure content filtering
  filtering: {
    // Input filter: Applied to user messages
    input: {
      filters: [
        {
          type: "azure_content_safety",
          config: {
            hate: 2, // Block severe hate content
            violence: 2, // Block severe violence
            sexual: 4, // Block moderate sexual content
            self_harm: 4, // Block moderate self-harm content
          },
        },
      ],
    },
    // Output filter: Applied to AI responses
    output: {
      filters: [
        {
          type: "azure_content_safety",
          config: {
            hate: 2,
            violence: 2,
            sexual: 4,
            self_harm: 4,
          },
        },
      ],
    },
  },
});

// Test with a safe query
const filteringResponse = await filteringClient.chatCompletion({
  messages: [
    {
      role: "user",
      content: "Explain the basics of aviation safety regulations.",
    },
  ],
});

Logger.info("Content Filtering Response (Safe Query):");
Logger.info(filteringResponse.getContent());
Logger.info("\n" + "=".repeat(80) + "\n");

// -----------------------------------------------------------------------------
// EXAMPLE 3: DATA MASKING
// -----------------------------------------------------------------------------

/**
 * Data Masking protects sensitive information (PII) in prompts and responses.
 *
 * MASKING TYPES:
 *
 * 1. Pseudonymization:
 *    - Replaces PII with placeholder values which are later reversible
 *    - Preserves context while protecting identity
 *
 * 2. Anonymization:
 *    - Replaces PII with generic placeholders
 *    - Example: "john@email.com" → "[EMAIL_1]"
 *    - Complete removal of identifying information
 *
 * ENTITY TYPES:
 * - profile (names, usernames)
 * - email
 * - phone
 * - address
 * - org (organization names)
 * - date (dates of birth, etc.)
 * - location
 * - credit_card
 * - ssn (social security numbers)
 */

Logger.info("=== Example 3: Data Masking ===\n");

const anonymizationClient = new OrchestrationClient({
  promptTemplating: {
    model: {
      name: "gpt-5",
      params: {},
    },
  },
  // Configure data masking
  masking: {
    masking_providers: [
      {
        type: "sap_data_privacy_integration",
        method: "anonymization",
        entities: [
          { type: "profile-person" }, // Person names
          { type: "profile-email" }, // Email addresses
          { type: "profile-phone" }, // Phone numbers
          { type: "profile-org" }, // Organization names
          { type: "profile-address" }, // Physical addresses
        ],
      },
    ],
  },
});

// Test with a message containing PII
const anonymizationResponse = await anonymizationClient.chatCompletion({
  messages: [
    {
      role: "user",
      content: `
        Please draft a professional email for the following situation:
        
        Customer: John Smith
        Email: john.smith@example.com
        Phone: +1-555-123-4567
        Company: Acme Corporation
        Address: 123 Main Street, New York, NY 10001
        
        The customer is inquiring about flight booking options.
      `,
    },
  ],
});

Logger.info("Data Masking (Anonymization) Response:");
Logger.info(anonymizationResponse.getContent());
Logger.info("\n" + "=".repeat(80) + "\n");

const pseudonymizationClient = new OrchestrationClient({
  promptTemplating: {
    model: {
      name: "gpt-5",
      params: {},
    },
  },
  // Configure data masking
  masking: {
    masking_providers: [
      {
        type: "sap_data_privacy_integration",
        method: "pseudonymization",
        entities: [
          { type: "profile-person" }, // Person names
          { type: "profile-email" }, // Email addresses
          { type: "profile-phone" }, // Phone numbers
          { type: "profile-org" }, // Organization names
          { type: "profile-address" }, // Physical addresses
        ],
      },
    ],
  },
});

// Test with a message containing PII
const pseudonymizationResponse = await pseudonymizationClient.chatCompletion({
  messages: [
    {
      role: "user",
      content: `
        Please draft a professional email for the following situation:
        
        Customer: John Smith
        Email: john.smith@example.com
        Phone: +1-555-123-4567
        Company: Acme Corporation
        Address: 123 Main Street, New York, NY 10001
        
        The customer is inquiring about flight booking options.
      `,
    },
  ],
});

Logger.info("Data Masking (Pseudonymization) Response:");
Logger.info(pseudonymizationResponse.getContent());
Logger.info("\n" + "=".repeat(80) + "\n");

// -----------------------------------------------------------------------------
// EXAMPLE 4: COMBINED ORCHESTRATION
// -----------------------------------------------------------------------------

/**
 * You can combine multiple orchestration features in a single client.
 * This example combines:
 * - Prompt Templating
 * - Content Filtering
 * - Data Masking
 *
 * The processing order is:
 * 1. Input Masking: PII in user input is masked
 * 2. Input Filtering: Content safety check on input
 * 3. Template Rendering: Placeholders are filled
 * 4. LLM Processing: Model generates response
 * 5. Output Filtering: Content safety check on output
 * 6. Output Unmasking: PII is restored (if using pseudonymization)
 */

Logger.info("=== Example 4: Combined Orchestration ===\n");

const combinedClient = new OrchestrationClient({
  promptTemplating: {
    model: {
      name: "gpt-5",
      params: {},
    },
    prompt: {
      template: [
        {
          role: "system",
          content:
            "You are a professional {{?role}} assistant. Be concise and helpful.",
        },
        {
          role: "user",
          content: "{{?userRequest}}",
        },
      ],
    },
  },
  // Content filtering
  filtering: {
    input: {
      filters: [
        {
          type: "azure_content_safety",
          config: {
            hate: 4,
            violence: 4,
            sexual: 4,
            self_harm: 4,
          },
        },
      ],
    },
    output: {
      filters: [
        {
          type: "azure_content_safety",
          config: {
            hate: 4,
            violence: 4,
            sexual: 4,
            self_harm: 4,
          },
        },
      ],
    },
  },
  // Data masking
  masking: {
    masking_providers: [
      {
        type: "sap_data_privacy_integration",
        method: "pseudonymization",
        entities: [
          { type: "profile-person" },
          { type: "profile-email" },
          { type: "profile-phone" },
        ],
      },
    ],
  },
});

const combinedResponse = await combinedClient.chatCompletion({
  placeholderValues: {
    role: "customer service",
    userRequest: `
      Hi, I'm Sarah Johnson (sarah.j@company.com, +1-555-987-6543).
      I need help rebooking my flight from yesterday. Can you assist?
    `,
  },
});

Logger.info("Combined Orchestration Response:");
Logger.info(combinedResponse.getContent());

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------

Logger.info("\n" + "=".repeat(80));
Logger.info(`
ORCHESTRATION FEATURES SUMMARY:

1. TEMPLATING:
   - Use {{placeholders}} in prompts
   - Fill values via inputParams
   - Create reusable prompt structures

2. CONTENT FILTERING:
   - Azure Content Safety integration
   - Filter categories: Hate, Violence, Sexual, SelfHarm
   - Apply to input, output, or both

3. DATA MASKING:
   - Pseudonymization: Replace with reversible placeholders
   - Anonymization: Replace with irreversible placeholders
   - Protect PII: names, emails, phones, addresses, etc.

4. COMBINATION:
   - All features can be combined
   - Processing pipeline handles ordering automatically
`);
