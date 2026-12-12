import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Award, Building2, Ticket } from "lucide-react";

interface AuthShellProps {
  badge: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}

const VALUE_PILLS = [
  {
    icon: Building2,
    title: "Ambientes Exclusivos por Organização",
    description: "Ambiente exclusivo e seguro para cada empresa, clínica ou instituição.",
  },
  {
    icon: Ticket,
    title: "Acesso Instantâneo via Voucher",
    description: "Liberação controlada por lotes e códigos rastreáveis.",
  },
  {
    icon: Award,
    title: "Tutor IA & Certificação Verificável",
    description: "Aulas personalizadas com inteligência artificial e certificação automática.",
  },
];

export function AuthShell({ badge, title, subtitle, children }: AuthShellProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070C1B] px-4 py-10 text-slate-100 sm:px-6 lg:px-10">
      {/* Ambient radial gold & indigo glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/4 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.16),transparent_68%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-44 right-1/4 h-[560px] w-[560px] translate-x-1/3 rounded-full bg-[radial-gradient(circle,rgba(79,70,229,0.18),transparent_68%)] blur-3xl"
      />

      <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left Brand Lock (Desktop 7 cols, condensed header on mobile) */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-7 text-center lg:col-span-6 lg:text-left"
        >
          <div className="inline-flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4AF37]/40 bg-[#0D152B]/90 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.15),0_12px_30px_rgba(212,175,55,0.18)]">
              <svg viewBox="0 0 128 128" className="h-7 w-7" fill="none" aria-hidden="true">
                <path d="M32 36h64v14H48v16h36v14H48v24H32V36z" fill="#D4AF37" />
              </svg>
            </div>
            <div className="text-left">
              <span className="block text-xs font-semibold uppercase tracking-[0.22em] text-[#D4AF37]">
                FCIA Course Engine
              </span>
              <span className="text-xs text-slate-400">
                Aprender &rarr; Aplicar &rarr; Evoluir
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl font-medium tracking-[-0.03em] text-white sm:text-5xl lg:leading-[1.08]">
              Do caos à{" "}
              <span className="bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#D4AF37] bg-clip-text text-transparent">
                autoridade.
              </span>
            </h1>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-300/90 sm:text-base lg:mx-0">
              Transforme livros, acervos corporativos e diagnósticos reais em formações originais,
              estruturadas e aplicáveis com inteligência artificial.
            </p>
          </div>

          <div className="hidden space-y-3 lg:block">
            {VALUE_PILLS.map((pill, idx) => {
              const Icon = pill.icon;
              return (
                <motion.div
                  key={pill.title}
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.4,
                    delay: 0.08 * (idx + 1),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="flex items-start gap-3.5 rounded-2xl border border-[#D4AF37]/20 bg-[#0D152B]/65 p-4 backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{pill.title}</p>
                    <p className="text-xs text-slate-400">{pill.description}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Right Translucent Glass Card */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto w-full max-w-md lg:col-span-6 lg:max-w-lg"
        >
          <div className="rounded-3xl border border-[#D4AF37]/20 bg-[#0D152B]/75 p-7 backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_25px_60px_rgba(0,0,0,0.55)] sm:p-9">
            <div className="mb-6 space-y-2">
              <span className="inline-flex items-center rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#D4AF37]">
                {badge}
              </span>
              <h2 className="font-display text-2xl font-medium tracking-[-0.03em] text-white">{title}</h2>
              <p className="text-sm text-slate-400">{subtitle}</p>
            </div>

            {children}
          </div>
          <p className="mt-4 text-center text-xs tracking-wide text-slate-400/90">
            Ambiente Corporativo Isolado &bull; Certificação Verificável
          </p>
        </motion.div>
      </div>
    </div>
  );
}
