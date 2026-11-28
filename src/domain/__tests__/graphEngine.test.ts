import { describe, expect, it } from "vitest";
import curriculumJson from "@data/curriculum.json";
import type { Course, CurriculumData } from "../types";
import {
  computeCriticalPath,
  computeDominoImpact,
  countTotalCredits,
  generateBestRoute,
  getCourseEligibility,
  getDominoImpact,
  getEligibleCourses,
} from "../graphEngine";

const realCurriculum = curriculumJson as CurriculumData;

function makeCourse(overrides: Partial<Course> & { id: string; code: string }): Course {
  return {
    name: overrides.code,
    semester: 1,
    category: "core",
    milestone: "analista",
    prerequisites: [],
    status: "pendiente",
    costType: "paga",
    ...overrides,
  };
}

describe("graphEngine — elegibilidad (P, T y Standing)", () => {
  it("diferencia previas parciales (P) de totales (T)", () => {
    const courses: Course[] = [
      makeCourse({ id: "infra", code: "INFRA", semester: 4, status: "pendiente" }),
      makeCourse({
        id: "redes",
        code: "REDES",
        semester: 5,
        prerequisites: [{ courseId: "infra", type: "P" }],
      }),
      makeCourse({
        id: "t-seg",
        code: "T-SEG",
        semester: 5.5,
        category: "taller",
        costType: "gratuita",
        prerequisites: [{ courseId: "infra", type: "T" }],
      }),
    ];

    // Solo crédito parcial en infra: habilita REDES (P), pero NO T-SEG (T)
    const partialOnly = new Set(["infra"]);
    const redesElig = getCourseEligibility(courses, "redes", {
      extraPartialCreditIds: partialOnly,
    });
    const segElig = getCourseEligibility(courses, "t-seg", {
      extraPartialCreditIds: partialOnly,
    });

    expect(redesElig.eligible).toBe(true);
    expect(redesElig.missingPrerequisites).toEqual([]);

    expect(segElig.eligible).toBe(false);
    expect(segElig.missingPrerequisites).toEqual([{ courseId: "infra", type: "T" }]);

    // Con crédito total en infra: habilita ambas
    const totalCredit = new Set(["infra"]);
    expect(
      getCourseEligibility(courses, "t-seg", { extraTotalCreditIds: totalCredit }).eligible
    ).toBe(true);
  });

  it("verifica standingRequired usando cantidad de materias con crédito total", () => {
    const approved = Array.from({ length: 8 }, (_, i) =>
      makeCourse({
        id: `m-${i + 1}`,
        code: `M${i + 1}`,
        status: i % 2 === 0 ? "aprobada_exoneracion" : "aprobada_examen",
      })
    );
    const inProgress = makeCourse({ id: "m-9", code: "M9", status: "en_curso" });
    const target = makeCourse({
      id: "target",
      code: "TGT",
      semester: 5,
      standingRequired: 9,
    });

    const courses = [...approved, inProgress, target];

    expect(countTotalCredits(courses)).toBe(8);
    const strictElig = getCourseEligibility(courses, "target");
    expect(strictElig.eligible).toBe(false);
    expect(strictElig.missingStanding).toBe(1);

    // Si asumimos que las `en_curso` se aprueban para el próximo semestre, alcanza 9
    expect(countTotalCredits(courses, { assumeInProgressCompleted: true })).toBe(9);
    const projectedElig = getCourseEligibility(courses, "target", {
      assumeInProgressCompleted: true,
    });
    expect(projectedElig.eligible).toBe(true);
    expect(projectedElig.missingStanding).toBe(0);
  });

  it("evalúa correctamente elegibilidad sobre el curriculum.json real", () => {
    const courses = realCurriculum.courses;

    // En estado actual (LMD está en_curso), EDA1 y BD2 aún no están habilitadas
    expect(getCourseEligibility(courses, "estructuras-de-datos-y-algoritmos-1").eligible).toBe(false);
    expect(getCourseEligibility(courses, "bases-de-datos-2").eligible).toBe(false);

    // Asumiendo que LMD y FSI (en_curso) se completan para 2027.1, EDA1 y BD2 quedan habilitadas
    expect(
      getCourseEligibility(courses, "estructuras-de-datos-y-algoritmos-1", {
        assumeInProgressCompleted: true,
      }).eligible
    ).toBe(true);
    expect(
      getCourseEligibility(courses, "bases-de-datos-2", {
        assumeInProgressCompleted: true,
      }).eligible
    ).toBe(true);

    // REDES requiere Infraestructura + 9 materias -> bloqueada por Infraestructura
    const redes = getCourseEligibility(courses, "redes", { assumeInProgressCompleted: true });
    expect(redes.eligible).toBe(false);
    expect(redes.missingPrerequisites).toEqual([{ courseId: "infraestructura", type: "P" }]);
    expect(redes.missingStanding).toBe(0); // 8 aprobadas + 2 en_curso = 10 >= 9

    const eligibleNow = getEligibleCourses(courses);
    expect(eligibleNow.some((c) => c.id === "fundamentos-de-ingenieria-de-software")).toBe(true);
    expect(eligibleNow.some((c) => c.id === "infraestructura")).toBe(true);
    expect(eligibleNow.every((c) => c.status === "pendiente")).toBe(true);
  });
});

