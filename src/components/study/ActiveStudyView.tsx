"use client";

import { useMemo, useState } from "react";
import { BookOpen, ArrowUpRight, Network, Sparkles, LayoutGrid } from "lucide-react";
import type { CourseStudyWorkspace } from "@/domain/types";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import { Button, Badge } from "@/components/ui/primitives";
import { ExonerationCalculator } from "./ExonerationCalculator";
import { SyllabusTrafficLight } from "./SyllabusTrafficLight";
import { DeepWorkTimer } from "./DeepWorkTimer";
import { DeliverablesRadar } from "./DeliverablesRadar";
import { AiStudyHub } from "./ai/AiStudyHub";
import { cn } from "@/lib/utils";

function defaultWorkspace(courseId: string): CourseStudyWorkspace {
  return {
    courseId,
    gananciaPercent: 60,
    exoneracionPercent: 86,
    evaluations: [],
    topics: [],
    deliverables: [],
  };
}

export function ActiveStudyView() {
  const courses = useRoadmapStore((s) => s.courses);
  const studyWorkspaces = useRoadmapStore((s) => s.studyWorkspaces);
  const activeStudyCourseId = useRoadmapStore((s) => s.activeStudyCourseId);
  const setActiveStudyCourseId = useRoadmapStore(
    (s) => s.setActiveStudyCourseId
  );
  const setActiveView = useRoadmapStore((s) => s.setActiveView);
  const focusCourseOnGraph = useRoadmapStore((s) => s.focusCourseOnGraph);
  const [workspaceTab, setWorkspaceTab] = useState<"daily" | "ai">("daily");

  const inProgressCourses = useMemo(
    () => courses.filter((c) => c.status === "en_curso"),
    [courses]
  );

  const activeCourse = useMemo(() => {
    if (inProgressCourses.length === 0) return null;
    return (
      inProgressCourses.find((c) => c.id === activeStudyCourseId) ??
      inProgressCourses[0]
    );
  }, [inProgressCourses, activeStudyCourseId]);

  if (!activeCourse) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-20 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-zinc-900 text-zinc-400">
          <BookOpen className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-zinc-100">
          No tenés materias marcadas &ldquo;En curso&rdquo;
        </h1>
        <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
          Marcá una o más materias como <strong>En curso</strong> desde el
          Inspector en el Mapa de Previas para activar su Workspace de estudio
          diario.
        </p>
        <Button
          variant="primary"
          size="md"
          onClick={() => setActiveView("graph")}
          className="mt-5"
        >
          <Network className="h-4 w-4" />
          Ir al Mapa de Previas
        </Button>
      </div>
    );
  }

  const workspace =
    studyWorkspaces[activeCourse.id] ?? defaultWorkspace(activeCourse.id);

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-5 px-4 py-6">
      {/* Workspace Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#111215] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Workspace:
          </span>
          {inProgressCourses.map((c) => {
            const selected = c.id === activeCourse.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveStudyCourseId(c.id)}
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                  selected
                    ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
                    : "border-white/[0.08] bg-zinc-950/70 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                )}
              >
                <span className="font-mono text-[11px] opacity-75">
                  {c.code}
                </span>
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-navigation: Panel Diario vs Estudiar con IA */}
          <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => setWorkspaceTab("daily")}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                workspaceTab === "daily"
                  ? "bg-zinc-800 text-zinc-50"
                  : "text-zinc-400 hover:text-zinc-200"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Panel Diario
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceTab("ai")}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                workspaceTab === "ai"
                  ? "bg-emerald-500/20 text-emerald-200 border border-emerald-500/35"
                  : "text-zinc-400 hover:text-zinc-200"
              )}
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Estudiar con IA
            </button>
          </div>

          <Badge variant="amber">Sem {activeCourse.semester}</Badge>
          {activeCourse.notesUrl && (
            <a
              href={activeCourse.notesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-zinc-800"
            >
              Apuntes
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => focusCourseOnGraph(activeCourse.id)}
          >
            <Network className="h-3.5 w-3.5" />
            Ver en grafo
          </Button>
        </div>
      </div>

      {workspaceTab === "ai" ? (
        <AiStudyHub
          courseId={activeCourse.id}
          courseName={activeCourse.name}
          workspace={workspace}
        />
      ) : (
        /* 4 Workspace Modules — Asymmetric 7/5 Grid */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-7">
            <ExonerationCalculator
              courseId={activeCourse.id}
              workspace={workspace}
            />
            <SyllabusTrafficLight
              courseId={activeCourse.id}
              workspace={workspace}
            />
          </div>

          <div className="flex flex-col gap-5 lg:col-span-5">
            <DeepWorkTimer
              courseId={activeCourse.id}
              courseName={activeCourse.name}
              workspace={workspace}
            />
            <DeliverablesRadar
              courseId={activeCourse.id}
              workspace={workspace}
            />
          </div>
        </div>
      )}
    </div>
  );
}
