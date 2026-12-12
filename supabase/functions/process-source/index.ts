import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { create, getNumericDate } from "https://deno.land/x/djwt@v2.8/mod.ts";
import { Buffer } from "node:buffer";
import pdfParse from "npm:pdf-parse@1.1.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface ProcessSourceRequest {
  source_id: string;
  organization_id: string;
}

async function resolveGoogleAccessToken(): Promise<string> {
  const staticToken = Deno.env.get("GOOGLE_DRIVE_ACCESS_TOKEN");
  if (staticToken) return staticToken;

  const clientEmail = Deno.env.get("GOOGLE_SERVICE_ACCOUNT_EMAIL") ?? "";
  const privateKeyRaw = Deno.env.get("GOOGLE_PRIVATE_KEY") ?? "";
  if (!clientEmail || !privateKeyRaw) {
    throw new Error("Credenciais do Google Drive não configuradas.");
  }

  const cleanKey = privateKeyRaw
    .replace(/\\n/g, "\n")
    .replace("-----BEGIN PRIVATE KEY-----", "")
    .replace("-----END PRIVATE KEY-----", "")
    .replace(/\s/g, "");

  const binaryDer = Uint8Array.from(atob(cleanKey), (c) => c.charCodeAt(0));
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    binaryDer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const jwt = await create(
    { alg: "RS256", typ: "JWT" },
    {
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/drive.readonly",
      aud: "https://oauth2.googleapis.com/token",
      exp: getNumericDate(3600),
      iat: getNumericDate(0),
    },
    cryptoKey,
  );

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  const tokenData = await tokenRes.json();
  if (!tokenRes.ok) {
    throw new Error(`Falha ao autenticar Google Drive: ${tokenData.error_description || tokenData.error}`);
  }
  return tokenData.access_token;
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

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, supabaseKey);

  let currentSourceId: string | null = null;

  try {
    const { source_id, organization_id }: ProcessSourceRequest = await req.json();
    if (!source_id || !organization_id) {
      throw new Error("source_id e organization_id são obrigatórios");
    }
    currentSourceId = source_id;

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");

    const { data: aiSettings } = await supabase
      .from("platform_ai_settings")
      .select("gateway_url, api_key, model_name")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const gatewayUrl = aiSettings?.gateway_url || Deno.env.get("AI_GATEWAY_URL") || "";
    const gatewayApiKey =
      aiSettings?.api_key || Deno.env.get("AI_GATEWAY_API_KEY") || "";
    const configuredModel =
      aiSettings?.model_name || Deno.env.get("AI_MODEL_NAME") || "claude-sonnet-4-5";

    await supabase
      .from("knowledge_sources")
      .update({ processing_status: "extracting", updated_at: new Date().toISOString() })
      .eq("id", source_id)
      .eq("organization_id", organization_id);

    const { data: source, error: sourceError } = await supabase
      .from("knowledge_sources")
      .select("*")
      .eq("id", source_id)
      .eq("organization_id", organization_id)
      .single();

    if (sourceError || !source) {
      throw new Error(`Fonte não encontrada: ${sourceError?.message}`);
    }
    if (!source.drive_file_id) {
      throw new Error("Fonte não possui drive_file_id vinculado.");
    }

    const googleToken = await resolveGoogleAccessToken();
    const fileRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${source.drive_file_id}?alt=media`,
      { headers: { Authorization: `Bearer ${googleToken}` } },
    );
    if (!fileRes.ok) {
      throw new Error(`Falha ao baixar do Drive: ${fileRes.statusText}`);
    }

    const arrayBuffer = await fileRes.arrayBuffer();
    const pdfData = await pdfParse(Buffer.from(arrayBuffer));
    const rawText: string = pdfData.text || "";
    const totalPages: number = pdfData.numpages || 1;

    await supabase
      .from("knowledge_sources")
      .update({
        processing_status: "generating_cards",
        page_count: totalPages,
        updated_at: new Date().toISOString(),
      })
      .eq("id", source.id);

    const { data: latestCard } = await supabase
      .from("source_knowledge_cards")
      .select("version")
      .eq("source_id", source.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVersion = (latestCard?.version ?? 0) + 1;
    const useGateway = Boolean(gatewayUrl && gatewayApiKey);
    const modelName = useGateway
      ? configuredModel
      : ANTHROPIC_API_KEY
        ? "claude-3-haiku-20240307"
        : "fallback-extractor";

    let cardFields = {
      thesis: `Tese extraída de "${source.title}" (${totalPages} páginas).`,
      teaching_goal: "Aplicar os princípios centrais da obra no contexto educacional FCIA.",
      principles: [] as unknown[],
      concepts: [] as unknown[],
      method_summary: {} as Record<string, unknown>,
      limitations: [] as unknown[],
      fcia_direction: "Aprender -> Aplicar -> Evoluir",
    };

    const cardPrompt = `Retorne APENAS um JSON válido com os campos: thesis (string), teaching_goal (string), principles (array de strings), concepts (array de objetos {concept, definition}), method_summary (objeto {summary, steps}), limitations (array de strings), fcia_direction (string). Texto:\n\n${rawText.substring(0, 12000)}`;

    if (useGateway && rawText.trim().length > 0) {
      const gwRes = await fetch(gatewayUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${gatewayApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: configuredModel,
          stream: false,
          temperature: 0.2,
          messages: [{ role: "user", content: cardPrompt }],
        }),
      });

      if (gwRes.ok) {
        const gwData = await gwRes.json();
        const rawJson = (gwData.choices?.[0]?.message?.content ?? "")
          .replace(/```json/gi, "")
          .replace(/```/g, "")
          .trim();
        try {
          const parsed = JSON.parse(rawJson);
          cardFields = {
            thesis: parsed.thesis || parsed.central_thesis || cardFields.thesis,
            teaching_goal: parsed.teaching_goal || cardFields.teaching_goal,
            principles: Array.isArray(parsed.principles) ? parsed.principles : [],
            concepts: Array.isArray(parsed.concepts)
              ? parsed.concepts
              : Array.isArray(parsed.key_concepts)
                ? parsed.key_concepts
                : [],
            method_summary:
              typeof parsed.method_summary === "object" && parsed.method_summary !== null
                ? parsed.method_summary
                : parsed.method
                  ? { summary: parsed.method }
                  : {},
            limitations: Array.isArray(parsed.limitations) ? parsed.limitations : [],
            fcia_direction: parsed.fcia_direction || cardFields.fcia_direction,
          };
        } catch (parseErr) {
          console.error("Gateway JSON parse falhou:", parseErr);
        }
      }
    } else if (ANTHROPIC_API_KEY && rawText.trim().length > 0) {
      const claudeRes = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: modelName,
          max_tokens: 1500,
          messages: [
            {
              role: "user",
              content: cardPrompt,
            },
          ],
        }),
      });

      if (claudeRes.ok) {
        const claudeData = await claudeRes.json();
        const rawJson = (claudeData.content?.[0]?.text ?? "")
          .replace(/```json/gi, "")
          .replace(/```/g, "")
          .trim();
        try {
          const parsed = JSON.parse(rawJson);
          cardFields = {
            thesis: parsed.thesis || parsed.central_thesis || cardFields.thesis,
            teaching_goal: parsed.teaching_goal || cardFields.teaching_goal,
            principles: Array.isArray(parsed.principles) ? parsed.principles : [],
            concepts: Array.isArray(parsed.concepts)
              ? parsed.concepts
              : Array.isArray(parsed.key_concepts)
                ? parsed.key_concepts
                : [],
            method_summary:
              typeof parsed.method_summary === "object" && parsed.method_summary !== null
                ? parsed.method_summary
                : parsed.method
                  ? { summary: parsed.method }
                  : {},
            limitations: Array.isArray(parsed.limitations) ? parsed.limitations : [],
            fcia_direction: parsed.fcia_direction || cardFields.fcia_direction,
          };
        } catch (parseErr) {
          console.error("Claude JSON parse falhou:", parseErr);
        }
      }
    }

    const { error: cardError } = await supabase.from("source_knowledge_cards").insert({
      source_id: source.id,
      model_name: modelName,
      thesis: cardFields.thesis,
      teaching_goal: cardFields.teaching_goal,
      principles: cardFields.principles,
      concepts: cardFields.concepts,
      method_summary: cardFields.method_summary,
      limitations: cardFields.limitations,
      fcia_direction: cardFields.fcia_direction,
      version: nextVersion,
    });

    if (cardError) {
      throw new Error(`Erro Ficha: ${cardError.message}`);
    }

    const chunks = rawText
      .split(/\n{2,}/)
      .map((c) => c.trim())
      .filter((c) => c.length > 100);

    await supabase.from("source_chunks").delete().eq("source_id", source.id);

    for (let i = 0; i < chunks.length; i++) {
      const chunkText = chunks[i].substring(0, 8000);
      let embedding: number[] | null = null;

      if (OPENAI_API_KEY) {
        const embedRes = await fetch("https://api.openai.com/v1/embeddings", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${OPENAI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ input: chunkText, model: "text-embedding-3-small" }),
        });
        if (embedRes.ok) {
          const embedData = await embedRes.json();
          embedding = embedData.data?.[0]?.embedding ?? null;
        }
      }

      const { error: chunkErr } = await supabase.from("source_chunks").insert({
        source_id: source.id,
        organization_id,
        chunk_index: i,
        content: chunkText,
        token_count: Math.ceil(chunkText.length / 4),
        embedding,
      });
      if (chunkErr) {
        throw new Error(`Erro ao salvar chunk #${i}: ${chunkErr.message}`);
      }
    }

    await supabase
      .from("knowledge_sources")
      .update({
        processing_status: "completed",
        page_count: totalPages,
        updated_at: new Date().toISOString(),
      })
      .eq("id", source.id);

    return new Response(
      JSON.stringify({
        success: true,
        source_id: source.id,
        status: "completed",
        chunks_count: chunks.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro inesperado";
    if (currentSourceId) {
      await supabase
        .from("knowledge_sources")
        .update({ processing_status: "failed", updated_at: new Date().toISOString() })
        .eq("id", currentSourceId);
    }
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
