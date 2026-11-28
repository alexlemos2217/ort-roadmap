"use client";

import { useMemo, useState } from "react";
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  Trash2,
  ShieldAlert,
} from "lucide-react";
import type {
  CourseStudyWorkspace,
  QuizQuestion,
  QuizTypeOption,
  StoredPdfDocument,
} from "@/domain/types";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import { Badge, Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface Props {
  courseId: string;
  courseName: string;
  workspace: CourseStudyWorkspace;
  selectedPdfs: StoredPdfDocument[];
}

export function QuizSimulatorPanel({
  courseId,
  courseName,
  workspace,
  selectedPdfs,
}: Props) {
  const recordMistake = useRoadmapStore((s) => s.recordMistake);
  const toggleMistakeResolved = useRoadmapStore((s) => s.toggleMistakeResolved);
  const deleteMistake = useRoadmapStore((s) => s.deleteMistake);

  const [count, setCount] = useState<5 | 10 | 15>(5);
  const [questionType, setQuestionType] = useState<QuizTypeOption>("mixed");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isMistakeSession, setIsMistakeSession] = useState(false);

  const mistakes = workspace.mistakes ?? [];
  const unresolvedMistakes = useMemo(
    () => mistakes.filter((m) => !m.resolved),
    [mistakes]
  );

  const generateQuiz = async (mistakesMode: boolean) => {
    setError(null);
    setLoading(true);
    setFinished(false);
    setCurrentIndex(0);
    setSelectedOption(null);
    setCorrectCount(0);
    setIsMistakeSession(mistakesMode);

    try {
      const res = await fetch("/api/study/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseName,
          documents: selectedPdfs.map((d) => ({
            fileName: d.fileName,
            category: d.category,
            text: d.text,
          })),
          count: mistakesMode ? Math.min(10, Math.max(3, unresolvedMistakes.length)) : count,
          questionType,
          mistakesMode,
          mistakes: mistakesMode
            ? unresolvedMistakes.map((m) => ({
                question: m.question,
                concept: m.concept,
                userAnswer: m.userAnswer,
                correctAnswer: m.correctAnswer,
              }))
            : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo generar el simulacro.");
      }
      setQuestions(data.questions ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error generando el simulacro."
      );
    } finally {
      setLoading(false);
    }
  };

  const currentQuestion = questions[currentIndex];

  const handleAnswer = (optionIdx: number) => {
    if (selectedOption !== null || !currentQuestion) return;
    setSelectedOption(optionIdx);

    const isCorrect = optionIdx === currentQuestion.correctIndex;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
    } else {
      recordMistake(courseId, {
        question: currentQuestion.question,
        concept: currentQuestion.concept,
        userAnswer: currentQuestion.options[optionIdx] ?? "—",
        correctAnswer:
          currentQuestion.options[currentQuestion.correctIndex] ?? "—",
        explanation: currentQuestion.explanation,
        sourceDoc: `${currentQuestion.sourceDoc} (${currentQuestion.sourceSection})`,
      });
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Generator Controls */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#111215] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Simulacro de Parcial con Gemini
            </h3>
            <p className="text-[11px] text-zinc-500">
              Corrección inmediata con explicación paso a paso basada en tus PDFs
            </p>
          </div>
          <Badge variant="neutral">
            {selectedPdfs.length} PDF{selectedPdfs.length === 1 ? "" : "s"} en
            contexto
          </Badge>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-zinc-950 p-1">
            {([5, 10, 15] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCount(n)}
                className={cn(
                  "rounded-md px-2.5 py-1 font-mono text-xs font-medium cursor-pointer",
                  count === n
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                {n} preg.
              </button>
            ))}
          </div>

          <select
            value={questionType}
            onChange={(e) => setQuestionType(e.target.value as QuizTypeOption)}
            className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
          >
            <option value="mixed">Mixto (MC + V/F)</option>
            <option value="mc">Multiple Choice</option>
            <option value="tf">Verdadero / Falso</option>
          </select>

          <Button
            variant="primary"
            size="sm"
            disabled={loading || selectedPdfs.length === 0}
            onClick={() => generateQuiz(false)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {loading ? "Generando..." : "Generar Simulacro"}
          </Button>

          {unresolvedMistakes.length > 0 && (
            <Button
              variant="amber"
              size="sm"
              disabled={loading}
              onClick={() => generateQuiz(true)}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Practicar solo mis errores ({unresolvedMistakes.length})
            </Button>
          )}
        </div>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && (
          <div className="mt-5 space-y-3">
            <div className="h-6 w-3/4 animate-pulse rounded-lg bg-zinc-900" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-zinc-900/70" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-zinc-900/70" />
          </div>
        )}

        {/* Active Quiz Question */}
        {!loading && questions.length > 0 && !finished && currentQuestion && (
          <div className="mt-5 space-y-4 rounded-xl border border-white/[0.08] bg-zinc-950/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-emerald-400">
                  Pregunta {currentIndex + 1} / {questions.length}
                </span>
                <Badge variant={isMistakeSession ? "amber" : "cyan"}>
                  {currentQuestion.concept}
                </Badge>
              </div>
              <span className="font-mono text-[10px] text-zinc-500">
                {currentQuestion.sourceDoc} · {currentQuestion.sourceSection}
              </span>
            </div>

            <p className="text-sm font-medium leading-relaxed text-zinc-100">
              {currentQuestion.question}
            </p>

            <div className="space-y-2">
              {currentQuestion.options.map((opt, idx) => {
                const answered = selectedOption !== null;
                const isSelected = selectedOption === idx;
                const isCorrect = idx === currentQuestion.correctIndex;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => handleAnswer(idx)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors",
                      !answered &&
                        "border-white/[0.08] bg-[#18181B] text-zinc-200 hover:border-emerald-500/40 hover:bg-zinc-800 cursor-pointer",
                      answered &&
                        isCorrect &&
                        "border-emerald-500/60 bg-emerald-500/15 text-emerald-100",
                      answered &&
                        isSelected &&
                        !isCorrect &&
                        "border-rose-500/60 bg-rose-500/15 text-rose-100",
                      answered &&
                        !isSelected &&
                        !isCorrect &&
                        "border-white/[0.05] bg-zinc-900/40 text-zinc-500 opacity-60"
                    )}
                  >
                    <span>
                      <span className="mr-2 font-mono text-[11px] opacity-60">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </span>
                    {answered && isCorrect && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    )}
                    {answered && isSelected && !isCorrect && (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Step-by-step explanation */}
            {selectedOption !== null && (
              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#111215] p-3.5">
                <div className="text-xs font-semibold text-zinc-200">
                  Explicación paso a paso ({currentQuestion.sourceDoc} —{" "}
                  {currentQuestion.sourceSection})
                </div>
                <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-300">
                  {currentQuestion.explanation}
                </p>
                {selectedOption !== currentQuestion.correctIndex && (
                  <p className="text-[11px] font-medium text-amber-300">
                    Guardada automáticamente en tu Banco de Errores para
                    practicar variaciones luego.
                  </p>
                )}
                <div className="flex justify-end">
                  <Button variant="primary" size="sm" onClick={handleNext}>
                    {currentIndex + 1 >= questions.length
                      ? "Ver resultado"
                      : "Siguiente pregunta"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Finished Summary */}
        {!loading && finished && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4">
            <div>
              <div className="text-xs font-semibold text-emerald-200">
                Simulacro finalizado
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-zinc-50">
                {correctCount} / {questions.length}{" "}
                <span className="text-sm font-normal text-zinc-400">
                  ({Math.round((correctCount / Math.max(1, questions.length)) * 100)}
                  %)
                </span>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setQuestions([]);
                setFinished(false);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Nuevo simulacro
            </Button>
          </div>
        )}
      </section>

      {/* Banco de Errores ("Mis Errores") */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#111215] p-5">
        <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Banco de Errores (&ldquo;Mis Errores&rdquo;)
            </h3>
            <p className="text-[11px] text-zinc-500">
              Cada respuesta incorrecta se guarda acá automáticamente
            </p>
          </div>
          <Badge variant={unresolvedMistakes.length > 0 ? "rose" : "emerald"}>
            {unresolvedMistakes.length} pendientes
          </Badge>
        </div>

        <div className="mt-3 max-h-[260px] space-y-2 overflow-y-auto pr-1">
          {mistakes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 bg-zinc-950/40 px-4 py-5 text-center text-xs text-zinc-500">
              Todavía no tenés errores registrados en esta materia.
            </p>
          ) : (
            mistakes.map((m) => (
              <div
                key={m.id}
                className={cn(
                  "rounded-xl border p-3 text-xs",
                  m.resolved
                    ? "border-white/[0.05] bg-zinc-900/40 opacity-55"
                    : "border-rose-500/25 bg-rose-950/15"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={m.resolved ? "emerald" : "rose"}>
                        {m.concept}
                      </Badge>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {m.sourceDoc}
                      </span>
                    </div>
                    <div className="font-medium text-zinc-100">
                      {m.question}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      <span className="text-rose-300">Tu resp:</span>{" "}
                      {m.userAnswer} ·{" "}
                      <span className="text-emerald-300">Correcta:</span>{" "}
                      {m.correctAnswer}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant={m.resolved ? "ghost" : "outline"}
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => toggleMistakeResolved(courseId, m.id)}
                    >
                      {m.resolved ? "Reabrir" : "Superada"}
                    </Button>
                    <button
                      type="button"
                      onClick={() => deleteMistake(courseId, m.id)}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
