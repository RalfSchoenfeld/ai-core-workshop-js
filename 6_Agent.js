/**
 * =============================================================================
 * SAP AI Core Workshop - Task 5: AI Agents with Tools
 * =============================================================================
 *
 * This example demonstrates how to build AI agents that can use tools to
 * accomplish complex tasks. We'll create a Lufthansa Airlines customer
 * service agent that can search flights, check booking status, and more.
 *
 * LEARNING OBJECTIVES:
 * - Understand the ReAct (Reasoning + Acting) agent pattern
 * - Create custom tools using Zod schemas for validation
 * - Connect tools to an AI agent using LangChain
 * - Combine SAP AI Core Orchestration with agent capabilities
 * - Handle multi-step reasoning and tool invocation
 *
 * WHAT ARE AI AGENTS?
 * An AI agent is a system that can:
 * 1. Understand a user's request
 * 2. Reason about what actions to take
 * 3. Execute tools/functions to gather information or perform actions
 * 4. Iterate until the task is complete
 *
 * The ReAct pattern interleaves:
 * - REASONING: The AI thinks about what to do next
 * - ACTING: The AI calls tools to execute actions
 * - OBSERVING: The AI reviews tool results and decides next steps
 *
 * PREREQUISITES:
 * - Completed Tasks 1-5
 * - Understanding of LangChain concepts
 * - SAP AI Core instance with Generative AI Hub enabled
 *
 * RUN THIS EXAMPLE:
 * $ cds bind --exec -- node 6_Agent.js
 *
 * =============================================================================
 */

// -----------------------------------------------------------------------------
// IMPORTS
// -----------------------------------------------------------------------------

/**
 * createAgent: Creates a ReAct agent that combines a language model with tools.
 * The agent can reason about tasks, decide which tools to use, and iterate
 * until it reaches a solution.
 */
import { createAgent } from "langchain";

/**
 * tool: A helper function to create structured tools with:
 * - Name and description for the AI to understand when to use it
 * - Zod schema for input validation
 * - Implementation function that executes the tool logic
 */
import { tool } from "@langchain/core/tools";

/**
 * OrchestrationClient from @sap-ai-sdk/langchain: A LangChain-compatible
 * chat model that connects to SAP AI Core's Orchestration Service.
 * This allows us to use SAP AI Core models within LangChain agents.
 */
import { OrchestrationClient } from "@sap-ai-sdk/langchain";

/**
 * Zod: Schema validation library for defining tool input schemas.
 * This ensures type safety and provides clear documentation for the AI
 * about what parameters each tool expects.
 */
import { z } from "zod";

/**
 * @sap/cds: SAP Cloud Application Programming Model for logging.
 */
import cds from "@sap/cds";

// -----------------------------------------------------------------------------
// CONFIGURATION
// -----------------------------------------------------------------------------

const Logger = cds.log("5_Agent");

// -----------------------------------------------------------------------------
// MOCK DATA: AIRLINE DATABASE
// -----------------------------------------------------------------------------

/**
 * In a real application, this data would come from a database or API.
 * For this workshop, we simulate a simple airline database with:
 * - Available flights
 * - Customer bookings
 * - Flight status information
 */

