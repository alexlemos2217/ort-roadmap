import type {
  Course,
  CourseEligibility,
  CriticalPathOptions,
  CriticalPathResult,
  DominoImpactInfo,
  EligibilityOptions,
  PlannedPeriod,
  Prerequisite,
  RoutePlanOptions,
  RoutePlanResult,
} from "./types";

/**
 * Determina si una materia cuenta con Crédito Total (T).
 */
export function hasTotalCredit(
  course: Course,
  options: EligibilityOptions = {}
): boolean {
  if (
    course.status === "aprobada_exoneracion" ||
    course.status === "aprobada_examen"
  ) {
    return true;
  }
  if (options.assumeInProgressCompleted && course.status === "en_curso") {
    return true;
  }
  return Boolean(options.extraTotalCreditIds?.has(course.id));
}

/**
 * Determina si una materia cuenta con Crédito Parcial (P).
 * Todo Crédito Total implica también Crédito Parcial.
 */
export function hasPartialCredit(
  course: Course,
  options: EligibilityOptions = {}
): boolean {
  if (hasTotalCredit(course, options)) {
    return true;
  }
  return Boolean(options.extraPartialCreditIds?.has(course.id));
}

/**
 * Cuenta la cantidad de materias con Crédito Total (standing).
 */
export function countTotalCredits(
  courses: readonly Course[],
  options: EligibilityOptions = {}
): number {
  let count = 0;
  for (const course of courses) {
    if (hasTotalCredit(course, options)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Evalúa si una materia específica está habilitada según previas (P / T) y standing.
 */
export function getCourseEligibility(
  courses: readonly Course[],
  courseId: string,
  options: EligibilityOptions = {}
): CourseEligibility {
  const byId = new Map(courses.map((c) => [c.id, c]));
  const course = byId.get(courseId);
  if (!course) {
    throw new Error(`Materia no encontrada: ${courseId}`);
  }

  const missingPrerequisites: Prerequisite[] = [];
  for (const prereq of course.prerequisites) {
    const prereqCourse = byId.get(prereq.courseId);
    if (!prereqCourse) {
      missingPrerequisites.push(prereq);
      continue;
    }
    const satisfied =
      prereq.type === "T"
        ? hasTotalCredit(prereqCourse, options)
        : hasPartialCredit(prereqCourse, options);

    if (!satisfied) {
      missingPrerequisites.push(prereq);
    }
  }

  const totalCredits = countTotalCredits(courses, options);
  const missingStanding =
    course.standingRequired !== undefined
      ? Math.max(0, course.standingRequired - totalCredits)
      : 0;

  return {
    courseId: course.id,
    eligible: missingPrerequisites.length === 0 && missingStanding === 0,
    missingPrerequisites,
    missingStanding,
  };
}

/**
 * Devuelve todas las materias pendientes actualmente habilitadas para cursar.
 */
export function getEligibleCourses(
  courses: readonly Course[],
  options: EligibilityOptions = {}
): Course[] {
  return courses.filter(
    (course) =>
      course.status === "pendiente" &&
      getCourseEligibility(courses, course.id, options).eligible
  );
}

/**
 * Construye el mapa de adyacencia (previa -> lista de dependientes directos).
 */
function buildDependentsGraph(courses: readonly Course[]): Map<string, string[]> {
  const dependents = new Map<string, string[]>();
  for (const c of courses) {
    dependents.set(c.id, []);
  }
  for (const c of courses) {
    for (const prereq of c.prerequisites) {
      const list = dependents.get(prereq.courseId);
      if (list) {
        list.push(c.id);
      }
    }
  }
  return dependents;
}

/**
 * Calcula el Impacto Dominó (desbloqueos directos y transitivos) de cada materia.
 */
export function computeDominoImpact(
  courses: readonly Course[]
): Record<string, DominoImpactInfo> {
  const dependents = buildDependentsGraph(courses);
  const result: Record<string, DominoImpactInfo> = {};

  for (const course of courses) {
    const directUnlocks = [...(dependents.get(course.id) ?? [])];
    const visited = new Set<string>();
    const queue: string[] = [...directUnlocks];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);

      const nextList = dependents.get(current) ?? [];
      for (const nextId of nextList) {
        if (!visited.has(nextId)) {
          queue.push(nextId);
        }
      }
    }

    const transitiveUnlocks = [...visited];
    result[course.id] = {
      courseId: course.id,
      directUnlocks,
      transitiveUnlocks,
      impactScore: transitiveUnlocks.length,
    };
  }

  return result;
}

/**
 * Helper puntual para obtener el puntaje de Impacto Dominó de una materia.
 */
export function getDominoImpact(
  courses: readonly Course[],
  courseId: string
): number {
  const impact = computeDominoImpact(courses);
  return impact[courseId]?.impactScore ?? 0;
}

/**
 * Ordenamiento topológico (Kahn) sobre un subconjunto de materias.
 */
function topologicalOrder(courses: readonly Course[]): Course[] {
  const byId = new Map(courses.map((c) => [c.id, c]));
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const c of courses) {
    inDegree.set(c.id, 0);
    dependents.set(c.id, []);
  }

  for (const c of courses) {
    for (const p of c.prerequisites) {
      if (!byId.has(p.courseId)) continue;
      dependents.get(p.courseId)!.push(c.id);
      inDegree.set(c.id, (inDegree.get(c.id) ?? 0) + 1);
    }
  }

  const queue: string[] = courses
    .filter((c) => (inDegree.get(c.id) ?? 0) === 0)
    .sort((a, b) => a.semester - b.semester || a.code.localeCompare(b.code))
    .map((c) => c.id);

  const ordered: Course[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    ordered.push(byId.get(id)!);
    for (const nextId of dependents.get(id) ?? []) {
      const deg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, deg);
      if (deg === 0) {
        queue.push(nextId);
      }
    }
  }

  return ordered;
}

