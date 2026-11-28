import { describe, expect, it } from "vitest";
import {
  addDaysISO,
  createFlashcard,
  getDueFlashcards,
  reviewFlashcardSM2,
} from "../spacedRepetition";

describe("spacedRepetition (SM-2)", () => {
  const today = "2026-11-28";

  it("crea una tarjeta nueva vencida hoy con easeFactor 2.5", () => {
    const card = createFlashcard(
      {
        id: "fc-1",
        courseId: "lmd",
        front: "¿Qué es una relación de equivalencia?",
        back: "Reflexiva, simétrica y transitiva.",
        sourceDoc: "Teorico-Relaciones.pdf",
      },
      today
    );

    expect(card.easeFactor).toBe(2.5);
    expect(card.repetitions).toBe(0);
    expect(card.nextReviewDate).toBe(today);
  });

  it("avanza intervalos 1 -> 6 -> round(6 * 2.5) = 15 al calificar 'good'", () => {
    let card = createFlashcard(
      { id: "fc-1", courseId: "lmd", front: "F", back: "B", sourceDoc: "doc.pdf" },
      today
    );

    card = reviewFlashcardSM2(card, "good", today);
    expect(card.repetitions).toBe(1);
    expect(card.intervalDays).toBe(1);
    expect(card.nextReviewDate).toBe("2026-11-29");

    card = reviewFlashcardSM2(card, "good", "2026-11-29");
    expect(card.repetitions).toBe(2);
    expect(card.intervalDays).toBe(6);
    expect(card.nextReviewDate).toBe("2026-12-05");

    card = reviewFlashcardSM2(card, "good", "2026-12-05");
    expect(card.repetitions).toBe(3);
    expect(card.intervalDays).toBe(15);
    expect(card.nextReviewDate).toBe("2026-12-20");
  });

  it("reinicia repeticiones y reduce easeFactor (piso 1.3) al calificar 'hard'", () => {
    let card = createFlashcard(
      { id: "fc-1", courseId: "lmd", front: "F", back: "B", sourceDoc: "doc.pdf" },
      today
    );
    card = reviewFlashcardSM2(card, "good", today);
    card = reviewFlashcardSM2(card, "good", "2026-11-29");

    const afterHard = reviewFlashcardSM2(card, "hard", "2026-12-05");
    expect(afterHard.repetitions).toBe(0);
    expect(afterHard.intervalDays).toBe(1);
    expect(afterHard.easeFactor).toBe(2.3);
    expect(afterHard.nextReviewDate).toBe("2026-12-06");
  });

  it("incrementa easeFactor e intervalo más rápido al calificar 'easy'", () => {
    const card = createFlashcard(
      { id: "fc-1", courseId: "lmd", front: "F", back: "B", sourceDoc: "doc.pdf" },
      today
    );
    const afterEasy = reviewFlashcardSM2(card, "easy", today);
    expect(afterEasy.intervalDays).toBe(4);
    expect(afterEasy.easeFactor).toBe(2.65);
    expect(afterEasy.nextReviewDate).toBe(addDaysISO(today, 4));
  });

  it("filtra y ordena correctamente las tarjetas pendientes para hoy", () => {
    const c1 = {
      ...createFlashcard(
        { id: "1", courseId: "lmd", front: "F1", back: "B1", sourceDoc: "d.pdf" },
        today
      ),
      nextReviewDate: "2026-12-05", // futura
    };
    const c2 = {
      ...createFlashcard(
        { id: "2", courseId: "lmd", front: "F2", back: "B2", sourceDoc: "d.pdf" },
        today
      ),
      nextReviewDate: "2026-11-25", // vencida
    };
    const c3 = createFlashcard(
      { id: "3", courseId: "lmd", front: "F3", back: "B3", sourceDoc: "d.pdf" },
      today
    ); // hoy

    const due = getDueFlashcards([c1, c2, c3], today);
    expect(due.map((c) => c.id)).toEqual(["2", "3"]);
  });
});
