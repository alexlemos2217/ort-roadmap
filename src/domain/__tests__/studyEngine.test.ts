import { describe, expect, it } from "vitest";
import type {
  EvaluationInstance,
  StudySession,
  SyllabusTopic,
} from "../types";
import {
  calculateExonerationStatus,
  daysBetweenISO,
  getSuggestedReviewTopics,
  getWeeklyStudiedMinutes,
} from "../studyEngine";

describe("studyEngine — Calculadora de Exoneración ORT", () => {
  it("calcula puntos faltantes para ganar (60%) y exonerar (86%) cumpliendo mínimos", () => {
    const evals: EvaluationInstance[] = [
      {
        id: "p1",
        name: "Parcial 1",
        kind: "parcial",
        puntajeMaximo: 30,
        puntajeMinimoRequerido: 12,
        puntajeObtenido: 25,
      },
      {
        id: "ob1",
        name: "Obligatorio",
        kind: "obligatorio",
        puntajeMaximo: 30,
        puntajeMinimoRequerido: 15,
        puntajeObtenido: 27,
      },
      {
        id: "p2",
        name: "Parcial 2",
        kind: "parcial",
        puntajeMaximo: 40,
        puntajeMinimoRequerido: 16,
        puntajeObtenido: null,
      },
    ];

    const res = calculateExonerationStatus(evals, 60, 86);
    expect(res.totalMaxPoints).toBe(100);
    expect(res.earnedPoints).toBe(52);
    expect(res.remainingMaxPoints).toBe(40);
    expect(res.allMinimumsMet).toBe(true);
    expect(res.pointsNeededToPass).toBe(8);
    expect(res.pointsNeededToExonerate).toBe(34);
    expect(res.canStillPass).toBe(true);
    expect(res.canStillExonerate).toBe(true);
  });

  it("detecta incumplimiento de mínimo requerido incluso si suma puntaje", () => {
    const evals: EvaluationInstance[] = [
      {
        id: "p1",
        name: "Parcial 1",
        kind: "parcial",
        puntajeMaximo: 40,
        puntajeMinimoRequerido: 16,
        puntajeObtenido: 14, // debajo del mínimo
      },
      {
        id: "p2",
        name: "Parcial 2",
        kind: "parcial",
        puntajeMaximo: 60,
        puntajeMinimoRequerido: 24,
        puntajeObtenido: 55,
      },
    ];

    const res = calculateExonerationStatus(evals, 60, 86);
    expect(res.earnedPoints).toBe(69);
    expect(res.allMinimumsMet).toBe(false);
    expect(res.failedMinimumIds).toEqual(["p1"]);
    expect(res.hasPassed).toBe(false);
    expect(res.canStillPass).toBe(false);
  });
});

describe("studyEngine — Semáforo de Temario", () => {
  it("prioriza temas flojos primero y luego temas sin repasar hace más de 7 días", () => {
    const topics: SyllabusTopic[] = [
      { id: "1", title: "Lógica proposicional", mastery: "bien", ultimoRepaso: "2026-11-26" },
      { id: "2", title: "Inducción matemática", mastery: "flojo", ultimoRepaso: "2026-11-25" },
      { id: "3", title: "Relaciones de equivalencia", mastery: "bien", ultimoRepaso: "2026-11-10" },
      { id: "4", title: "Grafos y árboles", mastery: "dominado", ultimoRepaso: "2026-11-24" },
    ];

    const suggested = getSuggestedReviewTopics(topics, "2026-11-27");
    expect(suggested.map((s) => s.topic.id)).toEqual(["2", "3"]);
    expect(suggested[0].reason).toBe("flojo");
    expect(suggested[1].reason).toBe("stale");
    expect(suggested[1].daysSinceReview).toBe(17);
  });

  it("calcula días entre fechas ISO correctamente", () => {
    expect(daysBetweenISO("2026-11-27", "2026-12-02")).toBe(5);
    expect(daysBetweenISO("2026-11-27", "2026-11-25")).toBe(-2);
  });
});

describe("studyEngine — Sesiones semanales", () => {
  it("suma únicamente las sesiones dentro de la semana calendario actual (Lun-Dom)", () => {
    const sessions: StudySession[] = [
      { id: "s1", courseId: "lmd", minutes: 50, completedAt: "2026-11-23T15:00:00" }, // Lunes
      { id: "s2", courseId: "fsi", minutes: 25, completedAt: "2026-11-27T18:00:00" }, // Viernes
      { id: "s3", courseId: "lmd", minutes: 60, completedAt: "2026-11-22T20:00:00" }, // Domingo anterior (fuera)
    ];

    const ref = new Date("2026-11-27T23:00:00");
    expect(getWeeklyStudiedMinutes(sessions, ref)).toBe(75);
  });
});
