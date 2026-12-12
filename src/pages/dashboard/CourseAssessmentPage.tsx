import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Award, ClipboardCheck, Loader2, Plus, Send } from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import { MIN_PASSING_SCORE } from "@/lib/validations/schemas";
import type { AssessmentAttempt, Enrollment, Question, QuestionBank } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-fields";

function generateVerificationCode(): string {
  const bytes = new Uint8Array(4);
  window.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `FCIA-CERT-${hex}`;
}

export function CourseAssessmentPage() {
  const { id: courseId } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { activeOrgId, activeRole, isSuperAdmin } = useOrganization();

  const [courseTitle, setCourseTitle] = useState("");
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [bank, setBank] = useState<QuestionBank | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showAddQ, setShowAddQ] = useState(false);
  const [qText, setQText] = useState("");
  const [qOpts, setQOpts] = useState("Opção A\nOpção B\nOpção C");
  const [qCorrect, setQCorrect] = useState("Opção A");
  const [savingQ, setSavingQ] = useState(false);

  const canAuthor =
    isSuperAdmin ||
    activeRole === "content_director" ||
    activeRole === "editor" ||
    activeRole === "researcher";

  const loadData = useCallback(async () => {
    if (!supabase || !courseId || !activeOrgId || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const [courseRes, enrollRes, bankRes] = await Promise.all([
      supabase.from("course_architectures").select("title").eq("id", courseId).maybeSingle(),
      supabase
        .from("enrollments")
        .select("*")
        .eq("user_id", user.id)
        .eq("course_id", courseId)
        .maybeSingle(),
      supabase
        .from("question_banks")
        .select("*")
        .eq("organization_id", activeOrgId)
        .eq("course_id", courseId)
        .limit(1)
        .maybeSingle(),
    ]);

    setCourseTitle((courseRes.data?.title as string | undefined) ?? "Curso");
    const enr = (enrollRes.data as Enrollment | null) ?? null;
    setEnrollment(enr);

    const qb = (bankRes.data as QuestionBank | null) ?? null;
    setBank(qb);

    if (qb) {
      const qRes = await supabase
        .from("questions")
        .select("*")
        .eq("bank_id", qb.id)
        .order("created_at", { ascending: true });
      setQuestions((qRes.data ?? []) as Question[]);
    } else {
      setQuestions([]);
    }

    if (enr) {
      const attRes = await supabase
        .from("assessment_attempts")
        .select("*")
        .eq("enrollment_id", enr.id)
        .eq("course_id", courseId)
        .order("attempt_number", { ascending: false });
      setAttempts((attRes.data ?? []) as AssessmentAttempt[]);
    } else {
      setAttempts([]);
    }

    setLoading(false);
  }, [courseId, activeOrgId, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleAddQuestion(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !activeOrgId || !courseId || !user) return;
    setSavingQ(true);
    setError(null);

    let bankId = bank?.id;
    if (!bankId) {
      const { data: newBank, error: bankErr } = await supabase
        .from("question_banks")
        .insert({
          organization_id: activeOrgId,
          course_id: courseId,
          title: `Banco de Questões — ${courseTitle}`,
          created_by: user.id,
        })
        .select("id")
        .single();
      if (bankErr || !newBank) {
        setError(bankErr?.message ?? "Erro ao criar banco de questões.");
        setSavingQ(false);
        return;
      }
      bankId = newBank.id;
    }

    const opts = qOpts
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const { error: qErr } = await supabase.from("questions").insert({
      bank_id: bankId,
      question_type: "multiple_choice",
      content: qText.trim(),
      options: opts,
      correct_answer: qCorrect.trim(),
      points: 1,
    });

    if (qErr) {
      setError(qErr.message);
    } else {
      setQText("");
      setShowAddQ(false);
      await loadData();
    }
    setSavingQ(false);
  }

  async function handleSubmitExam(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !courseId || !activeOrgId || !user) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);

    let activeEnrollment = enrollment;
    if (!activeEnrollment) {
      const { data: newEnr, error: enrErr } = await supabase
        .from("enrollments")
        .insert({
          user_id: user.id,
          course_id: courseId,
          organization_id: activeOrgId,
          status: "active",
        })
        .select("*")
        .single();
      if (enrErr || !newEnr) {
        setError(enrErr?.message ?? "Erro ao matricular antes da prova.");
        setSubmitting(false);
        return;
      }
      activeEnrollment = newEnr as Enrollment;
    }

    let totalPoints = 0;
    let earnedPoints = 0;
    let correctCount = 0;

    for (const q of questions) {
      totalPoints += Number(q.points || 1);
      const expected = typeof q.correct_answer === "string" ? q.correct_answer : JSON.stringify(q.correct_answer);
      if ((answers[q.id] ?? "") === expected) {
        earnedPoints += Number(q.points || 1);
        correctCount++;
      }
    }

    const score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
    const passed = score >= MIN_PASSING_SCORE;
    const attemptNumber = (attempts[0]?.attempt_number ?? 0) + 1;

    const { error: attErr } = await supabase.from("assessment_attempts").insert({
      enrollment_id: activeEnrollment.id,
      course_id: courseId,
      attempt_number: attemptNumber,
      total_questions: questions.length,
      correct_answers: correctCount,
      score,
      passed,
      answers,
      submitted_at: new Date().toISOString(),
      graded_at: new Date().toISOString(),
    });

    if (attErr) {
      setError(attErr.message);
      setSubmitting(false);
      return;
    }

    if (passed) {
      await supabase
        .from("enrollments")
        .update({ status: "completed", completed_at: new Date().toISOString(), progress_percentage: 100 })
        .eq("id", activeEnrollment.id);

      const { data: existingCert } = await supabase
        .from("certificates")
        .select("id")
        .eq("enrollment_id", activeEnrollment.id)
        .maybeSingle();

      if (!existingCert) {
        await supabase.from("certificates").insert({
          enrollment_id: activeEnrollment.id,
          user_id: user.id,
          course_id: courseId,
          organization_id: activeOrgId,
          verification_code: generateVerificationCode(),
          final_score: score,
          completion_date: new Date().toISOString().slice(0, 10),
          metadata: { course_title: courseTitle },
        });
      }
      setFeedback(`Aprovado com ${score}%! Certificado emitido automaticamente.`);
    } else {
      setFeedback(`Nota obtida: ${score}%. Mínimo exigido: ${MIN_PASSING_SCORE}%.`);
    }

    await loadData();
    setSubmitting(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-[280px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>Avaliação &amp; Certificação</Badge>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <ClipboardCheck className="h-7 w-7 text-primary" />
            Avaliação: {courseTitle}
          </h1>
          <p className="text-sm text-muted-foreground">
            Nota mínima de aprovação: {MIN_PASSING_SCORE}%. Aprovação emite certificado automático.
          </p>
        </div>

        <div className="flex gap-2">
          {canAuthor && (
            <Button variant="outline" size="sm" onClick={() => setShowAddQ((v) => !v)}>
              <Plus className="h-4 w-4" /> Adicionar Questão
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard/courses">
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {feedback}{" "}
          <Link to="/dashboard/certificates" className="underline">
            Ver Certificados
          </Link>
        </div>
      )}

      {showAddQ && canAuthor && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle>Nova Questão de Múltipla Escolha</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddQuestion} className="space-y-4">
              <div>
                <Label htmlFor="qText">Enunciado *</Label>
                <Input id="qText" value={qText} onChange={(e) => setQText(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="qOpts">Opções (1 por linha) *</Label>
                <textarea
                  id="qOpts"
                  rows={3}
                  value={qOpts}
                  onChange={(e) => setQOpts(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background/70 p-3 text-sm"
                  required
                />
              </div>
              <div>
                <Label htmlFor="qCorrect">Resposta Correta (texto exato de uma opção) *</Label>
                <Input
                  id="qCorrect"
                  value={qCorrect}
                  onChange={(e) => setQCorrect(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={savingQ}>
                {savingQ ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar Questão"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Prova ({questions.length} questões)</CardTitle>
          <CardDescription>Selecione as alternativas e envie suas respostas.</CardDescription>
        </CardHeader>
        <CardContent>
          {questions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhuma questão cadastrada neste curso ainda.
            </p>
          ) : (
            <form onSubmit={handleSubmitExam} className="space-y-6">
              {questions.map((q, idx) => (
                <div key={q.id} className="space-y-2 rounded-xl border border-border bg-surface/60 p-4">
                  <p className="font-semibold text-foreground">
                    {idx + 1}. {q.content}
                  </p>
                  <div className="space-y-1.5">
                    {(Array.isArray(q.options) ? q.options : []).map((opt) => (
                      <label key={opt} className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          value={opt}
                          checked={answers[q.id] === opt}
                          onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          className="accent-primary"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Corrigindo...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" /> Enviar Avaliação
                  </>
                )}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {attempts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-primary" />
              Histórico de Tentativas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {attempts.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl border border-border px-4 py-2.5">
                <span>
                  Tentativa #{a.attempt_number} &bull; {a.correct_answers}/{a.total_questions} acertos
                </span>
                <Badge className={a.passed ? "text-emerald-400" : "text-red-400"}>
                  {a.score}% {a.passed ? "(Aprovado)" : "(Reprovado)"}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
