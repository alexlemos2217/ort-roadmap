"use client";

import { useMemo } from "react";
import {
  Network,
  CalendarRange,
  Calculator,
  BookOpen,
  Search,
  FlaskConical,
  GraduationCap,
} from "lucide-react";
import { useRoadmapStore, type ActiveView } from "@/store/useRoadmapStore";
import { countTotalCredits } from "@/domain/graphEngine";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const NAV_ITEMS: {
  id: ActiveView;
  label: string;
  icon: typeof Network;
}[] = [
  { id: "graph", label: "Mapa de Previas", icon: Network },
  { id: "route", label: "Mejor Ruta", icon: CalendarRange },
  { id: "budget", label: "Simulador & Presupuesto", icon: Calculator },
  { id: "study", label: "Estudio Activo", icon: BookOpen },
];

export function TopNav() {
  const activeView = useRoadmapStore((s) => s.activeView);
  const setActiveView = useRoadmapStore((s) => s.setActiveView);
  const setCommandOpen = useRoadmapStore((s) => s.setCommandOpen);
  const isSimulating = useRoadmapStore((s) => s.isSimulating);
  const startSimulation = useRoadmapStore((s) => s.startSimulation);
  const courses = useRoadmapStore((s) => s.courses);

  const stats = useMemo(() => {
    const approved = countTotalCredits(courses);
    const inProgress = courses.filter((c) => c.status === "en_curso").length;
    const total = courses.length;
    const pct = total > 0 ? Math.round((approved / total) * 100) : 0;
    return { approved, inProgress, total, pct };
  }, [courses]);

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#111215]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-2.5">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <GraduationCap className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-zinc-100">
              ORT Roadmap
            </div>
            <div className="font-mono text-[11px] text-zinc-500">
              Lic. en Sistemas · Plan 2019
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav
          aria-label="Vistas principales"
          className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-zinc-950/70 p-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-zinc-800 text-zinc-50 shadow-sm"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{item.label}</span>
                {item.id === "study" && stats.inProgress > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 font-mono text-[10px] font-semibold text-amber-300">
                    {stats.inProgress}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Telemetry + Actions */}
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2.5 rounded-lg border border-white/[0.07] bg-zinc-900/70 px-3 py-1.5 lg:flex">
            <span className="font-mono text-xs font-semibold tabular-nums text-emerald-400">
              {stats.approved}/{stats.total}
            </span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${stats.pct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] tabular-nums text-zinc-400">
              {stats.pct}%
            </span>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setCommandOpen(true)}
            className="gap-2 text-zinc-400"
            title="Buscar materia (Ctrl+K)"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Buscar</span>
            <kbd className="hidden rounded border border-white/10 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
              Ctrl K
            </kbd>
          </Button>

          {!isSimulating && (
            <Button
              variant="amber"
              size="sm"
              onClick={startSimulation}
              title="Activar Modo Simulación (What-If)"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Simular What-If</span>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
