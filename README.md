# 🤖 SAP AI Core Workshop (JavaScript/Node.js)

> A hands-on workshop demonstrating SAP AI Core capabilities using the SAP Cloud SDK for AI (JavaScript/TypeScript)

[![SAP AI Core](https://img.shields.io/badge/SAP-AI%20Core-0FAAFF?style=flat-square&logo=sap)](https://help.sap.com/docs/sap-ai-core)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js)](https://nodejs.org/)

---

## 📋 Table of Contents

- [Prerequisites](#-prerequisites)
- [Setup](#-setup)
- [Workshop Tasks](#-workshop-tasks)
- [Running the Examples](#-running-the-examples)
- [Resources](#-resources)

---

## 🔧 Prerequisites

### Development Environment

| Requirement | Description                                           |
| ----------- | ----------------------------------------------------- |
| **IDE**     | SAP Business Application Studio or Visual Studio Code |
| **Runtime** | Node.js 18+                                           |
| **CLI**     | Cloud Foundry CLI (`cf`) for authentication           |

### Required SAP BTP Services

- ✅ SAP AI Core instance with Generative AI Hub enabled
- ✅ Service key or binding for authentication

---

## 🚀 Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd ai-core-workshop-js
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Authentication Setup

#### Option A: Using SAP Business Application Studio (Recommended)

```bash
# Login to your Cloud Foundry space
cf login --sso

# List available services
cf services

# Bind to your AI Core instance (creates .cdsrc-private.json)
cds bind -2 <your-aicore-instance-name>
```

#### Option B: Manual Configuration

Create a `.cdsrc-private.json` file with your AI Core credentials:

```json
{
  "requires": {
    "AICORE": {
      "credentials": {
        "clientid": "your-client-id",
        "clientsecret": "your-client-secret",
        "url": "https://your-auth-url",
        "serviceurls": {
          "AI_API_URL": "https://your-ai-api-url"
        }
      }
    }
  }
}
```

---

## 📚 Workshop Tasks

The workshop consists of **6 progressive tasks**, each building on concepts from previous exercises.

|  #  | Task                                         |   Difficulty    | Description                                      |
| :-: | -------------------------------------------- | :-------------: | ------------------------------------------------ |
|  1  | [Chat Completion](1_ChatCompletion.js)       |    🟢 Basic     | Basic chat completion with OrchestrationClient   |
|  2  | [Orchestration Features](2_Orchestration.js) | 🟡 Intermediate | Templating, content filtering, data masking      |
|  3  | [Structured Outputs](3_StructuredOutputs.js) | 🟡 Intermediate | Type-safe JSON responses with Zod schemas        |
|  4  | [Multimodal Inputs](4_MultimodalInputs.js)   | 🟡 Intermediate | Image analysis with structured output            |
|  5  | [Handle Documents](5_HandleDocuments.js)     | 🟡 Intermediate | PDF extraction (direct & image-based approaches) |
|  6  | [AI Agent](6_Agent.js)                       |    🔴 Expert    | Tool calling and agent loops                     |

## 🏃 Running the Examples

All examples use the `cds bind --exec` pattern to inject SAP AI Core credentials:

```bash
# Run any task
cds bind --exec -- node <filename>.js

# Example
cds bind --exec -- node 1_ChatCompletion.js
# or via npm
npm run task1
```

---

## 📖 Resources

### Official Documentation

- [SAP AI Core Documentation](https://help.sap.com/docs/sap-ai-core)
- [SAP Cloud SDK for AI (JavaScript)](https://sap.github.io/ai-sdk/docs/js/overview-cloud-sdk-for-ai-js)
- [SAP AI Core Orchestration](https://sap.github.io/ai-sdk/docs/js/orchestration/chat-completion)
- [SAP AI SDK GitHub Repository](https://github.com/SAP/ai-sdk-js)

### Tutorials

- [Getting Started with SAP AI Core](https://developers.sap.com/group.sap-ai-core-generative.html)
- [Orchestration with Grounding](https://developers.sap.com/tutorials/ai-core-orchestration-grounding.html)
- [Consumption Options](https://developers.sap.com/tutorials/ai-core-orchestration-consumption-opt.html)

---

<p align="center">
  <strong>Happy Learning! 🚀</strong>
</p>