/**
 * Calcula el Camino Crítico (cadena más larga de dependencias en el DAG).
 * Si `targetCourseId` (por defecto 'proyecto') tiene dependencias entrantes,
 * retorna la cadena más larga que termina en ese nodo; si no, retorna la
 * cadena más larga global del DAG.
 */
export function computeCriticalPath(
  courses: readonly Course[],
  options: CriticalPathOptions = {}
): CriticalPathResult {
  const targetCourseId = options.targetCourseId ?? "proyecto";
  const scopedCourses = options.onlyPending
    ? courses.filter((c) => c.status === "pendiente")
    : [...courses];

  if (scopedCourses.length === 0) {
    return { courseIds: [], length: 0, endsAtTarget: false };
  }

  const byId = new Map(scopedCourses.map((c) => [c.id, c]));
  const domino = computeDominoImpact(scopedCourses);
  const ordered = topologicalOrder(scopedCourses);

  // DP: dpLen[id] = longitud máxima de cadena que termina en `id`
  const dpLen = new Map<string, number>();
  const prevNode = new Map<string, string | null>();

  for (const course of ordered) {
    let bestLen = 1;
    let bestPrev: string | null = null;

    for (const prereq of course.prerequisites) {
      if (!byId.has(prereq.courseId)) continue;
      const candidateLen = (dpLen.get(prereq.courseId) ?? 1) + 1;
      if (
        candidateLen > bestLen ||
        (candidateLen === bestLen &&
          bestPrev !== null &&
          (domino[prereq.courseId]?.impactScore ?? 0) >
            (domino[bestPrev]?.impactScore ?? 0))
      ) {
        bestLen = candidateLen;
        bestPrev = prereq.courseId;
      }
    }

    dpLen.set(course.id, bestLen);
    prevNode.set(course.id, bestPrev);
  }

  const reconstruct = (endId: string): string[] => {
    const path: string[] = [];
    let cursor: string | null = endId;
    while (cursor !== null) {
      path.push(cursor);
      cursor = prevNode.get(cursor) ?? null;
    }
    return path.reverse();
  };

  // Si el nodo destino existe y tiene al menos una dependencia entrante en el grafo
  if (targetCourseId && (dpLen.get(targetCourseId) ?? 0) > 1) {
    const path = reconstruct(targetCourseId);
    return {
      courseIds: path,
      length: path.length,
      endsAtTarget: true,
    };
  }

  // Fallback determinístico: cadena más larga global del DAG
  let bestEndId = ordered[0]?.id ?? scopedCourses[0].id;
  let bestLength = dpLen.get(bestEndId) ?? 1;

  for (const course of ordered) {
    const len = dpLen.get(course.id) ?? 1;
    if (len > bestLength) {
      bestLength = len;
      bestEndId = course.id;
    } else if (len === bestLength) {
      const currentBest = byId.get(bestEndId)!;
      if (
        course.semester < currentBest.semester ||
        (course.semester === currentBest.semester &&
          course.code.localeCompare(currentBest.code) < 0)
      ) {
        bestEndId = course.id;
      }
    }
  }

  const path = reconstruct(bestEndId);
  return {
    courseIds: path,
    length: path.length,
    endsAtTarget: bestEndId === targetCourseId,
  };
}