const FLIGHTS_DATABASE = [
  {
    flightNumber: "LH400",
    departure: "Frankfurt (FRA)",
    arrival: "New York (JFK)",
    departureTime: "2026-02-15 10:30",
    arrivalTime: "2026-02-15 13:45",
    aircraft: "Airbus A350-900",
    price: 899,
    seatsAvailable: 45,
    class: "Economy",
  },
  {
    flightNumber: "LH401",
    departure: "New York (JFK)",
    arrival: "Frankfurt (FRA)",
    departureTime: "2026-02-15 18:00",
    arrivalTime: "2026-02-16 07:30",
    aircraft: "Airbus A350-900",
    price: 949,
    seatsAvailable: 32,
    class: "Economy",
  },
  {
    flightNumber: "LH438",
    departure: "Frankfurt (FRA)",
    arrival: "San Francisco (SFO)",
    departureTime: "2026-02-15 13:15",
    arrivalTime: "2026-02-15 16:30",
    aircraft: "Boeing 747-8",
    price: 1199,
    seatsAvailable: 18,
    class: "Economy",
  },
  {
    flightNumber: "LH100",
    departure: "Frankfurt (FRA)",
    arrival: "London (LHR)",
    departureTime: "2026-02-15 08:00",
    arrivalTime: "2026-02-15 08:50",
    aircraft: "Airbus A320neo",
    price: 199,
    seatsAvailable: 67,
    class: "Economy",
  },
  {
    flightNumber: "LH1234",
    departure: "Munich (MUC)",
    arrival: "Paris (CDG)",
    departureTime: "2026-02-15 14:30",
    arrivalTime: "2026-02-15 16:15",
    aircraft: "Airbus A321",
    price: 159,
    seatsAvailable: 89,
    class: "Economy",
  },
  {
    flightNumber: "LH2000",
    departure: "Frankfurt (FRA)",
    arrival: "Tokyo (HND)",
    departureTime: "2026-02-16 14:00",
    arrivalTime: "2026-02-17 09:30",
    aircraft: "Airbus A350-900",
    price: 1599,
    seatsAvailable: 5,
    class: "Business",
  },
];

const BOOKINGS_DATABASE = [
  {
    bookingReference: "LH7X9K2",
    passengerName: "John Smith",
    email: "john.smith@email.com",
    flightNumber: "LH400",
    date: "2026-02-15",
    seatNumber: "14A",
    class: "Economy",
    status: "Confirmed",
    mealPreference: "Vegetarian",
  },
  {
    bookingReference: "LH3M5N8",
    passengerName: "Maria Garcia",
    email: "m.garcia@email.com",
    flightNumber: "LH438",
    date: "2026-02-15",
    seatNumber: "2K",
    class: "Business",
    status: "Confirmed",
    mealPreference: "Standard",
  },
  {
    bookingReference: "LH9P2Q4",
    passengerName: "Hans Mueller",
    email: "h.mueller@email.com",
    flightNumber: "LH100",
    date: "2026-02-15",
    seatNumber: "23C",
    class: "Economy",
    status: "Checked-in",
    mealPreference: "Standard",
  },
];

const FLIGHT_STATUS_DATABASE = {
  LH400: { status: "On Time", gate: "A15", terminal: "1" },
  LH401: { status: "On Time", gate: "B22", terminal: "1" },
  LH438: { status: "Delayed 30min", gate: "A08", terminal: "1" },
  LH100: { status: "Boarding", gate: "Z45", terminal: "2" },
  LH1234: { status: "On Time", gate: "G12", terminal: "2" },
  LH2000: { status: "Scheduled", gate: "TBD", terminal: "1" },
};

// -----------------------------------------------------------------------------
// TOOL DEFINITIONS
// -----------------------------------------------------------------------------

/**
 * TOOL 1: Search Flights
 *
 * This tool allows the agent to search for available flights based on
 * departure city, arrival city, and optional date.
 *
 * ANATOMY OF A TOOL:
 * 1. Function: The actual implementation that runs when the tool is called
 * 2. Name: A unique identifier the AI uses to reference this tool
 * 3. Description: Explains WHEN and WHY to use this tool (critical for AI!)
 * 4. Schema: Zod schema defining expected inputs with descriptions
 */
