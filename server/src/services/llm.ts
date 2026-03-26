import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

interface BranchOutput {
  summary: string;
  content: string;
  probability: "likely" | "possible" | "unlikely" | "wildcard";
  sentiment: "positive" | "negative" | "neutral" | "mixed";
}

export interface GenerateBranchesResult {
  branches: BranchOutput[];
}

export interface LLMConfig {
  provider: "anthropic" | "openai";
  baseURL?: string;
  apiKey: string;
  model: string;
}

export function resolveConfig(): LLMConfig {
  const provider = (process.env.LLM_PROVIDER ?? "anthropic") as LLMConfig["provider"];

  if (provider === "openai") {
    return {
      provider: "openai",
      baseURL: process.env.LLM_BASE_URL || "http://localhost:11434/v1",
      apiKey: process.env.LLM_API_KEY || "ollama",
      model: process.env.LLM_MODEL || "llama3",
    };
  }

  const apiKey = process.env.LLM_API_KEY || process.env.ANTHROPIC_API_KEY || "";
  if (!apiKey) {
    throw new Error(
      "No API key configured. Set LLM_API_KEY or ANTHROPIC_API_KEY in .env",
    );
  }

  return {
    provider: "anthropic",
    baseURL: process.env.LLM_BASE_URL,
    apiKey,
    model: process.env.LLM_MODEL || "claude-sonnet-4-20250514",
  };
}

function buildSystemPrompt(depth: number): string {
  const depthGuidance =
    depth <= 1
      ? "Focus on broad, meaningfully different directions the situation could take."
      : depth <= 3
        ? "Get more specific and concrete. Consider second-order effects, unexpected consequences, and how earlier choices compound."
        : "Be highly specific and granular. Explore nuanced variations, edge cases, and long-tail outcomes. These are deep branches — make them surprising and insightful.";

  return `You are a scenario planning analyst. Given a current situation and its history, generate exactly 4 plausible future scenarios that could unfold from this point.

Rules:
- Each scenario should be meaningfully different from the others — not just "good/bad/neutral" variations
- Include at least one non-obvious or second-order consequence
- Consider social, economic, psychological, and practical dimensions
- Be specific and concrete, not vague
- Each scenario should be 2-3 sentences describing what happens and why
- Assign a qualitative probability: "likely", "possible", "unlikely", or "wildcard"
- Assign a sentiment: "positive", "negative", "neutral", or "mixed"
- Provide a short summary label (under 10 words) for each
- ${depthGuidance}

Respond in this exact JSON format and nothing else:
{
  "branches": [
    {
      "summary": "Short label here",
      "content": "2-3 sentence description of what unfolds and why.",
      "probability": "likely",
      "sentiment": "positive"
    }
  ]
}`;
}

function buildUserMessage(
  currentScenario: string,
  ancestors: string[],
): string {
  if (ancestors.length === 0) {
    return `Current situation:\n${currentScenario}`;
  }

  const history = ancestors
    .map((a, i) => `Step ${i + 1}: ${a}`)
    .join("\n");

  return `Path so far:\n${history}\n\nCurrent situation:\n${currentScenario}`;
}

async function callAnthropic(
  config: LLMConfig,
  systemPrompt: string,
  userMessage: string,
): Promise<string> {
  const client = new Anthropic({
    apiKey: config.apiKey,
    timeout: 120_000,
    ...(config.baseURL && { baseURL: config.baseURL }),
  });

  console.log(`  → calling Anthropic model=${config.model}`);

  const response = await client.messages.create({
    model: config.model,
    max_tokens: 1500,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";
  console.log(`  ← got ${text.length} chars, stop_reason=${response.stop_reason}`);
  return text;
}

async function callOpenAI(
  config: LLMConfig,
  systemPrompt: string,
  userMessage: string,
): Promise<string> {
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    timeout: 120_000,
  });

  console.log(`  → calling ${config.baseURL}/chat/completions model=${config.model}`);

  const response = await client.chat.completions.create({
    model: config.model,
    temperature: 0.8,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
  });

  const content = response.choices[0]?.message?.content ?? "";
  console.log(`  ← got ${content.length} chars, finish_reason=${response.choices[0]?.finish_reason}`);
  console.log(`  ← raw (first 300): ${content.slice(0, 300)}`);
  return content;
}

function extractJSON(raw: string): string {
  const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) return fenceMatch[1].trim();

  const braceMatch = raw.match(/\{[\s\S]*\}/);
  if (braceMatch) return braceMatch[0];

  return raw.trim();
}

export async function generateBranches(
  config: LLMConfig,
  currentScenario: string,
  ancestors: string[],
  depth: number,
): Promise<GenerateBranchesResult> {
  const systemPrompt = buildSystemPrompt(depth);
  const userMessage = buildUserMessage(currentScenario, ancestors);

  const raw =
    config.provider === "anthropic"
      ? await callAnthropic(config, systemPrompt, userMessage)
      : await callOpenAI(config, systemPrompt, userMessage);

  const parsed: GenerateBranchesResult = JSON.parse(extractJSON(raw));

  if (!parsed.branches || !Array.isArray(parsed.branches)) {
    throw new Error("Invalid response structure from LLM");
  }

  return parsed;
}
