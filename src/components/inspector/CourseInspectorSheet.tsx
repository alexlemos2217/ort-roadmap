"use client";

import { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  ArrowUpRight,
  GitBranch,
  Flame,
  Lock,
  CheckCircle2,
  Clock,
  CircleDashed,
  Link as LinkIcon,
  ShieldAlert,
  BookOpen,
} from "lucide-react";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import {
  computeCriticalPath,
  computeDominoImpact,
  getCourseEligibility,
} from "@/domain/graphEngine";
import type { CourseStatus } from "@/domain/types";
import { Badge, Button } from "@/components/ui/primitives";
import { STATUS_LABELS, cn } from "@/lib/utils";

const STATUS_OPTIONS: {
  value: CourseStatus;
  label: string;
  icon: typeof CheckCircle2;
  activeClass: string;
}[] = [
  {
    value: "aprobada_exoneracion",
    label: "Exonerada",
    icon: CheckCircle2,
    activeClass: "border-emerald-500/50 bg-emerald-500/15 text-emerald-300",
  },
  {
    value: "aprobada_examen",
    label: "Examen",
    icon: CheckCircle2,
    activeClass: "border-emerald-500/50 bg-emerald-500/15 text-emerald-300",
  },
  {
    value: "en_curso",
    label: "En curso",
    icon: Clock,
    activeClass: "border-amber-500/50 bg-amber-500/15 text-amber-300",
  },
  {
    value: "pendiente",
    label: "Pendiente",
    icon: CircleDashed,
    activeClass: "border-zinc-600 bg-zinc-800 text-zinc-200",
  },
];

