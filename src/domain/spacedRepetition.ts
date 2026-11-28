import type { Flashcard, ReviewRating } from "./types";

const MIN_EASE_FACTOR = 1.3;
const MAX_EASE_FACTOR = 3.0;

/**
 * Suma una cantidad entera de días a una fecha ISO YYYY-MM-DD en UTC.
 */
export function addDaysISO(baseISO: string, days: number): string {
  const dt = new Date(`${baseISO}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Crea una nueva flashcard lista para repasar hoy con parámetros SM-2 iniciales.
 */
export function createFlashcard(
  params: {
    id: string;
    courseId: string;
    front: string;
    back: string;
    sourceDoc: string;
    sourceSection?: string;
  },
  todayISO: string
): Flashcard {
  return {
    id: params.id,
    courseId: params.courseId,
    front: params.front,
    back: params.back,
    sourceDoc: params.sourceDoc,
    sourceSection: params.sourceSection,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    nextReviewDate: todayISO,
    lastReviewedAt: null,
  };
}

/**
 * Aplica una iteración del algoritmo SM-2 simplificado (3 botones: Difícil / Bien / Fácil)
 * y devuelve una nueva Flashcard sin mutar la original.
 */
export function reviewFlashcardSM2(
  card: Flashcard,
  rating: ReviewRating,
  todayISO: string
): Flashcard {
  let easeFactor = card.easeFactor;
  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;

  if (rating === "hard") {
    // Reinicia racha, penaliza ligeramente el factor de facilidad y vuelve a mostrar mañana
    repetitions = 0;
    intervalDays = 1;
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((easeFactor - 0.2).toFixed(2)));
  } else if (rating === "good") {
    repetitions += 1;
    if (repetitions === 1) {
      intervalDays = 1;
    } else if (repetitions === 2) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor));
    }
  } else {
    // easy
    repetitions += 1;
    easeFactor = Math.min(MAX_EASE_FACTOR, Number((easeFactor + 0.15).toFixed(2)));
    if (repetitions === 1) {
      intervalDays = 4;
    } else if (repetitions === 2) {
      intervalDays = 8;
    } else {
      intervalDays = Math.max(2, Math.round(intervalDays * easeFactor * 1.3));
    }
  }

  return {
    ...card,
    easeFactor,
    repetitions,
    intervalDays,
    nextReviewDate: addDaysISO(todayISO, intervalDays),
    lastReviewedAt: todayISO,
  };
}

/**
 * Devuelve las flashcards pendientes de repaso para hoy (nextReviewDate <= todayISO),
 * priorizando vencidas más antiguas y luego tarjetas nuevas.
 */
export function getDueFlashcards(
  cards: readonly Flashcard[],
  todayISO: string
): Flashcard[] {
  return cards
    .filter((c) => c.nextReviewDate <= todayISO)
    .sort((a, b) => {
      if (a.nextReviewDate !== b.nextReviewDate) {
        return a.nextReviewDate.localeCompare(b.nextReviewDate);
      }
      return a.repetitions - b.repetitions;
    });
}