describe("graphEngine — Impacto Dominó", () => {
  it("calcula desbloqueos directos y transitivos sin duplicados en grafos tipo diamante", () => {
    const courses: Course[] = [
      makeCourse({ id: "a", code: "A", semester: 1 }),
      makeCourse({ id: "b", code: "B", semester: 2, prerequisites: [{ courseId: "a", type: "P" }] }),
      makeCourse({ id: "c", code: "C", semester: 2, prerequisites: [{ courseId: "a", type: "P" }] }),
      makeCourse({
        id: "d",
        code: "D",
        semester: 3,
        prerequisites: [
          { courseId: "b", type: "P" },
          { courseId: "c", type: "P" },
        ],
      }),
    ];

    const map = computeDominoImpact(courses);
    expect(map["a"].directUnlocks.sort()).toEqual(["b", "c"]);
    expect(map["a"].transitiveUnlocks.sort()).toEqual(["b", "c", "d"]);
    expect(map["a"].impactScore).toBe(3);
    expect(getDominoImpact(courses, "d")).toBe(0);
  });

  it("calcula el impacto dominó real sobre curriculum.json", () => {
    const courses = realCurriculum.courses;
    const impact = computeDominoImpact(courses);

    // LMD -> EDA1, BD2 -> DA1, SI-ML -> DA2, PRED, GI-BD (7 materias)
    expect(impact["logica-y-matematica-discreta"].impactScore).toBe(7);
    // Infraestructura -> REDES, T-SEG, PRED, GI-BD (4 materias)
    expect(impact["infraestructura"].impactScore).toBe(4);
    // Diseño de Aplicaciones 1 -> DA2, PRED, GI-BD (3 materias)
    expect(impact["diseno-de-aplicaciones-1"].impactScore).toBe(3);
    // Proyecto no desbloquea nada posterior
    expect(impact["proyecto"].impactScore).toBe(0);
  });
});

describe("graphEngine — Camino Crítico", () => {
  it("encuentra la cadena más larga hasta 'proyecto' cuando tiene previas encadenadas", () => {
    const courses: Course[] = [
      makeCourse({ id: "a", code: "A", semester: 1 }),
      makeCourse({ id: "b", code: "B", semester: 2, prerequisites: [{ courseId: "a", type: "P" }] }),
      makeCourse({ id: "c", code: "C", semester: 3, prerequisites: [{ courseId: "b", type: "P" }] }),
      makeCourse({ id: "x", code: "X", semester: 2 }),
      makeCourse({
        id: "proyecto",
        code: "PROY",
        semester: 8,
        milestone: "licenciado",
        prerequisites: [
          { courseId: "c", type: "T" },
          { courseId: "x", type: "P" },
        ],
      }),
    ];

    const result = computeCriticalPath(courses, { targetCourseId: "proyecto" });
    expect(result.endsAtTarget).toBe(true);
    expect(result.length).toBe(4);
    expect(result.courseIds).toEqual(["a", "b", "c", "proyecto"]);
  });

  it("cae en la cadena más larga global del DAG si 'proyecto' no tiene previas explícitas", () => {
    const result = computeCriticalPath(realCurriculum.courses, {
      targetCourseId: "proyecto",
    });

    expect(result.endsAtTarget).toBe(false);
    expect(result.length).toBe(4);
    expect(result.courseIds[0]).toBe("logica-y-matematica-discreta");
    expect(result.courseIds[1]).toBe("estructuras-de-datos-y-algoritmos-1");
    expect(result.courseIds[2]).toBe("diseno-de-aplicaciones-1");
  });
});

