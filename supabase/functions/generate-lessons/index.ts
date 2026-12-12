import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DEFAULT_GATEWAY_URL = "https://api.cosmospro.dev/v1/chat/completions";
const DEFAULT_MODEL_NAME = "claude-sonnet-4-5";

interface GenerateLessonsRequest {
  course_id?: string;
  module_id?: string;
  force?: boolean;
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

    const { course_id, module_id, force }: GenerateLessonsRequest = await req.json();
    if (!course_id && !module_id) {
      return new Response(
        JSON.stringify({ error: "Informe course_id ou module_id." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: aiSettings } = await admin
      .from("platform_ai_settings")
      .select("gateway_url, api_key, model_name")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const aiGatewayUrl =
      aiSettings?.gateway_url || Deno.env.get("AI_GATEWAY_URL") || DEFAULT_GATEWAY_URL;
    const aiKey =
      aiSettings?.api_key ||
      Deno.env.get("AI_GATEWAY_API_KEY") ||
      Deno.env.get("OPENAI_API_KEY") ||
      Deno.env.get("ANTHROPIC_API_KEY") ||
      "";
    const activeModel =
      aiSettings?.model_name || Deno.env.get("AI_MODEL_NAME") || DEFAULT_MODEL_NAME;

    if (!aiKey) {
      return new Response(
        JSON.stringify({
          error:
            "Chave de IA não configurada em platform_ai_settings nem nos secrets do Supabase.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    let modQuery = admin
      .from("course_modules")
      .select(
        "id, module_number, title, description, learning_objective, course_id, course_architectures!inner(id, course_projects!inner(organization_id))",
      )
      .order("sort_order", { ascending: true });

    if (module_id) {
      modQuery = modQuery.eq("id", module_id);
    } else if (course_id) {
      modQuery = modQuery.eq("course_id", course_id);
    }

    const { data: modules, error: modErr } = await modQuery;
    if (modErr || !modules || modules.length === 0) {
      return new Response(
        JSON.stringify({ error: "Nenhum módulo encontrado para o critério informado." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const firstArch = modules[0].course_architectures as unknown as {
      course_projects: { organization_id: string };
    };
    const organizationId = firstArch.course_projects.organization_id;

    // Verificar permissão do usuário na organização (ou super_admin)
    const { data: membership } = await admin
      .from("organization_members")
      .select("role")
      .eq("user_id", user.id)
      .eq("organization_id", organizationId)
      .maybeSingle();

    const { data: superCheck } = await admin.rpc("is_super_admin", { _user_id: user.id });
    if (!membership && !superCheck) {
      return new Response(JSON.stringify({ error: "Acesso negado à organização do curso." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = [];
    const errorsLog = [];

    for (const mod of modules) {
      const { data: latestVer } = await admin
        .from("module_versions")
        .select("version")
        .eq("module_id", mod.id)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestVer && !force) {
        continue;
      }

      const nextVersion = (latestVer?.version ?? 0) + 1;

      const { data: chunks } = await admin
        .from("source_chunks")
        .select("content, chunk_index")
        .eq("organization_id", organizationId)
        .limit(5);

      const ragChunks = chunks ?? [];
      const ragContext = ragChunks
        .map((c, idx) => `--- TRECHO ${idx + 1} (Chunk #${c.chunk_index}) ---\n${c.content}`)
        .join("\n\n");

      const systemPrompt = `Você é o Redator Pedagógico Master do FCIA Course Engine (metodologia Aprender -> Aplicar -> Evoluir).
Retorne APENAS JSON puro com:
{
  "introduction": "string",
  "markdown": "aula completa em markdown",
  "lessons": [{"lesson_number": 1, "title": "...", "duration_minutes": 15}],
  "blocks": [
    {"type": "theory", "title": "...", "content": "...", "key_points": ["..."]},
    {"type": "example", "title": "...", "scenario": "...", "solution": "...", "analysis": "..."},
    {"type": "activity", "title": "...", "instructions": "...", "expected_output": "...", "duration_minutes": 20},
    {"type": "common_mistake", "title": "...", "mistake": "...", "correction": "..."},
    {"type": "checklist", "title": "...", "items": ["..."]}
  ]
}`;

      const userPrompt = `MÓDULO: ${mod.title}\nOBJETIVO: ${mod.learning_objective}\nDESCRIÇÃO: ${mod.description ?? ""}\n\nRAG DA ORGANIZAÇÃO:\n${ragContext || "Sem chunks indexados; use rigor técnico executivo."}`;

      const aiRes = await fetch(aiGatewayUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${aiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: activeModel,
          stream: false,
          temperature: 0.4,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });

      const aiData = await aiRes.json();
      const rawContent = aiData.choices?.[0]?.message?.content;
      if (!rawContent) {
        errorsLog.push({ module: mod.title, reason: "Resposta vazia do gateway de IA." });
        continue;
      }

      const cleanJson = rawContent.replace(/```json/gi, "").replace(/```/g, "").trim();
      let generated: Record<string, unknown>;
      try {
        generated = JSON.parse(cleanJson);
      } catch {
        errorsLog.push({ module: mod.title, reason: "Falha ao analisar JSON gerado pela IA." });
        continue;
      }

      const { data: saved, error: saveErr } = await admin
        .from("module_versions")
        .insert({
          module_id: mod.id,
          version: nextVersion,
          content_markdown: typeof generated.markdown === "string" ? generated.markdown : null,
          content_jsonb: {
            introduction: typeof generated.introduction === "string" ? generated.introduction : "",
            blocks: Array.isArray(generated.blocks) ? generated.blocks : [],
            lessons: Array.isArray(generated.lessons) ? generated.lessons : [],
            sources_used: ragChunks.map((c) => c.chunk_index),
          },
          generation_metadata: {
            model_name: activeModel,
            chunks_count: ragChunks.length,
            generated_at: new Date().toISOString(),
          },
          created_by: user.id,
          status: "draft",
        })
        .select("id, module_id, version, status")
        .single();

      if (saveErr || !saved) {
        errorsLog.push({ module: mod.title, reason: saveErr?.message ?? "Erro ao salvar versão" });
      } else {
        results.push(saved);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed_count: results.length,
        modules: results,
        errors: errorsLog.length > 0 ? errorsLog : undefined,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