export function CourseInspectorSheet() {
  const selectedCourseId = useRoadmapStore((s) => s.selectedCourseId);
  const selectCourse = useRoadmapStore((s) => s.selectCourse);
  const focusCourseOnGraph = useRoadmapStore((s) => s.focusCourseOnGraph);
  const openStudyWorkspace = useRoadmapStore((s) => s.openStudyWorkspace);
  const courses = useRoadmapStore((s) => s.courses);
  const updateCourse = useRoadmapStore((s) => s.updateCourse);

  const byId = useMemo(
    () => new Map(courses.map((c) => [c.id, c])),
    [courses]
  );

  const course = selectedCourseId ? byId.get(selectedCourseId) ?? null : null;

  const analysis = useMemo(() => {
    if (!course) return null;
    const domino = computeDominoImpact(courses);
    const critical = computeCriticalPath(courses, {
      targetCourseId: "proyecto",
    });
    const eligibility = getCourseEligibility(courses, course.id);
    const info = domino[course.id];
    return {
      isCritical: critical.courseIds.includes(course.id),
      directUnlocks: info?.directUnlocks ?? [],
      transitiveCount: info?.impactScore ?? 0,
      eligibility,
    };
  }, [courses, course]);

  const isApproved =
    course?.status === "aprobada_exoneracion" ||
    course?.status === "aprobada_examen";

  return (
    <AnimatePresence>
      {course && analysis && (
        <motion.aside
          key="inspector-sheet"
          initial={{ x: "100%", opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "100%", opacity: 0.6 }}
          transition={{ type: "spring", stiffness: 340, damping: 32 }}
          className="fixed top-[57px] right-0 bottom-0 z-40 flex w-full max-w-[400px] flex-col border-l border-white/[0.08] bg-[#111215]/95 shadow-2xl backdrop-blur-xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] p-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-semibold text-zinc-400">
                  {course.code}
                </span>
                <Badge variant="neutral">Sem {course.semester}</Badge>
                <Badge
                  variant={
                    course.milestone === "analista" ? "amber" : "cyan"
                  }
                >
                  {course.milestone === "analista"
                    ? "Analista"
                    : "Licenciado"}
                </Badge>
                {analysis.isCritical && (
                  <Badge variant="rose">
                    <Flame className="h-3 w-3" /> Crítica
                  </Badge>
                )}
              </div>
              <h2 className="text-base font-semibold tracking-tight text-zinc-50 leading-snug">
                {course.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => selectCourse(null)}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 cursor-pointer"
              aria-label="Cerrar inspector"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-6 overflow-y-auto p-5">
            {/* Acceso directo al Workspace de Estudio Activo */}
            {course.status === "en_curso" && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-emerald-200">
                      Materia en curso
                    </div>
                    <p className="text-[11px] text-emerald-200/75">
                      Calculadora ORT, temario, Pomodoro y radar de entregas.
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => openStudyWorkspace(course.id)}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Abrir Workspace
                  </Button>
                </div>
              </div>
            )}

            {/* Estado */}
            <section className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Estado académico
              </label>
              <div className="grid grid-cols-2 gap-2">
                {STATUS_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = course.status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        updateCourse(course.id, { status: opt.value })
                      }
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                        active
                          ? opt.activeClass
                          : "border-white/[0.07] bg-zinc-900/60 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Nota y fecha si está aprobada */}
            {isApproved && (
              <section className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.07] bg-zinc-900/50 p-3.5">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-zinc-400">
                    Nota (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={course.grade ?? ""}
                    placeholder="Ej: 88"
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "") {
                        updateCourse(course.id, { grade: undefined });
                      } else {
                        const num = Math.min(100, Math.max(0, Number(raw)));
                        updateCourse(course.id, { grade: num });
                      }
                    }}
                    className="w-full rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 font-mono text-sm tabular-nums text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-zinc-400">
                    Fecha aprobación
                  </label>
                  <input
                    type="date"
                    value={course.completedDate ?? ""}
                    onChange={(e) =>
                      updateCourse(course.id, {
                        completedDate: e.target.value || undefined,
                      })
                    }
                    className="w-full rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>
              </section>
            )}

            {/* Elegibilidad actual */}
            {course.status === "pendiente" && (
              <section
                className={cn(
                  "rounded-xl border p-3.5 text-xs",
                  analysis.eligibility.eligible
                    ? "border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-200"
                    : "border-amber-500/25 bg-amber-500/[0.06] text-amber-200"
                )}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {analysis.eligibility.eligible ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      Habilitada para cursar ahora
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4 text-amber-400" />
                      Bloqueada por previas o standing
                    </>
                  )}
                </div>
                {analysis.eligibility.missingStanding > 0 && (
                  <p className="mt-1.5 text-[11px] text-amber-200/80">
                    Requiere {course.standingRequired} materias con crédito
                    total (faltan{" "}
                    <span className="font-mono font-semibold">
                      {analysis.eligibility.missingStanding}
                    </span>
                    ).
                  </p>
                )}
              </section>
            )}

            {/* Previas (hacia atrás — Ámbar) */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Previas requeridas
                </span>
                {course.standingRequired && (
                  <Badge variant="amber">
                    <ShieldAlert className="h-3 w-3" />
                    Standing: {course.standingRequired} mat.
                  </Badge>
                )}
              </div>

              {course.prerequisites.length === 0 ? (
                <p className="rounded-xl border border-white/[0.06] bg-zinc-900/40 px-3 py-2.5 text-xs text-zinc-500">
                  Sin previas directas registradas.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {course.prerequisites.map((p) => {
                    const pCourse = byId.get(p.courseId);
                    if (!pCourse) return null;
                    return (
                      <button
                        key={p.courseId}
                        type="button"
                        onClick={() => focusCourseOnGraph(pCourse.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.05] px-3 py-2 text-left transition-colors hover:bg-amber-500/[0.12] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-zinc-100">
                            {pCourse.name}
                          </div>
                          <div className="font-mono text-[10px] text-zinc-400">
                            {pCourse.code} · {STATUS_LABELS[pCourse.status]}
                          </div>
                        </div>
                        <Badge variant="amber">
                          {p.type === "T" ? "Total (T)" : "Parcial (P)"}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Desbloqueos (hacia adelante — Cian/Esmeralda) */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Desbloquea (Impacto Dominó)
                </span>
                <Badge variant="cyan">
                  <GitBranch className="h-3 w-3" />
                  {analysis.transitiveCount} futuras
                </Badge>
              </div>

              {analysis.directUnlocks.length === 0 ? (
                <p className="rounded-xl border border-white/[0.06] bg-zinc-900/40 px-3 py-2.5 text-xs text-zinc-500">
                  No es previa directa de otras materias.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {analysis.directUnlocks.map((uid) => {
                    const uCourse = byId.get(uid);
                    if (!uCourse) return null;
                    return (
                      <button
                        key={uid}
                        type="button"
                        onClick={() => focusCourseOnGraph(uCourse.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-cyan-500/20 bg-cyan-500/[0.05] px-3 py-2 text-left transition-colors hover:bg-cyan-500/[0.12] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-zinc-100">
                            {uCourse.name}
                          </div>
                          <div className="font-mono text-[10px] text-zinc-400">
                            {uCourse.code} · Sem {uCourse.semester}
                          </div>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Link a apuntes */}
            <section className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <LinkIcon className="h-3.5 w-3.5" /> Link a apuntes / Notion /
                Drive
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={course.notesUrl ?? ""}
                  placeholder="https://notion.so/..."
                  onChange={(e) =>
                    updateCourse(course.id, { notesUrl: e.target.value })
                  }
                  className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />
                {course.notesUrl && (
                  <a
                    href={course.notesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-zinc-900 text-emerald-400 hover:bg-zinc-800"
                    title="Abrir apuntes"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
              </div>
            </section>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
