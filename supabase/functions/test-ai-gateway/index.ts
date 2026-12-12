import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DEFAULT_GATEWAY_URL = "https://api.cosmospro.dev/v1/chat/completions";
const DEFAULT_MODEL_NAME = "claude-sonnet-4-5";

interface TestGatewayRequest {
  gateway_url?: string;
  api_key?: string;
  model_name?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Método não permitido" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const authHeader = req.headers.get("Authorization") ?? "";

    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Token de autenticação ausente." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Usuário não autenticado." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: superCheck } = await admin.rpc("is_super_admin", { _user_id: user.id });
    const isMasterEmail = user.email?.toLowerCase() === "fciaoficial@gmail.com";

    if (!superCheck && !isMasterEmail) {
      return new Response(JSON.stringify({ error: "Acesso restrito ao Super Admin." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body: TestGatewayRequest = await req.json().catch(() => ({}));

    const { data: dbSettings } = await admin
      .from("platform_ai_settings")
      .select("gateway_url, api_key, model_name")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const gatewayUrl =
      body.gateway_url?.trim() ||
      dbSettings?.gateway_url ||
      Deno.env.get("AI_GATEWAY_URL") ||
      DEFAULT_GATEWAY_URL;
    const apiKey =
      body.api_key?.trim() ||
      dbSettings?.api_key ||
      Deno.env.get("AI_GATEWAY_API_KEY") ||
      Deno.env.get("OPENAI_API_KEY") ||
      Deno.env.get("ANTHROPIC_API_KEY") ||
      "";
    const modelName =
      body.model_name?.trim() ||
      dbSettings?.model_name ||
      Deno.env.get("AI_MODEL_NAME") ||
      DEFAULT_MODEL_NAME;

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          ok: false,
          latencyMs: 0,
          model: modelName,
          error: "Nenhuma chave de API configurada para teste.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const start = Date.now();

    try {
      const gwRes = await fetch(gatewayUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: modelName,
          max_tokens: 8,
          temperature: 0,
          stream: false,
          messages: [{ role: "user", content: "Reply only: OK" }],
        }),
        signal: controller.signal,
      });

      const latencyMs = Date.now() - start;
      const rawText = await gwRes.text();

      if (!gwRes.ok) {
        let errDetail = `HTTP ${gwRes.status}`;
        try {
          const parsedErr = JSON.parse(rawText);
          errDetail =
            parsedErr?.error?.message ||
            parsedErr?.message ||
            parsedErr?.error ||
            `HTTP ${gwRes.status}: ${rawText.slice(0, 160)}`;
        } catch {
          if (rawText) errDetail = `HTTP ${gwRes.status}: ${rawText.slice(0, 160)}`;
        }

        return new Response(
          JSON.stringify({
            ok: false,
            latencyMs,
            status: gwRes.status,
            model: modelName,
            error: errDetail,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      let parsedOk: Record<string, unknown> = {};
      try {
        parsedOk = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        // fallback below
      }

      const choices = Array.isArray(parsedOk.choices)
        ? (parsedOk.choices as Array<{ message?: { content?: string } }>)
        : [];
      const reply = choices[0]?.message?.content?.trim() || "OK";

      return new Response(
        JSON.stringify({
          ok: true,
          latencyMs,
          model: (parsedOk.model as string | undefined) || modelName,
          reply,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    } catch (fetchErr) {
      const latencyMs = Date.now() - start;
      return new Response(
        JSON.stringify({
          ok: false,
          latencyMs,
          model: modelName,
          error: fetchErr instanceof Error ? fetchErr.message : "Erro de rede ao consultar gateway",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : "Erro interno",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
