"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Layers,
  Sparkles,
  RotateCw,
  CheckCircle2,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import type {
  CourseStudyWorkspace,
  ReviewRating,
  StoredPdfDocument,
} from "@/domain/types";
import {
  getDueFlashcards,
  reviewFlashcardSM2,
} from "@/domain/spacedRepetition";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import { Badge, Button } from "@/components/ui/primitives";

interface Props {
  courseId: string;
  courseName: string;
  workspace: CourseStudyWorkspace;
  selectedPdfs: StoredPdfDocument[];
}

function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

export function FlashcardsDeckPanel({
  courseId,
  courseName,
  workspace,
  selectedPdfs,
}: Props) {
  const addFlashcards = useRoadmapStore((s) => s.addFlashcards);
  const reviewFlashcard = useRoadmapStore((s) => s.reviewFlashcard);
  const deleteFlashcard = useRoadmapStore((s) => s.deleteFlashcard);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);

  const today = useMemo(() => getTodayISO(), []);
  const allCards = workspace.flashcards ?? [];
  const dueCards = useMemo(
    () => getDueFlashcards(allCards, today),
    [allCards, today]
  );

  const currentCard = dueCards[0] ?? null;

  const handleRate = useCallback(
    (rating: ReviewRating) => {
      if (!currentCard) return;
      reviewFlashcard(courseId, currentCard.id, rating);
      setFlipped(false);
    },
    [courseId, currentCard, reviewFlashcard]
  );

  // Atajos de teclado estilo Anki: Espacio (dar vuelta), 1 (Difícil), 2 (Bien), 3 (Fácil)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!currentCard) return;

      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && e.key === "1") {
        e.preventDefault();
        handleRate("hard");
      } else if (flipped && e.key === "2") {
        e.preventDefault();
        handleRate("good");
      } else if (flipped && e.key === "3") {
        e.preventDefault();
        handleRate("easy");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentCard, flipped, handleRate]);

  const handleGenerate = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/study/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseName,
          documents: selectedPdfs.map((d) => ({
            fileName: d.fileName,
            category: d.category,
            text: d.text,
          })),
          count: 15,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudieron generar flashcards.");
      }
      addFlashcards(courseId, data.flashcards ?? []);
      setFlipped(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error generando flashcards."
      );
    } finally {
      setLoading(false);
    }
  };

  const previews = useMemo(() => {
    if (!currentCard) return null;
    return {
      hard: reviewFlashcardSM2(currentCard, "hard", today).intervalDays,
      good: reviewFlashcardSM2(currentCard, "good", today).intervalDays,
      easy: reviewFlashcardSM2(currentCard, "easy", today).intervalDays,
    };
  }, [currentCard, today]);

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#111215] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Flashcards SM-2 (Repetición Espaciada)
            </h3>
            <p className="text-[11px] text-zinc-500">
              Pendientes hoy:{" "}
              <span className="font-mono text-cyan-300">{dueCards.length}</span>{" "}
              · Total:{" "}
              <span className="font-mono text-zinc-300">{allCards.length}</span>
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="sm"
          disabled={loading || selectedPdfs.length === 0}
          onClick={handleGenerate}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {loading ? "Generando 15..." : "Generar 15 flashcards"}
        </Button>
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="mt-5 h-56 w-full animate-pulse rounded-2xl bg-zinc-900/70" />
      )}

      {/* Active Anki Review Card */}
      {!loading && currentCard && (
        <div className="mt-5 space-y-4">
          <div
            onClick={() => setFlipped((f) => !f)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter") setFlipped((f) => !f);
            }}
            className="flex min-h-[220px] flex-col justify-between rounded-2xl border border-white/10 bg-[#18181B] p-6 transition-colors hover:border-cyan-500/40 cursor-pointer select-none"
          >
            <div className="flex items-center justify-between">
              <Badge variant={flipped ? "emerald" : "cyan"}>
                {flipped ? "Respuesta" : "Pregunta"}
              </Badge>
              <span className="font-mono text-[10px] text-zinc-500">
                {currentCard.sourceDoc}
                {currentCard.sourceSection
                  ? ` · ${currentCard.sourceSection}`
                  : ""}
              </span>
            </div>

            <div className="my-6 text-center text-base font-medium leading-relaxed text-zinc-100">
              {flipped ? currentCard.back : currentCard.front}
            </div>

            <div className="flex items-center justify-between text-[11px] text-zinc-500">
              <span className="flex items-center gap-1.5">
                <RotateCw className="h-3 w-3" /> Clic o{" "}
                <kbd className="rounded border border-white/10 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px]">
                  Espacio
                </kbd>{" "}
                para dar vuelta
              </span>
              <span className="font-mono">
                EF {currentCard.easeFactor.toFixed(2)} · Rep{" "}
                {currentCard.repetitions}
              </span>
            </div>
          </div>

          {/* SM-2 Rating Buttons */}
          {flipped && previews && (
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => handleRate("hard")}
                className="flex flex-col items-center rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-rose-200 transition-colors hover:bg-rose-500/20 cursor-pointer"
              >
                <span className="text-xs font-semibold">
                  <kbd className="mr-1.5 rounded bg-rose-500/20 px-1 font-mono text-[10px]">
                    1
                  </kbd>
                  Difícil
                </span>
                <span className="mt-0.5 font-mono text-[10px] opacity-80">
                  {previews.hard}d
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleRate("good")}
                className="flex flex-col items-center rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-amber-200 transition-colors hover:bg-amber-500/20 cursor-pointer"
              >
                <span className="text-xs font-semibold">
                  <kbd className="mr-1.5 rounded bg-amber-500/20 px-1 font-mono text-[10px]">
                    2
                  </kbd>
                  Bien
                </span>
                <span className="mt-0.5 font-mono text-[10px] opacity-80">
                  {previews.good}d
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleRate("easy")}
                className="flex flex-col items-center rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-emerald-200 transition-colors hover:bg-emerald-500/20 cursor-pointer"
              >
                <span className="text-xs font-semibold">
                  <kbd className="mr-1.5 rounded bg-emerald-500/20 px-1 font-mono text-[10px]">
                    3
                  </kbd>
                  Fácil
                </span>
                <span className="mt-0.5 font-mono text-[10px] opacity-80">
                  {previews.easy}d
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* All Done / Empty State */}
      {!loading && !currentCard && (
        <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-zinc-950/40 px-6 py-10 text-center">
          <CheckCircle2 className="h-7 w-7 text-emerald-400" />
          <p className="mt-2.5 text-sm font-medium text-zinc-200">
            {allCards.length === 0
              ? "Todavía no generaste flashcards"
              : "Repaso del día completado"}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {allCards.length === 0
              ? "Seleccioná al menos un PDF arriba y tocá Generar 15 flashcards."
              : "Volvé mañana o generá nuevas tarjetas a partir de otro PDF."}
          </p>
        </div>
      )}

      {/* Compact Deck Manager */}
      {allCards.length > 0 && (
        <details className="mt-5 rounded-xl border border-white/[0.06] bg-zinc-950/50 p-3">
          <summary className="cursor-pointer text-xs font-medium text-zinc-400 hover:text-zinc-200">
            Ver todas las flashcards del mazo ({allCards.length})
          </summary>
          <div className="mt-3 max-h-[200px] space-y-1.5 overflow-y-auto pr-1">
            {allCards.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.05] bg-zinc-900/60 px-2.5 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-zinc-200">
                    {c.front}
                  </div>
                  <div className="font-mono text-[10px] text-zinc-500">
                    Próx. repaso: {c.nextReviewDate} · {c.sourceDoc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteFlashcard(courseId, c.id)}
                  className="rounded p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