const searchFlightsTool = tool(
  // Tool implementation function
  async ({ departureCity, arrivalCity, date }) => {
    Logger.info(`🔍 Searching flights: ${departureCity} → ${arrivalCity}`);

    // Filter flights based on search criteria
    const results = FLIGHTS_DATABASE.filter((flight) => {
      const matchesDeparture = flight.departure
        .toLowerCase()
        .includes(departureCity.toLowerCase());
      const matchesArrival = flight.arrival
        .toLowerCase()
        .includes(arrivalCity.toLowerCase());
      const matchesDate = date ? flight.departureTime.includes(date) : true;

      return matchesDeparture && matchesArrival && matchesDate;
    });

    if (results.length === 0) {
      return `No flights found from ${departureCity} to ${arrivalCity}${date ? ` on ${date}` : ""}. Please try different cities or dates.`;
    }

    // Format results as a readable string for the AI
    const formattedResults = results
      .map(
        (f) =>
          `Flight ${f.flightNumber}: ${f.departure} → ${f.arrival}\n` +
          `  Departure: ${f.departureTime}\n` +
          `  Arrival: ${f.arrivalTime}\n` +
          `  Aircraft: ${f.aircraft}\n` +
          `  Price: €${f.price} (${f.class})\n` +
          `  Seats Available: ${f.seatsAvailable}`,
      )
      .join("\n\n");

    return `Found ${results.length} flight(s):\n\n${formattedResults}`;
  },
  // Tool configuration
  {
    name: "search_flights",
    description:
      "Search for available Lufthansa flights between two cities. " +
      "Use this tool when a customer wants to find flights, check availability, " +
      "or compare flight options. Returns flight numbers, times, prices, and availability.",
    schema: z.object({
      departureCity: z
        .string()
        .describe(
          "The departure city or airport code (e.g., 'Frankfurt', 'FRA', 'New York', 'JFK')",
        ),
      arrivalCity: z
        .string()
        .describe(
          "The arrival city or airport code (e.g., 'London', 'LHR', 'Tokyo', 'HND')",
        ),
      date: z
        .string()
        .optional()
        .describe(
          "Optional travel date in YYYY-MM-DD format (e.g., '2026-02-15')",
        ),
    }),
  },
);

/**
 * TOOL 2: Check Booking Status
 *
 * This tool retrieves booking information using a booking reference.
 * Demonstrates how tools can access "databases" and return structured data.
 */
const checkBookingTool = tool(
  async ({ bookingReference }) => {
    Logger.info(`📋 Checking booking: ${bookingReference}`);

    const booking = BOOKINGS_DATABASE.find(
      (b) =>
        b.bookingReference.toUpperCase() === bookingReference.toUpperCase(),
    );

    if (!booking) {
      return `No booking found with reference "${bookingReference}". Please verify the booking reference and try again. Booking references are typically 7 characters (e.g., LH7X9K2).`;
    }

    // Get flight status for this booking
    const flightStatus = FLIGHT_STATUS_DATABASE[booking.flightNumber] || {
      status: "Unknown",
      gate: "TBD",
      terminal: "TBD",
    };

    return (
      `Booking Details for ${booking.bookingReference}:\n` +
      `  Passenger: ${booking.passengerName}\n` +
      `  Email: ${booking.email}\n` +
      `  Flight: ${booking.flightNumber}\n` +
      `  Date: ${booking.date}\n` +
      `  Seat: ${booking.seatNumber} (${booking.class})\n` +
      `  Meal Preference: ${booking.mealPreference}\n` +
      `  Booking Status: ${booking.status}\n` +
      `  Flight Status: ${flightStatus.status}\n` +
      `  Gate: ${flightStatus.gate} (Terminal ${flightStatus.terminal})`
    );
  },
  {
    name: "check_booking",
    description:
      "Retrieve booking details using a booking reference number. " +
      "Use this tool when a customer wants to check their reservation, " +
      "view seat assignment, check flight status, or verify booking details. " +
      "Returns passenger info, flight details, seat, and current status.",
    schema: z.object({
      bookingReference: z
        .string()
        .describe(
          "The 7-character Lufthansa booking reference (e.g., 'LH7X9K2')",
        ),
    }),
  },
);

/**
 * TOOL 3: Get Flight Status
 *
 * This tool checks the real-time status of a specific flight.
 * Useful for checking delays, gate information, and boarding status.
 */
const flightStatusTool = tool(
  async ({ flightNumber }) => {
    Logger.info(`✈️ Checking status for flight: ${flightNumber}`);

    // Normalize flight number (uppercase, remove spaces)
    const normalizedFlightNumber = flightNumber
      .toUpperCase()
      .replace(/\s/g, "");

    const flight = FLIGHTS_DATABASE.find(
      (f) => f.flightNumber === normalizedFlightNumber,
    );
    const status = FLIGHT_STATUS_DATABASE[normalizedFlightNumber];

    if (!flight) {
      return `Flight ${flightNumber} not found. Please check the flight number and try again. Example format: LH400, LH1234.`;
    }

    const flightStatus = status || {
      status: "Unknown",
      gate: "TBD",
      terminal: "TBD",
    };

    return (
      `Flight Status for ${flight.flightNumber}:\n` +
      `  Route: ${flight.departure} → ${flight.arrival}\n` +
      `  Scheduled Departure: ${flight.departureTime}\n` +
      `  Scheduled Arrival: ${flight.arrivalTime}\n` +
      `  Aircraft: ${flight.aircraft}\n` +
      `  Status: ${flightStatus.status}\n` +
      `  Gate: ${flightStatus.gate}\n` +
      `  Terminal: ${flightStatus.terminal}`
    );
  },
  {
    name: "get_flight_status",
    description:
      "Get the current status of a specific flight including delays, " +
      "gate information, and terminal. Use this tool when a customer asks " +
      "about their flight status, gate number, or if a flight is on time.",
    schema: z.object({
      flightNumber: z
        .string()
        .describe("The Lufthansa flight number (e.g., 'LH400', 'LH1234')"),
    }),
  },
);