/**
 * Genera la Mejor Ruta automática por semestre (2027.1, 2027.2, etc.)
 * según ritmo de 1 a 4 materias pagas por semestre, priorizando materias
 * críticas y de mayor impacto dominó, y ubicando talleres gratuitos en veranos.
 */
export function generateBestRoute(
  courses: readonly Course[],
  options: RoutePlanOptions
): RoutePlanResult {
  const pace = Math.min(4, Math.max(1, Math.floor(options.pace)));
  const startYear = options.startYear ?? 2027;
  const startHalf = options.startHalf ?? 1;
  const assumeInProgressCompleted = options.assumeInProgressCompleted ?? true;
  const maxTalleresPerRecess = options.maxTalleresPerRecess ?? 1;

  const byId = new Map(courses.map((c) => [c.id, c]));
  const completedIds = new Set<string>();

  for (const c of courses) {
    if (
      c.status === "aprobada_exoneracion" ||
      c.status === "aprobada_examen" ||
      (assumeInProgressCompleted && c.status === "en_curso")
    ) {
      completedIds.add(c.id);
    }
  }

  const pendingIds = new Set<string>(
    courses.filter((c) => !completedIds.has(c.id)).map((c) => c.id)
  );

  const analistaIds = courses
    .filter((c) => c.milestone === "analista")
    .map((c) => c.id);
  const licenciadoIds = courses.map((c) => c.id);

  const isMilestoneComplete = (ids: readonly string[]) =>
    ids.every((id) => completedIds.has(id));

  let analistaCompletionLabel: string | null = isMilestoneComplete(analistaIds)
    ? "Completado"
    : null;
  let licenciadoCompletionLabel: string | null = isMilestoneComplete(
    licenciadoIds
  )
    ? "Completado"
    : null;

  const periods: PlannedPeriod[] = [];
  let totalPaidSemesters = 0;
  let totalTalleresScheduled = 0;

  const isEligibleNow = (course: Course): boolean => {
    for (const prereq of course.prerequisites) {
      if (!completedIds.has(prereq.courseId)) {
        return false;
      }
    }
    if (
      course.standingRequired !== undefined &&
      completedIds.size < course.standingRequired
    ) {
      return false;
    }
    return true;
  };

  let year = startYear;
  let half: 1 | 2 = startHalf;
  const MAX_ITERATIONS = 60;
  let consecutiveEmpty = 0;

  for (let iter = 0; iter < MAX_ITERATIONS && pendingIds.size > 0; iter++) {
    let progressedThisCycle = false;

    // 1. Receso de verano (antes del 1er semestre de cada año) para talleres gratuitos
    if (half === 1) {
      const eligibleTalleres = [...pendingIds]
        .map((id) => byId.get(id)!)
        .filter(
          (c) =>
            c.category === "taller" &&
            c.costType === "gratuita" &&
            isEligibleNow(c)
        )
        .sort(
          (a, b) => a.semester - b.semester || a.code.localeCompare(b.code)
        );

      if (eligibleTalleres.length > 0 && maxTalleresPerRecess > 0) {
        const chosen = eligibleTalleres.slice(0, maxTalleresPerRecess);
        const label = `Verano ${year}`;
        periods.push({
          label,
          year,
          kind: "verano",
          courseIds: chosen.map((c) => c.id),
        });
        for (const c of chosen) {
          pendingIds.delete(c.id);
          completedIds.add(c.id);
          totalTalleresScheduled += 1;
        }
        progressedThisCycle = true;

        if (!analistaCompletionLabel && isMilestoneComplete(analistaIds)) {
          analistaCompletionLabel = label;
        }
        if (!licenciadoCompletionLabel && isMilestoneComplete(licenciadoIds)) {
          licenciadoCompletionLabel = label;
        }
      }
    }

    if (pendingIds.size === 0) break;

    // 2. Semestre regular para materias pagas (core + electivas)
    const remainingCourses = [...pendingIds].map((id) => byId.get(id)!);
    const remainingCritical = new Set(
      computeCriticalPath(remainingCourses, { targetCourseId: "proyecto" })
        .courseIds
    );
    const remainingDomino = computeDominoImpact(remainingCourses);

    const eligiblePaid = remainingCourses
      .filter((c) => c.costType === "paga" && isEligibleNow(c))
      .sort((a, b) => {
        const aCrit = remainingCritical.has(a.id) ? 1 : 0;
        const bCrit = remainingCritical.has(b.id) ? 1 : 0;
        if (bCrit !== aCrit) return bCrit - aCrit;

        const aDom = remainingDomino[a.id]?.impactScore ?? 0;
        const bDom = remainingDomino[b.id]?.impactScore ?? 0;
        if (bDom !== aDom) return bDom - aDom;

        const aMile = a.milestone === "analista" ? 0 : 1;
        const bMile = b.milestone === "analista" ? 0 : 1;
        if (aMile !== bMile) return aMile - bMile;

        if (a.semester !== b.semester) return a.semester - b.semester;
        return a.code.localeCompare(b.code);
      });

    if (eligiblePaid.length > 0) {
      const chosen = eligiblePaid.slice(0, pace);
      const label = `${year}.${half}`;
      periods.push({
        label,
        year,
        kind: "semestre",
        half,
        courseIds: chosen.map((c) => c.id),
      });

      for (const c of chosen) {
        pendingIds.delete(c.id);
        completedIds.add(c.id);
      }
      totalPaidSemesters += 1;
      progressedThisCycle = true;

      if (!analistaCompletionLabel && isMilestoneComplete(analistaIds)) {
        analistaCompletionLabel = label;
      }
      if (!licenciadoCompletionLabel && isMilestoneComplete(licenciadoIds)) {
        licenciadoCompletionLabel = label;
      }
    }

    if (progressedThisCycle) {
      consecutiveEmpty = 0;
    } else {
      consecutiveEmpty += 1;
      // Si pasaron 2 semestres consecutivos sin poder agendar nada (incluyendo verano), hay bloqueo irresoluble
      if (consecutiveEmpty >= 2) {
        break;
      }
    }

    // Avanzar al siguiente semestre
    if (half === 1) {
      half = 2;
    } else {
      half = 1;
      year += 1;
    }
  }

  return {
    periods,
    unscheduledCourseIds: [...pendingIds],
    analistaCompletionLabel,
    licenciadoCompletionLabel,
    totalPaidSemesters,
    totalTalleresScheduled,
  };
}
