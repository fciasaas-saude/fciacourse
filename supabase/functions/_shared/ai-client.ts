import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export const DEFAULT_GATEWAY_URL = "https://br1-api.cosmospro.dev/v1/messages";
export const DEFAULT_MODEL_NAME = "claude-sonnet-4-5";

export interface ResolvedAiConfig {
  gatewayUrl: string;
  apiKey: string;
  modelName: string;
  protocol: "anthropic" | "openai";
  endpoint: string;
}

export interface AiCompletionParams {
  config: ResolvedAiConfig;
  system?: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export interface AiCompletionResult {
  ok: boolean;
  status: number;
  latencyMs: number;
  model: string;
  text: string;
  error?: string;
  protocol: "anthropic" | "openai";
  endpoint: string;
}

export function isAnthropicProtocol(rawUrl: string): boolean {
  const lower = rawUrl.trim().toLowerCase();
  return (
    lower.includes("cosmospro.dev") ||
    lower.includes("api.anthropic.com") ||
    /\/messages\/?$/.test(lower)
  );
}

export function normalizeGatewayUrl(rawUrl: string): {
  protocol: "anthropic" | "openai";
  endpoint: string;
} {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (!trimmed) {
    return { protocol: "anthropic", endpoint: DEFAULT_GATEWAY_URL };
  }

  const parsed = new URL(trimmed);
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("URL do Gateway deve iniciar com http:// ou https://");
  }

  if (isAnthropicProtocol(trimmed)) {
    // Caso tenha ficado /v1/chat/completions em um host cosmospro.dev, corrige para /v1/messages
    if (
      parsed.hostname.toLowerCase().includes("cosmospro.dev") &&
      /\/v1\/chat\/completions$/i.test(parsed.pathname)
    ) {
      parsed.pathname = parsed.pathname.replace(/\/v1\/chat\/completions$/i, "/v1/messages");
      return { protocol: "anthropic", endpoint: parsed.toString() };
    }
    if (/\/v1\/messages$/i.test(parsed.pathname) || /\/messages$/i.test(parsed.pathname)) {
      return { protocol: "anthropic", endpoint: parsed.toString() };
    }
    if (/\/v1$/i.test(parsed.pathname)) {
      parsed.pathname = `${parsed.pathname}/messages`;
      return { protocol: "anthropic", endpoint: parsed.toString() };
    }
    const basePath = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/+$/, "");
    parsed.pathname = `${basePath}/v1/messages`;
    return { protocol: "anthropic", endpoint: parsed.toString() };
  }

  // OpenAI-compatible
  if (/\/chat\/completions$/i.test(parsed.pathname)) {
    return { protocol: "openai", endpoint: parsed.toString() };
  }
  if (/\/v1$/i.test(parsed.pathname)) {
    parsed.pathname = `${parsed.pathname}/chat/completions`;
    return { protocol: "openai", endpoint: parsed.toString() };
  }
  const basePath = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/+$/, "");
  parsed.pathname = `${basePath}/v1/chat/completions`;
  return { protocol: "openai", endpoint: parsed.toString() };
}

export async function resolveAiConfig(
  admin: SupabaseClient,
  overrides?: {
    gateway_url?: string;
    api_key?: string;
    model_name?: string;
  },
): Promise<ResolvedAiConfig> {
  const { data: dbSettings } = await admin
    .from("platform_ai_settings")
    .select("gateway_url, api_key, model_name")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const rawUrl = String(
    overrides?.gateway_url?.trim() ||
      dbSettings?.gateway_url?.trim() ||
      Deno.env.get("AI_GATEWAY_URL")?.trim() ||
      Deno.env.get("COSMOSPRO_GATEWAY_URL")?.trim() ||
      DEFAULT_GATEWAY_URL,
  ).trim();

  const apiKey = String(
    overrides?.api_key?.trim() ||
      dbSettings?.api_key?.trim() ||
      Deno.env.get("AI_GATEWAY_API_KEY")?.trim() ||
      Deno.env.get("COSMOSPRO_API_KEY")?.trim() ||
      Deno.env.get("ANTHROPIC_API_KEY")?.trim() ||
      Deno.env.get("OPENAI_API_KEY")?.trim() ||
      "",
  ).trim();

  const modelName = String(
    overrides?.model_name?.trim() ||
      dbSettings?.model_name?.trim() ||
      Deno.env.get("AI_MODEL_NAME")?.trim() ||
      Deno.env.get("COSMOSPRO_MODEL")?.trim() ||
      DEFAULT_MODEL_NAME,
  ).trim();

  const { protocol, endpoint } = normalizeGatewayUrl(rawUrl);

  return {
    gatewayUrl: rawUrl,
    apiKey,
    modelName,
    protocol,
    endpoint,
  };
}