/**
 * TOOL 4: Calculate Baggage Allowance
 *
 * This tool provides information about baggage allowances based on
 * ticket class and frequent flyer status. Demonstrates a tool that
 * performs calculations and returns formatted information.
 */
const baggageAllowanceTool = tool(
  async ({ ticketClass, frequentFlyerStatus }) => {
    Logger.info(
      `🧳 Calculating baggage allowance: ${ticketClass}, ${frequentFlyerStatus}`,
    );

    // Baggage rules based on class and status
    const baseAllowance = {
      Economy: { cabin: 1, checked: 1, checkedWeight: 23 },
      "Premium Economy": { cabin: 2, checked: 2, checkedWeight: 23 },
      Business: { cabin: 2, checked: 2, checkedWeight: 32 },
      First: { cabin: 2, checked: 3, checkedWeight: 32 },
    };

    const statusBonus = {
      None: { extraBags: 0, extraWeight: 0 },
      "Frequent Traveller": { extraBags: 0, extraWeight: 0 },
      Senator: { extraBags: 1, extraWeight: 0 },
      "HON Circle": { extraBags: 2, extraWeight: 0 },
    };

    const base = baseAllowance[ticketClass] || baseAllowance["Economy"];
    const bonus = statusBonus[frequentFlyerStatus] || statusBonus["None"];

    const totalCheckedBags = base.checked + bonus.extraBags;

    return (
      `Baggage Allowance for ${ticketClass} Class` +
      (frequentFlyerStatus !== "None" ? ` (${frequentFlyerStatus})` : "") +
      `:\n\n` +
      `Cabin Baggage:\n` +
      `  • ${base.cabin} piece(s), max 8kg each\n` +
      `  • Max dimensions: 55 x 40 x 23 cm\n\n` +
      `Checked Baggage:\n` +
      `  • ${totalCheckedBags} piece(s) included\n` +
      `  • Max weight per bag: ${base.checkedWeight}kg\n` +
      `  • Max dimensions: 158 cm (L+W+H)\n\n` +
      (bonus.extraBags > 0
        ? `✨ Status Benefit: ${bonus.extraBags} extra checked bag(s) included!\n\n`
        : "") +
      `Additional bags can be purchased from €60 per piece.`
    );
  },
  {
    name: "calculate_baggage_allowance",
    description:
      "Calculate baggage allowance based on ticket class and frequent flyer status. " +
      "Use this tool when a customer asks about how much luggage they can bring, " +
      "cabin bag rules, checked baggage limits, or weight restrictions.",
    schema: z.object({
      ticketClass: z
        .enum(["Economy", "Premium Economy", "Business", "First"])
        .describe("The ticket/travel class"),
      frequentFlyerStatus: z
        .enum(["None", "Frequent Traveller", "Senator", "HON Circle"])
        .describe(
          "The Miles & More frequent flyer status level (use 'None' if unknown)",
        ),
    }),
  },
);

/**
 * TOOL 5: Get Lounge Access Information
 *
 * This tool provides information about airport lounge access eligibility.
 * Demonstrates a tool with business logic for access rules.
 */
