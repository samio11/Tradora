import { GoogleGenAI } from "@google/genai";
import config from "../../app/config/index.js";
import { logger } from "../../app/config/logger.js";
import { AppError } from "../../app/errors/AppError.js";

export interface ChatMessageInput {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatCompletionResult {
  content: string;
  provider: string;
  model: string;
  tokensUsed?: number;
}

const callOpenAICompatibleChat = async (params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: ChatMessageInput[];
  providerLabel: string;
}): Promise<ChatCompletionResult> => {
  const response = await fetch(`${params.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
      ...(params.providerLabel === "openrouter"
        ? {
            "HTTP-Referer": config.FRONTEND_URL,
            "X-Title": "Tradora Supply Chain SaaS",
          }
        : {}),
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: 0.2,
      max_tokens: 1500,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown error");
    throw new AppError(
      502,
      `${params.providerLabel} chat completion failed (${response.status}): ${errText}`
    );
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { total_tokens?: number };
  };

  const content = json.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new AppError(502, `${params.providerLabel} returned an empty response`);
  }

  return {
    content,
    provider: params.providerLabel,
    model: params.model,
    tokensUsed: json.usage?.total_tokens,
  };
};

const callGeminiChat = async (messages: ChatMessageInput[]): Promise<ChatCompletionResult> => {
  if (!config.GEMINI_API_KEY) {
    throw new AppError(503, "GEMINI_API_KEY is not configured");
  }

  const ai = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY });
  const systemMsg = messages.find((m) => m.role === "system")?.content ?? "";
  const conversationText = messages
    .filter((m) => m.role !== "system")
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n\n");

  const response = await ai.models.generateContent({
    model: config.GEMINI_CHAT_MODEL,
    contents: conversationText,
    config: {
      systemInstruction: systemMsg,
      temperature: 0.2,
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new AppError(502, "Gemini returned an empty response");
  }

  return {
    content: text,
    provider: "gemini",
    model: config.GEMINI_CHAT_MODEL,
    tokensUsed: response.usageMetadata?.totalTokenCount,
  };
};

export const generateChatCompletion = async (
  messages: ChatMessageInput[]
): Promise<ChatCompletionResult> => {
  const providers: Array<() => Promise<ChatCompletionResult>> = [];

  if (config.AI_PROVIDER === "openrouter" && config.OPENROUTER_API_KEY) {
    providers.push(() =>
      callOpenAICompatibleChat({
        baseUrl: config.OPENROUTER_BASE_URL,
        apiKey: config.OPENROUTER_API_KEY,
        model: config.AI_TEXT_MODEL,
        messages,
        providerLabel: "openrouter",
      })
    );
  }
  if (config.AI_PROVIDER === "gemini" && config.GEMINI_API_KEY) {
    providers.push(() => callGeminiChat(messages));
  }
  if (config.AI_PROVIDER === "groq" && config.GROQ_API_KEY) {
    providers.push(() =>
      callOpenAICompatibleChat({
        baseUrl: "https://api.groq.com/openai/v1",
        apiKey: config.GROQ_API_KEY,
        model: "llama-3.3-70b-versatile",
        messages,
        providerLabel: "groq",
      })
    );
  }

  // Fallback chain across configured providers
  if (config.AI_PROVIDER !== "openrouter" && config.OPENROUTER_API_KEY) {
    providers.push(() =>
      callOpenAICompatibleChat({
        baseUrl: config.OPENROUTER_BASE_URL,
        apiKey: config.OPENROUTER_API_KEY,
        model: config.AI_TEXT_MODEL,
        messages,
        providerLabel: "openrouter",
      })
    );
  }
  if (config.AI_PROVIDER !== "gemini" && config.GEMINI_API_KEY) {
    providers.push(() => callGeminiChat(messages));
  }

  if (providers.length === 0) {
    throw new AppError(
      503,
      "No AI provider API key is configured. Set OPENROUTER_API_KEY or GEMINI_API_KEY."
    );
  }

  let lastError: unknown;
  for (const attempt of providers) {
    try {
      return await attempt();
    } catch (err) {
      lastError = err;
      logger.warn(
        { err: err instanceof Error ? err.message : err },
        "AI chat provider attempt failed, trying fallback if available"
      );
    }
  }

  throw lastError instanceof AppError
    ? lastError
    : new AppError(502, "All configured AI providers failed");
};

export const generateEmbedding = async (text: string): Promise<number[] | null> => {
  const clean = text.trim();
  if (!clean) return null;

  // Prefer OpenRouter embedding if configured
  if (config.OPENROUTER_API_KEY && config.AI_EMBEDDING_MODEL) {
    try {
      const response = await fetch(
        `${config.OPENROUTER_BASE_URL.replace(/\/$/, "")}/embeddings`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.OPENROUTER_API_KEY}`,
            "HTTP-Referer": config.FRONTEND_URL,
            "X-Title": "Tradora Supply Chain SaaS",
          },
          body: JSON.stringify({
            model: config.AI_EMBEDDING_MODEL,
            input: clean,
          }),
        }
      );

      if (response.ok) {
        const json = (await response.json()) as {
          data?: Array<{ embedding?: number[] }>;
        };
        const vec = json.data?.[0]?.embedding;
        if (Array.isArray(vec) && vec.length > 0) {
          return vec;
        }
      } else {
        const errBody = await response.text().catch(() => "");
        logger.warn(
          { status: response.status, errBody },
          "OpenRouter embedding request failed"
        );
      }
    } catch (err) {
      logger.warn({ err }, "OpenRouter embedding error");
    }
  }

  // Fallback to Gemini embedding if configured
  if (config.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY });
      const res = await ai.models.embedContent({
        model: config.GEMINI_EMBEDDING_MODEL,
        contents: clean,
      });
      const vec = res.embeddings?.[0]?.values;
      if (Array.isArray(vec) && vec.length > 0) {
        return vec;
      }
    } catch (err) {
      logger.warn({ err }, "Gemini embedding error");
    }
  }

  return null;
};
