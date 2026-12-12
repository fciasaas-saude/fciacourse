import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callAiCompletion, resolveAiConfig } from "../_shared/ai-client.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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
    const config = await resolveAiConfig(admin, body);

    const result = await callAiCompletion({
      config,
      messages: [{ role: "user", content: "Reply only: OK" }],
      maxTokens: 16,
      temperature: 0,
      timeoutMs: 15000,
    });

    if (!result.ok) {
      return new Response(
        JSON.stringify({
          ok: false,
          latencyMs: result.latencyMs,
          status: result.status,
          model: result.model,
          protocol: result.protocol,
          endpoint: result.endpoint,
          error: result.error || "Falha ao conectar ao gateway.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        latencyMs: result.latencyMs,
        model: result.model,
        protocol: result.protocol,
        endpoint: result.endpoint,
        reply: result.text || "OK",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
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
