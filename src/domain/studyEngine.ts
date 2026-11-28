import type {
  EvaluationInstance,
  StudySession,
  SyllabusTopic,
} from "./types";

export interface ExonerationSummary {
  totalMaxPoints: number;
  earnedPoints: number;
  remainingMaxPoints: number;
  currentPercent: number;
  maxPossiblePoints: number;
  passThresholdPoints: number;
  exonerationThresholdPoints: number;
  pointsNeededToPass: number;
  pointsNeededToExonerate: number;
  canStillPass: boolean;
  canStillExonerate: boolean;
  hasPassed: boolean;
  hasExonerated: boolean;
  allMinimumsMet: boolean;
  failedMinimumIds: string[];
}

/**
 * Calcula el estado de ganancia de curso y exoneración bajo el modelo ORT.
 */
export function calculateExonerationStatus(
  evaluations: readonly EvaluationInstance[],
  gananciaPercent: number,
  exoneracionPercent: number
): ExonerationSummary {
  let totalMaxPoints = 0;
  let earnedPoints = 0;
  let remainingMaxPoints = 0;
  const failedMinimumIds: string[] = [];

  for (const ev of evaluations) {
    const maxPts = Math.max(0, ev.puntajeMaximo);
    totalMaxPoints += maxPts;

    if (ev.puntajeObtenido !== null && ev.puntajeObtenido !== undefined) {
      const obtained = Math.max(0, ev.puntajeObtenido);
      earnedPoints += obtained;
      if (obtained < ev.puntajeMinimoRequerido) {
        failedMinimumIds.push(ev.id);
      }
    } else {
      remainingMaxPoints += maxPts;
    }
  }

  const allMinimumsMet = failedMinimumIds.length === 0;
  const passThresholdPoints = (totalMaxPoints * gananciaPercent) / 100;
  const exonerationThresholdPoints =
    (totalMaxPoints * exoneracionPercent) / 100;

  const pointsNeededToPass = Math.max(0, passThresholdPoints - earnedPoints);
  const pointsNeededToExonerate = Math.max(
    0,
    exonerationThresholdPoints - earnedPoints
  );

  const maxPossiblePoints = earnedPoints + remainingMaxPoints;
  const currentPercent =
    totalMaxPoints > 0 ? (earnedPoints / totalMaxPoints) * 100 : 0;

  const hasPassed =
    totalMaxPoints > 0 && allMinimumsMet && pointsNeededToPass === 0;
  const hasExonerated =
    totalMaxPoints > 0 && allMinimumsMet && pointsNeededToExonerate === 0;

  const canStillPass =
    allMinimumsMet && pointsNeededToPass <= remainingMaxPoints;
  const canStillExonerate =
    allMinimumsMet && pointsNeededToExonerate <= remainingMaxPoints;

  return {
    totalMaxPoints,
    earnedPoints,
    remainingMaxPoints,
    currentPercent,
    maxPossiblePoints,
    passThresholdPoints,
    exonerationThresholdPoints,
    pointsNeededToPass,
    pointsNeededToExonerate,
    canStillPass,
    canStillExonerate,
    hasPassed,
    hasExonerated,
    allMinimumsMet,
    failedMinimumIds,
  };
}

export interface SuggestedReviewTopic {
  topic: SyllabusTopic;
  reason: "flojo" | "stale" | "never_reviewed";
  daysSinceReview: number | null;
}

/**
 * Calcula los días transcurridos entre dos fechas YYYY-MM-DD.
 */
export function daysBetweenISO(fromISO: string, toISO: string): number {
  const from = new Date(`${fromISO}T00:00:00Z`).getTime();
  const to = new Date(`${toISO}T00:00:00Z`).getTime();
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.round((to - from) / (1000 * 60 * 60 * 24));
}

/**
 * Devuelve los temas sugeridos para repasar hoy, priorizando:
 * 1. Temas marcados como `flojo`
 * 2. Temas (no dominados o sin repaso reciente) con más de 7 días sin repasar
 */
export function getSuggestedReviewTopics(
  topics: readonly SyllabusTopic[],
  todayISO: string,
  staleThresholdDays = 7
): SuggestedReviewTopic[] {
  const suggestions: SuggestedReviewTopic[] = [];

  for (const topic of topics) {
    const days = topic.ultimoRepaso
      ? daysBetweenISO(topic.ultimoRepaso, todayISO)
      : null;

    if (topic.mastery === "flojo") {
      suggestions.push({
        topic,
        reason: "flojo",
        daysSinceReview: days,
      });
      continue;
    }

    if (days !== null && days > staleThresholdDays) {
      suggestions.push({
        topic,
        reason: "stale",
        daysSinceReview: days,
      });
      continue;
    }

    if (days === null && topic.mastery !== "dominado") {
      suggestions.push({
        topic,
        reason: "never_reviewed",
        daysSinceReview: null,
      });
    }
  }

  return suggestions.sort((a, b) => {
    const rank = (r: SuggestedReviewTopic["reason"]) =>
      r === "flojo" ? 0 : r === "stale" ? 1 : 2;
    const diff = rank(a.reason) - rank(b.reason);
    if (diff !== 0) return diff;
    return (b.daysSinceReview ?? 999) - (a.daysSinceReview ?? 999);
  });
}

/**
 * Suma los minutos estudiados durante la semana calendario actual (Lunes a Domingo).
 */
export function getWeeklyStudiedMinutes(
  sessions: readonly StudySession[],
  referenceDate: Date = new Date()
): number {
  const ref = new Date(referenceDate);
  const day = ref.getDay(); // 0=Dom, 1=Lun, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const monday = new Date(ref);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(ref.getDate() + diffToMonday);

  const nextMonday = new Date(monday);
  nextMonday.setDate(monday.getDate() + 7);

  let total = 0;
  for (const s of sessions) {
    const t = new Date(s.completedAt).getTime();
    if (t >= monday.getTime() && t < nextMonday.getTime()) {
      total += s.minutes;
    }
  }
  return total;
}
