"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  Award,
  Flame,
  Pin,
  PinOff,
  RotateCcw,
  Sun,
  Calendar,
} from "lucide-react";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import {
  computeCriticalPath,
  computeDominoImpact,
  generateBestRoute,
} from "@/domain/graphEngine";
import type { Course, PlannedPeriod, StudyPace } from "@/domain/types";
import { Badge, Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface PeriodViolation {
  courseId: string;
  periodLabel: string;
  message: string;
}

function periodSortKey(p: PlannedPeriod): number {
  const kindOrder = p.kind === "verano" ? 0 : p.half === 1 ? 1 : 2;
  return p.year * 10 + kindOrder;
}

function parsePeriodLabel(label: string): PlannedPeriod {
  const veranoMatch = /^Verano\s+(\d{4})$/.exec(label);
  if (veranoMatch) {
    return {
      label,
      year: Number(veranoMatch[1]),
      kind: "verano",
      courseIds: [],
    };
  }
  const semMatch = /^(\d{4})\.([12])$/.exec(label);
  if (semMatch) {
    return {
      label,
      year: Number(semMatch[1]),
      kind: "semestre",
      half: Number(semMatch[2]) as 1 | 2,
      courseIds: [],
    };
  }
  return { label, year: 2099, kind: "semestre", half: 1, courseIds: [] };
}

export function BestRouteView() {
  const courses = useRoadmapStore((s) => s.courses);
  const budgetConfig = useRoadmapStore((s) => s.budgetConfig);
  const setBudgetConfig = useRoadmapStore((s) => s.setBudgetConfig);
  const pinnedPeriods = useRoadmapStore((s) => s.pinnedPeriods);
  const pinCourseToPeriod = useRoadmapStore((s) => s.pinCourseToPeriod);
  const unpinCourse = useRoadmapStore((s) => s.unpinCourse);
  const clearAllPins = useRoadmapStore((s) => s.clearAllPins);
  const selectCourse = useRoadmapStore((s) => s.selectCourse);

  const byId = useMemo(
    () => new Map(courses.map((c) => [c.id, c])),
    [courses]
  );

  const basePlan = useMemo(
    () =>
      generateBestRoute(courses, {
        pace: budgetConfig.pace,
        startYear: budgetConfig.startYear,
        startHalf: 1,
        assumeInProgressCompleted: true,
        maxTalleresPerRecess: budgetConfig.includeSummerTalleres ? 1 : 0,
      }),
    [courses, budgetConfig.pace, budgetConfig.startYear, budgetConfig.includeSummerTalleres]
  );

  const criticalSet = useMemo(
    () =>
      new Set(
        computeCriticalPath(courses, { targetCourseId: "proyecto" }).courseIds
      ),
    [courses]
  );

  const dominoMap = useMemo(() => computeDominoImpact(courses), [courses]);

  // Mezclar ruta automática con materias fijadas manualmente y validar previas en orden cronológico
  const { periods, violationsByCourse, allViolations, allPeriodLabels } =
    useMemo(() => {
      const periodMap = new Map<string, PlannedPeriod>();
      for (const p of basePlan.periods) {
        periodMap.set(p.label, { ...p, courseIds: [...p.courseIds] });
      }

      // Asegurar que existan períodos destino para cualquier pin
      for (const targetLabel of Object.values(pinnedPeriods)) {
        if (!periodMap.has(targetLabel)) {
          periodMap.set(targetLabel, parsePeriodLabel(targetLabel));
        }
      }

      // Reubicar materias fijadas
      for (const [courseId, targetLabel] of Object.entries(pinnedPeriods)) {
        const course = byId.get(courseId);
        if (!course || course.status !== "pendiente") continue;

        for (const period of periodMap.values()) {
          period.courseIds = period.courseIds.filter((id) => id !== courseId);
        }
        const target = periodMap.get(targetLabel);
        if (target && !target.courseIds.includes(courseId)) {
          target.courseIds.push(courseId);
        }
      }

      const sortedPeriods = [...periodMap.values()]
        .filter((p) => p.courseIds.length > 0)
        .sort((a, b) => periodSortKey(a) - periodSortKey(b));

      // Validar previas y standing cronológicamente
      const completed = new Set<string>(
        courses
          .filter(
            (c) =>
              c.status === "aprobada_exoneracion" ||
              c.status === "aprobada_examen" ||
              c.status === "en_curso"
          )
          .map((c) => c.id)
      );

      const violationsByCourse = new Map<string, PeriodViolation[]>();
      const allViolations: PeriodViolation[] = [];

      for (const period of sortedPeriods) {
        for (const cid of period.courseIds) {
          const course: Course | undefined = byId.get(cid);
          if (!course) continue;
          const courseViolations: PeriodViolation[] = [];

          for (const prereq of course.prerequisites) {
            if (!completed.has(prereq.courseId)) {
              const pName = byId.get(prereq.courseId)?.name ?? prereq.courseId;
              courseViolations.push({
                courseId: cid,
                periodLabel: period.label,
                message: `Falta previa: ${pName} (${prereq.type})`,
              });
            }
          }

          if (
            course.standingRequired !== undefined &&
            completed.size < course.standingRequired
          ) {
            courseViolations.push({
              courseId: cid,
              periodLabel: period.label,
              message: `Standing insuficiente: requiere ${course.standingRequired} mat. (tenés ${completed.size})`,
            });
          }

          if (courseViolations.length > 0) {
            violationsByCourse.set(cid, courseViolations);
            allViolations.push(...courseViolations);
          }
        }

        for (const cid of period.courseIds) {
          completed.add(cid);
        }
      }

      const labels = sortedPeriods.map((p) => p.label);

      return {
        periods: sortedPeriods,
        violationsByCourse,
        allViolations,
        allPeriodLabels: labels,
      };
    }, [basePlan.periods, pinnedPeriods, byId, courses]);

  const pinnedCount = Object.keys(pinnedPeriods).length;

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-5 px-4 py-6">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#111215] p-4">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight text-zinc-50">
            Mejor Ruta Automática
          </h1>
          <p className="text-xs text-zinc-400">
            Prioriza camino crítico e impacto dominó. Podés fijar cualquier
            materia a otro semestre y ver alertas de previas al instante.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Pace Selector */}
          <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-zinc-950 p-1">
            <span className="px-2 text-[11px] text-zinc-500">Ritmo:</span>
            {([1, 2, 3, 4] as StudyPace[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setBudgetConfig({ pace: p })}
                className={cn(
                  "rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer",
                  budgetConfig.pace === p
                    ? "bg-emerald-500 text-zinc-950"
                    : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                )}
              >
                {p}/sem
              </button>
            ))}
          </div>

          {/* Milestones */}
          <div className="flex items-center gap-2">
            <Badge variant="amber">
              <Award className="h-3 w-3" />
              Analista: {basePlan.analistaCompletionLabel ?? "—"}
            </Badge>
            <Badge variant="emerald">
              <Award className="h-3 w-3" />
              Licenciado: {basePlan.licenciadoCompletionLabel ?? "—"}
            </Badge>
          </div>

          {pinnedCount > 0 && (
            <Button variant="outline" size="sm" onClick={clearAllPins}>
              <RotateCcw className="h-3.5 w-3.5" />
              Limpiar fijadas ({pinnedCount})
            </Button>
          )}
        </div>
      </div>

      {/* Violation Alert Banner */}
      {allViolations.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <div className="space-y-1">
            <div className="font-semibold text-rose-100">
              Se detectaron {allViolations.length} violaciones de previas o
              standing en tu ruta personalizada
            </div>
            <p className="text-rose-200/80">
              Revisá las tarjetas marcadas en rojo para reubicar la materia o
              quitar el pin y volver a la secuencia válida.
            </p>
          </div>
        </div>
      )}

      {/* Horizontal Semester Columns */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {periods.map((period) => {
          const isSummer = period.kind === "verano";
          const periodHasError = period.courseIds.some((cid) =>
            violationsByCourse.has(cid)
          );

          return (
            <div
              key={period.label}
              className={cn(
                "flex w-[280px] shrink-0 flex-col rounded-2xl border bg-[#111215]",
                periodHasError
                  ? "border-rose-500/45"
                  : isSummer
                  ? "border-cyan-500/25"
                  : "border-white/[0.08]"
              )}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                <div className="flex items-center gap-2">
                  {isSummer ? (
                    <Sun className="h-4 w-4 text-cyan-400" />
                  ) : (
                    <Calendar className="h-4 w-4 text-emerald-400" />
                  )}
                  <span className="font-mono text-sm font-semibold text-zinc-100">
                    {period.label}
                  </span>
                </div>
                <Badge variant={isSummer ? "cyan" : "neutral"}>
                  {period.courseIds.length}{" "}
                  {isSummer ? "taller" : period.courseIds.length === 1 ? "mat." : "mat."}
                </Badge>
              </div>

              {/* Course Cards */}
              <div className="flex flex-1 flex-col gap-2.5 p-3">
                {period.courseIds.map((cid) => {
                  const course = byId.get(cid);
                  if (!course) return null;
                  const isPinned = Boolean(pinnedPeriods[cid]);
                  const violations = violationsByCourse.get(cid) ?? [];
                  const isCritical = criticalSet.has(cid);
                  const domino = dominoMap[cid]?.impactScore ?? 0;

                  return (
                    <div
                      key={cid}
                      className={cn(
                        "rounded-xl border p-3 transition-colors",
                        violations.length > 0
                          ? "border-rose-500/50 bg-rose-950/20"
                          : isPinned
                          ? "border-amber-500/35 bg-amber-950/15"
                          : "border-white/[0.07] bg-[#18181B] hover:border-white/15"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => selectCourse(cid)}
                          className="text-left cursor-pointer group"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-semibold text-zinc-400">
                              {course.code}
                            </span>
                            {isCritical && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                                <Flame className="h-2.5 w-2.5" /> Crítica
                              </span>
                            )}
                            {course.costType === "gratuita" && (
                              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300">
                                GRATIS
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs font-medium text-zinc-100 group-hover:text-emerald-300 transition-colors">
                            {course.name}
                          </div>
                        </button>

                        {domino > 0 && (
                          <span className="shrink-0 font-mono text-[10px] text-cyan-400">
                            +{domino}
                          </span>
                        )}
                      </div>

                      {/* Pin / Move Controls */}
                      <div className="mt-3 flex items-center gap-1.5">
                        <Pin
                          className={cn(
                            "h-3 w-3 shrink-0",
                            isPinned ? "text-amber-400" : "text-zinc-600"
                          )}
                        />
                        <select
                          aria-label={`Mover ${course.name} a otro semestre`}
                          value={period.label}
                          onChange={(e) =>
                            pinCourseToPeriod(cid, e.target.value)
                          }
                          className="w-full rounded-md border border-white/10 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-300 focus:border-emerald-500/60 focus:outline-none cursor-pointer"
                        >
                          {allPeriodLabels.map((lbl) => (
                            <option key={lbl} value={lbl}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                        {isPinned && (
                          <button
                            type="button"
                            onClick={() => unpinCourse(cid)}
                            className="rounded-md border border-white/10 bg-zinc-900 p-1 text-amber-300 hover:bg-zinc-800 cursor-pointer"
                            title="Quitar pin"
                          >
                            <PinOff className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      {/* Immediate Violation Messages */}
                      {violations.length > 0 && (
                        <div className="mt-2.5 space-y-1 rounded-lg bg-rose-500/15 px-2.5 py-2 text-[11px] text-rose-200">
                          {violations.map((v, i) => (
                            <div key={i} className="flex items-start gap-1.5">
                              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-rose-400" />
                              <span>{v.message}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