describe("graphEngine — Mejor Ruta Automática", () => {
  it("genera una ruta válida y completa para curriculum.json con ritmo 2 desde 2027.1", () => {
    const plan = generateBestRoute(realCurriculum.courses, {
      pace: 2,
      startYear: 2027,
      startHalf: 1,
      assumeInProgressCompleted: true,
    });

    expect(plan.unscheduledCourseIds).toEqual([]);
    expect(plan.totalPaidSemesters).toBe(12); // 24 materias pagas pendientes / 2 = 12 semestres
    expect(plan.totalTalleresScheduled).toBe(3); // 3 talleres gratuitos pendientes
    expect(plan.analistaCompletionLabel).not.toBeNull();
    expect(plan.licenciadoCompletionLabel).not.toBeNull();

    const byId = new Map(realCurriculum.courses.map((c) => [c.id, c]));

    // Verificar que ningún semestre supera pace=2 y los talleres van solo en verano
    const completed = new Set(
      realCurriculum.courses
        .filter((c) => c.status !== "pendiente")
        .map((c) => c.id)
    );

    for (const period of plan.periods) {
      if (period.kind === "verano") {
        expect(period.courseIds.length).toBeLessThanOrEqual(1);
        for (const cid of period.courseIds) {
          const course = byId.get(cid)!;
          expect(course.category).toBe("taller");
          expect(course.costType).toBe("gratuita");
        }
      } else {
        expect(period.courseIds.length).toBeLessThanOrEqual(2);
        for (const cid of period.courseIds) {
          const course = byId.get(cid)!;
          expect(course.costType).toBe("paga");
        }
      }

      // Toda previa y standing debe haberse cumplido ANTES de este período
      for (const cid of period.courseIds) {
        const course = byId.get(cid)!;
        for (const prereq of course.prerequisites) {
          expect(completed.has(prereq.courseId)).toBe(true);
        }
        if (course.standingRequired !== undefined) {
          expect(completed.size).toBeGreaterThanOrEqual(course.standingRequired);
        }
      }

      // Marcar completadas al cierre del período
      for (const cid of period.courseIds) {
        completed.add(cid);
      }
    }

    // Todas las 37 materias deben quedar completadas
    expect(completed.size).toBe(37);
  });

  it("prioriza materias críticas / de mayor impacto dominó en el primer semestre (2027.1)", () => {
    const plan = generateBestRoute(realCurriculum.courses, {
      pace: 2,
      startYear: 2027,
      startHalf: 1,
      assumeInProgressCompleted: true,
    });

    const firstSem = plan.periods.find((p) => p.label === "2027.1");
    expect(firstSem).toBeDefined();
    // EDA1 está en el camino crítico (desbloquea DA1 -> DA2/PRED/GI-BD y SI-ML)
    expect(firstSem!.courseIds).toContain("estructuras-de-datos-y-algoritmos-1");
  });

  it("reduce la cantidad de semestres pagos al aumentar el ritmo de 1 a 4", () => {
    const p1 = generateBestRoute(realCurriculum.courses, { pace: 1 });
    const p2 = generateBestRoute(realCurriculum.courses, { pace: 2 });
    const p3 = generateBestRoute(realCurriculum.courses, { pace: 3 });
    const p4 = generateBestRoute(realCurriculum.courses, { pace: 4 });

    expect(p1.totalPaidSemesters).toBe(24);
    expect(p2.totalPaidSemesters).toBe(12);
    expect(p3.totalPaidSemesters).toBe(8);
    expect(p4.totalPaidSemesters).toBe(6);

    expect(p1.unscheduledCourseIds).toEqual([]);
    expect(p4.unscheduledCourseIds).toEqual([]);
  });

  it("reporta materias inalcanzables sin entrar en bucle infinito", () => {
    const broken: Course[] = [
      makeCourse({
        id: "a",
        code: "A",
        prerequisites: [{ courseId: "b", type: "P" }],
      }),
      makeCourse({
        id: "b",
        code: "B",
        prerequisites: [{ courseId: "a", type: "P" }],
      }),
    ];

    const plan = generateBestRoute(broken, { pace: 2 });
    expect(plan.periods).toEqual([]);
    expect(plan.unscheduledCourseIds.sort()).toEqual(["a", "b"]);
  });
});