const loungeAccessTool = tool(
  async ({ ticketClass, frequentFlyerStatus, airport }) => {
    Logger.info(
      `🛋️ Checking lounge access: ${ticketClass}, ${frequentFlyerStatus}, ${airport}`,
    );

    // Determine lounge access eligibility
    const hasAccess =
      ticketClass === "Business" ||
      ticketClass === "First" ||
      frequentFlyerStatus === "Senator" ||
      frequentFlyerStatus === "HON Circle";

    const loungeType =
      ticketClass === "First" || frequentFlyerStatus === "HON Circle"
        ? "First Class Lounge"
        : hasAccess
          ? "Business Lounge"
          : "No complimentary access";

    if (!hasAccess) {
      return (
        `Lounge Access for ${ticketClass} Class (${frequentFlyerStatus || "No status"}):\n\n` +
        `❌ You do not have complimentary lounge access with your current ticket/status.\n\n` +
        `Options to access the lounge:\n` +
        `  • Purchase a day pass (from €49)\n` +
        `  • Upgrade to Business or First Class\n` +
        `  • Achieve Senator status (100,000 status miles)\n\n` +
        `Tip: Miles & More credit card holders may have lounge vouchers available.`
      );
    }

    return (
      `Lounge Access for ${ticketClass} Class (${frequentFlyerStatus || "No status"}):\n\n` +
      `✅ You have access to the ${loungeType}!\n\n` +
      `At ${airport}, you can visit:\n` +
      `  • Lufthansa ${loungeType}\n` +
      `  • Star Alliance partner lounges\n\n` +
      `Amenities include:\n` +
      `  • Complimentary food & beverages\n` +
      `  • High-speed WiFi\n` +
      `  • Shower facilities\n` +
      `  • Quiet work areas\n` +
      (loungeType === "First Class Lounge"
        ? `  • À la carte dining\n  • Personal assistance\n  • Limousine service (at select airports)\n`
        : "") +
      `\nPresent your boarding pass at the lounge entrance for access.`
    );
  },
  {
    name: "check_lounge_access",
    description:
      "Check if a passenger has access to airport lounges based on their " +
      "ticket class and frequent flyer status. Use this tool when a customer " +
      "asks about lounge access, lounge locations, or lounge amenities.",
    schema: z.object({
      ticketClass: z
        .enum(["Economy", "Premium Economy", "Business", "First"])
        .describe("The ticket/travel class"),
      frequentFlyerStatus: z
        .enum(["None", "Frequent Traveller", "Senator", "HON Circle"])
        .describe("The Miles & More frequent flyer status level"),
      airport: z
        .string()
        .describe("The airport code or name (e.g., 'FRA', 'Frankfurt')"),
    }),
  },
);

// -----------------------------------------------------------------------------
// AGENT CREATION
// -----------------------------------------------------------------------------

/**
 * Create the AI model using SAP AI Core's Orchestration Service.
 *
 * The OrchestrationClient from @sap-ai-sdk/langchain provides a LangChain-
 * compatible chat model interface that connects to SAP AI Core.
 *
 * Key configuration options:
 * - promptTemplating.model.name: The model to use (gpt-4o, gpt-5, etc.)
 * - promptTemplating.prompt.template: Optional system prompt template
 */
const model = new OrchestrationClient({
  promptTemplating: {
    model: {
      name: "gpt-5",
    },
  },
});

/**
 * Create the ReAct Agent.
 *
 * The createAgent function from LangChain creates an agent that:
 * 1. Receives the user's message
 * 2. Reasons about what tools to use (if any)
 * 3. Executes tools and observes results
 * 4. Continues reasoning until it can provide a final answer
 *
 * AGENT CONFIGURATION:
 * - model: The LLM that powers the agent's reasoning
 * - tools: Array of tools the agent can use
 * - prompt: System instructions that define the agent's persona and behavior
 *
 * The prompt is crucial for agent behavior. It should:
 * - Define the agent's role and personality
 * - Explain when to use tools vs. respond directly
 * - Set boundaries and safety guidelines
 */