function maskKeyInText(text: string, apiKey: string): string {
  const withoutExact = apiKey ? text.split(apiKey).join("[chave]") : text;
  return withoutExact.replace(/(sk-ant-[\w-]+|sk-[\w-]{4,}|Bearer\s+\S+)/gi, "[chave]");
}

export async function callAiCompletion(params: AiCompletionParams): Promise<AiCompletionResult> {
  const { config, system, messages, maxTokens = 1500, temperature = 0.4, timeoutMs = 45000 } = params;
  const start = Date.now();

  if (!config.apiKey) {
    return {
      ok: false,
      status: 0,
      latencyMs: 0,
      model: config.modelName,
      text: "",
      error: "Chave de API não configurada em platform_ai_settings nem nos secrets.",
      protocol: config.protocol,
      endpoint: config.endpoint,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const isAnthropic = config.protocol === "anthropic";
    const headers: Record<string, string> = isAnthropic
      ? {
          "content-type": "application/json",
          "x-api-key": config.apiKey,
          "anthropic-version": "2023-06-01",
        }
      : {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        };

    const body = isAnthropic
      ? {
          model: config.modelName,
          max_tokens: maxTokens,
          ...(system ? { system } : {}),
          messages,
        }
      : {
          model: config.modelName,
          max_tokens: maxTokens,
          temperature,
          stream: false,
          messages: [
            ...(system ? [{ role: "system", content: system }] : []),
            ...messages,
          ],
        };

    const res = await fetch(config.endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const latencyMs = Date.now() - start;
    const rawText = await res.text();

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const parsedErr = JSON.parse(rawText);
        detail =
          parsedErr?.error?.message ||
          parsedErr?.message ||
          parsedErr?.error ||
          `HTTP ${res.status}: ${rawText.slice(0, 200)}`;
      } catch {
        if (rawText) detail = `HTTP ${res.status}: ${rawText.slice(0, 200)}`;
      }
      return {
        ok: false,
        status: res.status,
        latencyMs,
        model: config.modelName,
        text: "",
        error: maskKeyInText(String(detail), config.apiKey),
        protocol: config.protocol,
        endpoint: config.endpoint,
      };
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    let text = "";
    if (isAnthropic) {
      const blocks = Array.isArray(parsed.content)
        ? (parsed.content as Array<{ type?: string; text?: string }>)
        : [];
      text = blocks
        .filter((b) => b.type === "text" || typeof b.text === "string")
        .map((b) => b.text ?? "")
        .join("\n")
        .trim();
    } else {
      const choices = Array.isArray(parsed.choices)
        ? (parsed.choices as Array<{ message?: { content?: string } }>)
        : [];
      text = String(choices[0]?.message?.content ?? "").trim();
    }

    return {
      ok: true,
      status: res.status,
      latencyMs,
      model: (parsed.model as string | undefined) || config.modelName,
      text,
      protocol: config.protocol,
      endpoint: config.endpoint,
    };
  } catch (err) {
    const latencyMs = Date.now() - start;
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? `Timeout após ${Math.round(timeoutMs / 1000)}s ao conectar em ${config.endpoint}`
        : err instanceof Error
          ? err.message
          : "Erro de rede ao chamar gateway";
    return {
      ok: false,
      status: 0,
      latencyMs,
      model: config.modelName,
      text: "",
      error: maskKeyInText(msg, config.apiKey),
      protocol: config.protocol,
      endpoint: config.endpoint,
    };
  } finally {
    clearTimeout(timer);
  }
}
