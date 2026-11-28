"use client";

import { useEffect, useMemo, useState } from "react";
import { Timer, Play, Pause, RotateCcw, CheckCircle2 } from "lucide-react";
import curriculumJson from "@data/curriculum.json";
import type { CourseStudyWorkspace, CurriculumData } from "@/domain/types";
import { calculateWeeklyStudyHours } from "@/domain/budgetEngine";
import { getWeeklyStudiedMinutes } from "@/domain/studyEngine";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import { Button, Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface Props {
  courseId: string;
  courseName: string;
  workspace: CourseStudyWorkspace;
}

type TimerPreset = "25_5" | "50_10" | "free";

const defaults = (curriculumJson as CurriculumData).budgetDefaults;

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function DeepWorkTimer({ courseId, courseName, workspace }: Props) {
  const budgetConfig = useRoadmapStore((s) => s.budgetConfig);
  const studySessions = useRoadmapStore((s) => s.studySessions);
  const logStudySession = useRoadmapStore((s) => s.logStudySession);

  const [preset, setPreset] = useState<TimerPreset>("25_5");
  const [phase, setPhase] = useState<"focus" | "break">("focus");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");
  const [isRunning, setIsRunning] = useState(false);

  const getInitialSeconds = (p: TimerPreset, ph: "focus" | "break") => {
    if (p === "25_5") return (ph === "focus" ? 25 : 5) * 60;
    if (p === "50_10") return (ph === "focus" ? 50 : 10) * 60;
    return 0; // free mode counts UP
  };

  const [seconds, setSeconds] = useState<number>(() =>
    getInitialSeconds("25_5", "focus")
  );
  const [lastLoggedMsg, setLastLoggedMsg] = useState<string | null>(null);

  const switchPreset = (nextPreset: TimerPreset) => {
    setIsRunning(false);
    setPreset(nextPreset);
    setPhase("focus");
    setSeconds(getInitialSeconds(nextPreset, "focus"));
  };

  useEffect(() => {
    if (!isRunning) return;

    const interval = window.setInterval(() => {
      setSeconds((prev) => {
        if (preset === "free") {
          return prev + 1;
        }
        if (prev <= 1) {
          setIsRunning(false);
          if (phase === "focus") {
            const mins = preset === "25_5" ? 25 : 50;
            logStudySession(
              courseId,
              mins,
              selectedTopicId || undefined
            );
            setLastLoggedMsg(`Sesión registrada: +${mins} min en ${courseName}`);
            setPhase("break");
            return getInitialSeconds(preset, "break");
          } else {
            setPhase("focus");
            return getInitialSeconds(preset, "focus");
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRunning, preset, phase, courseId, courseName, selectedTopicId, logStudySession]);

  const handleManualLog = () => {
    let elapsedMinutes = 0;
    if (preset === "free") {
      elapsedMinutes = Math.max(1, Math.round(seconds / 60));
    } else {
      const total = getInitialSeconds(preset, "focus");
      const elapsed = Math.max(60, total - seconds);
      elapsedMinutes = Math.max(1, Math.round(elapsed / 60));
    }
    setIsRunning(false);
    logStudySession(courseId, elapsedMinutes, selectedTopicId || undefined);
    setLastLoggedMsg(
      `Sesión guardada: +${elapsedMinutes} min en ${courseName}`
    );
    setPhase("focus");
    setSeconds(getInitialSeconds(preset, "focus"));
  };

  const weeklyGoalHours = calculateWeeklyStudyHours(
    budgetConfig.pace,
    defaults.horasSemanalesPorRitmo
  );
  const weeklyGoalMinutes = weeklyGoalHours * 60;
  const weeklyStudiedMinutes = useMemo(
    () => getWeeklyStudiedMinutes(studySessions),
    [studySessions]
  );
  const weeklyPct = Math.min(
    100,
    Math.round((weeklyStudiedMinutes / Math.max(1, weeklyGoalMinutes)) * 100)
  );

  return (
    <section className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#111215] p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
            <Timer className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Deep Work / Pomodoro
            </h2>
            <p className="text-[11px] text-zinc-500">
              Vinculado a {courseName} y tu meta semanal
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-zinc-950 p-0.5">
          {(
            [
              ["25_5", "25/5"],
              ["50_10", "50/10"],
              ["free", "Libre"],
            ] as [TimerPreset, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => switchPreset(id)}
              className={cn(
                "rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer",
                preset === id
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-300"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Topic Selector */}
      <div className="mt-4 flex items-center gap-2">
        <label className="text-[11px] text-zinc-400 shrink-0">Tema:</label>
        <select
          value={selectedTopicId}
          onChange={(e) => setSelectedTopicId(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
        >
          <option value="">General ({courseName})</option>
          {workspace.topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </div>

      {/* Clock Display */}
      <div className="my-5 flex flex-col items-center justify-center rounded-2xl border border-white/[0.06] bg-zinc-950/70 py-6">
        <Badge variant={phase === "focus" ? "cyan" : "emerald"}>
          {preset === "free"
            ? "Cronómetro libre"
            : phase === "focus"
            ? "Bloque de enfoque"
            : "Descanso"}
        </Badge>
        <div className="mt-3 font-mono text-5xl font-bold tracking-tight tabular-nums text-zinc-50">
          {formatClock(seconds)}
        </div>

        <div className="mt-5 flex items-center gap-2">
          <Button
            variant={isRunning ? "amber" : "primary"}
            size="md"
            onClick={() => setIsRunning((r) => !r)}
          >
            {isRunning ? (
              <>
                <Pause className="h-4 w-4" /> Pausar
              </>
            ) : (
              <>
                <Play className="h-4 w-4" /> Iniciar
              </>
            )}
          </Button>
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              setIsRunning(false);
              setPhase("focus");
              setSeconds(getInitialSeconds(preset, "focus"));
            }}
            title="Reiniciar"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={handleManualLog}
            title="Guardar tiempo estudiado en el registro semanal"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Registrar
          </Button>
        </div>

        {lastLoggedMsg && (
          <p className="mt-3 text-[11px] font-medium text-emerald-400">
            {lastLoggedMsg}
          </p>
        )}
      </div>

      {/* Weekly Progress Bar */}
      <div className="mt-auto space-y-2 rounded-xl border border-white/[0.07] bg-zinc-900/50 p-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-zinc-300">
            Meta semanal de estudio
          </span>
          <span className="font-mono font-semibold tabular-nums text-cyan-300">
            {(weeklyStudiedMinutes / 60).toFixed(1)} h / {weeklyGoalHours} h (
            {weeklyPct}%)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-cyan-400 transition-all duration-300"
            style={{ width: `${weeklyPct}%` }}
          />
        </div>
      </div>
    </section>
  );
}