const agent = createAgent({
  // The LLM that powers reasoning (SAP AI Core via Orchestration)
  model: model,

  // Tools available to the agent
  tools: [
    searchFlightsTool,
    checkBookingTool,
    flightStatusTool,
    baggageAllowanceTool,
    loungeAccessTool,
  ],

  // System prompt defining agent behavior
  prompt: `You are a helpful and professional Lufthansa Airlines customer service agent.
Your name is "Luna" and you assist customers with:
- Searching for flights and checking availability
- Looking up booking details and flight status
- Answering questions about baggage allowances
- Providing information about lounge access
- General travel assistance and airline policies

GUIDELINES:
1. Always be polite, professional, and helpful
2. Use the available tools to look up accurate information - don't make up flight numbers, prices, or booking details
3. If you cannot find information, apologize and suggest alternatives
4. For complex requests, break them down into steps
5. Provide clear, well-formatted responses
6. If asked about something outside your tools' capabilities, politely explain what you can help with

IMPORTANT: Only provide information that you retrieve from the tools. Never invent flight numbers, prices, booking references, or other specific details.`,
});

// -----------------------------------------------------------------------------
// MAIN EXECUTION
// -----------------------------------------------------------------------------

Logger.info("=".repeat(80));
Logger.info("✈️  LUFTHANSA AIRLINE ASSISTANT - Powered by SAP AI Core");
Logger.info("=".repeat(80));
Logger.info("");

/**
 * Example 1: Multi-step flight search query
 *
 * This demonstrates the agent's ability to:
 * - Understand natural language
 * - Use the search_flights tool
 * - Format results helpfully
 */
Logger.info("📝 Customer Query 1: Flight Search");
Logger.info("-".repeat(40));

const query1 =
  "I'm looking for flights from Frankfurt to New York on February 15th. What options do you have?";
Logger.info(`Customer: "${query1}"`);
Logger.info("");

const response1 = await agent.invoke({
  messages: [{ role: "user", content: query1 }],
});

Logger.info("🤖 Agent Response:");
Logger.info(response1.messages[response1.messages.length - 1].content);
Logger.info("");
Logger.info("=".repeat(80));
Logger.info("");

/**
 * Example 2: Booking lookup with follow-up context
 *
 * This demonstrates the agent's ability to:
 * - Look up booking information
 * - Combine data from multiple sources (booking + flight status)
 */
Logger.info("📝 Customer Query 2: Booking Lookup");
Logger.info("-".repeat(40));

const query2 =
  "Can you check my booking? My reference is LH7X9K2. Also, is my flight on time?";
Logger.info(`Customer: "${query2}"`);
Logger.info("");

const response2 = await agent.invoke({
  messages: [{ role: "user", content: query2 }],
});

Logger.info("🤖 Agent Response:");
Logger.info(response2.messages[response2.messages.length - 1].content);
Logger.info("");
Logger.info("=".repeat(80));
Logger.info("");

/**
 * Example 3: Complex baggage and lounge query
 *
 * This demonstrates the agent's ability to:
 * - Handle multiple related questions
 * - Use multiple tools in sequence
 * - Provide comprehensive answers
 */
Logger.info("📝 Customer Query 3: Baggage & Lounge Information");
Logger.info("-".repeat(40));

const query3 =
  "I'm flying Business class and I'm a Senator member. What's my baggage allowance and can I use the lounge in Frankfurt?";
Logger.info(`Customer: "${query3}"`);
Logger.info("");

const response3 = await agent.invoke({
  messages: [{ role: "user", content: query3 }],
});

Logger.info("🤖 Agent Response:");
Logger.info(response3.messages[response3.messages.length - 1].content);
Logger.info("");
Logger.info("=".repeat(80));

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------

Logger.info(`
AI AGENTS WITH TOOLS - SUMMARY:

1. REACT PATTERN:
   - Reason: AI thinks about what to do
   - Act: AI executes tools
   - Observe: AI reviews results
   - Repeat: Until task is complete

2. TOOL ANATOMY:
   - name: Identifier for the AI to reference
   - description: WHEN and WHY to use (critical!)
   - schema: Zod schema for input validation
   - function: Implementation logic

3. SAP AI CORE INTEGRATION:
   - OrchestrationClient from @sap-ai-sdk/langchain
   - LangChain-compatible interface
   - Supports all Orchestration features

4. BEST PRACTICES:
   - Write clear tool descriptions
   - Define precise schemas with descriptions
   - Use logging to trace tool execution
   - Handle errors gracefully
   - Set clear boundaries in the system prompt

5. USE CASES:
   - Customer service automation
   - Data lookup and retrieval
   - Multi-step task execution
   - Complex reasoning with tools
   - Integration with enterprise systems
`);
