import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
});

export const signupSchema = z
  .object({
    email: z.string().email("Email inválido"),
    password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Senhas não conferem",
    path: ["confirmPassword"],
  });

export const voucherCodeSchema = z
  .string()
  .trim()
  .min(4, "Código deve ter pelo menos 4 caracteres")
  .max(32, "Código deve ter no máximo 32 caracteres")
  .regex(/^[A-Za-z0-9-]+$/, "Código deve conter apenas letras, números e hífens");

export const generateVoucherBatchSchema = z.object({
  batch_name: z.string().trim().min(2, "Nome do lote é obrigatório").max(100),
  quantity: z.number().int().min(1, "Quantidade mínima: 1").max(500, "Máximo por lote: 500"),
  max_uses: z.number().int().min(1).max(1000).default(1),
  course_id: z.string().uuid().optional().nullable(),
  expires_at: z.string().optional().nullable(),
});

export const createBriefingSchema = z.object({
  title: z.string().trim().min(3, "Título deve ter pelo menos 3 caracteres").max(255),
  problem_statement: z.string().trim().min(10, "Descreva o problema com pelo menos 10 caracteres"),
  target_audience: z.string().trim().min(3, "Público-alvo é obrigatório"),
  desired_outcome: z.string().trim().min(10, "Resultado desejado deve ser descritivo"),
  audience_level: z.string().max(100).optional().nullable(),
  requested_format: z.string().max(100).optional().nullable(),
  estimated_duration: z.number().int().positive().optional().nullable(),
  communication_tone: z.string().max(100).optional().nullable(),
  restrictions: z.string().optional().nullable(),
});

export const createKnowledgeSourceSchema = z.object({
  source_type: z.enum([
    "book",
    "article",
    "report",
    "video",
    "podcast",
    "internal_document",
    "legislation",
    "other",
  ]),
  title: z.string().trim().min(3, "Título deve ter pelo menos 3 caracteres").max(500),
  author: z.string().max(300).optional().nullable(),
  publisher: z.string().max(300).optional().nullable(),
  publication_year: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 1)
    .optional()
    .nullable(),
  language: z.string().min(2).max(10).default("pt-BR"),
  drive_file_id: z.string().max(255).optional().nullable(),
  drive_url: z.string().url("URL inválida").max(1000).optional().nullable().or(z.literal("")),
  rights_status: z
    .enum([
      "public_domain",
      "creative_commons",
      "licensed",
      "fair_use",
      "proprietary",
      "pending_review",
    ])
    .default("pending_review"),
  permission_notes: z.string().max(2000).optional().nullable(),
  page_count: z.number().int().positive().optional().nullable(),
});

export const MIN_PASSING_SCORE = 70;
