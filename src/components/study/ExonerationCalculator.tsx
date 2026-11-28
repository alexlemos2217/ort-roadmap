"use client";

import { useMemo, useState } from "react";
import {
  Calculator,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import type { CourseStudyWorkspace, EvaluationKind } from "@/domain/types";
import { calculateExonerationStatus } from "@/domain/studyEngine";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import { Badge, Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface Props {
  courseId: string;
  workspace: CourseStudyWorkspace;
}

const KIND_LABELS: Record<EvaluationKind, string> = {
  parcial: "Parcial",
  obligatorio: "Obligatorio",
  ejercicio: "Ejercicio",
};

export function ExonerationCalculator({ courseId, workspace }: Props) {
  const updateThresholds = useRoadmapStore((s) => s.updateWorkspaceThresholds);
  const addEvaluation = useRoadmapStore((s) => s.addEvaluation);
  const updateEvaluation = useRoadmapStore((s) => s.updateEvaluation);
  const deleteEvaluation = useRoadmapStore((s) => s.deleteEvaluation);
  const loadTemplate = useRoadmapStore((s) => s.loadOrtEvaluationTemplate);

  const [name, setName] = useState("");
  const [kind, setKind] = useState<EvaluationKind>("parcial");
  const [maxPts, setMaxPts] = useState("30");
  const [minPts, setMinPts] = useState("12");

  const summary = useMemo(
    () =>
      calculateExonerationStatus(
        workspace.evaluations,
        workspace.gananciaPercent,
        workspace.exoneracionPercent
      ),
    [
      workspace.evaluations,
      workspace.gananciaPercent,
      workspace.exoneracionPercent,
    ]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addEvaluation(courseId, {
      name: name.trim(),
      kind,
      puntajeMaximo: Math.max(1, Number(maxPts) || 0),
      puntajeMinimoRequerido: Math.max(0, Number(minPts) || 0),
      puntajeObtenido: null,
    });
    setName("");
  };

  return (
    <section className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#111215] p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Calculadora de Exoneración (ORT)
            </h2>
            <p className="text-[11px] text-zinc-500">
              Control de mínimos obligatorios y puntos faltantes en vivo
            </p>
          </div>
        </div>

        {/* Editable Thresholds */}
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-zinc-950 px-2.5 py-1 text-[11px] text-zinc-400">
            Ganar
            <input
              type="number"
              min={1}
              max={100}
              value={workspace.gananciaPercent}
              onChange={(e) =>
                updateThresholds(courseId, {
                  gananciaPercent: Math.min(
                    100,
                    Math.max(1, Number(e.target.value) || 60)
                  ),
                })
              }
              className="w-10 bg-transparent text-right font-mono font-semibold text-amber-300 focus:outline-none"
            />
            %
          </label>
          <label className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-zinc-950 px-2.5 py-1 text-[11px] text-zinc-400">
            Exonerar
            <input
              type="number"
              min={1}
              max={100}
              value={workspace.exoneracionPercent}
              onChange={(e) =>
                updateThresholds(courseId, {
                  exoneracionPercent: Math.min(
                    100,
                    Math.max(1, Number(e.target.value) || 86)
                  ),
                })
              }
              className="w-10 bg-transparent text-right font-mono font-semibold text-emerald-300 focus:outline-none"
            />
            %
          </label>
        </div>
      </div>

      {/* Live KPIs */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-white/[0.06] bg-zinc-900/60 p-3">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">
            Acumulado
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-zinc-100">
            {summary.earnedPoints}
            <span className="text-xs font-normal text-zinc-500">
              /{summary.totalMaxPoints}
            </span>
          </div>
          <div className="font-mono text-[11px] text-zinc-400">
            {summary.currentPercent.toFixed(1)}%
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-zinc-900/60 p-3">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">
            Mínimos
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            {summary.allMinimumsMet ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-semibold text-emerald-300">
                  Cumplidos
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-rose-400" />
                <span className="text-xs font-semibold text-rose-300">
                  {summary.failedMinimumIds.length} fallado
                </span>
              </>
            )}
          </div>
          <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
            Restan {summary.remainingMaxPoints} pts
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-3">
          <div className="text-[10px] uppercase tracking-wider text-amber-300/80">
            Ganar ({workspace.gananciaPercent}%)
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-200">
            {summary.hasPassed
              ? "Listo"
              : !summary.canStillPass
              ? "No alcanza"
              : `-${summary.pointsNeededToPass.toFixed(1)} pts`}
          </div>
          <div className="font-mono text-[10px] text-zinc-400">
            Meta: {summary.passThresholdPoints.toFixed(1)} pts
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-emerald-300/80">
            Exonerar ({workspace.exoneracionPercent}%)
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-200">
            {summary.hasExonerated
              ? "Exonerado"
              : !summary.canStillExonerate
              ? "No alcanza"
              : `-${summary.pointsNeededToExonerate.toFixed(1)} pts`}
          </div>
          <div className="font-mono text-[10px] text-zinc-400">
            Meta: {summary.exonerationThresholdPoints.toFixed(1)} pts
          </div>
        </div>
      </div>

      {/* Evaluations List */}
      <div className="mt-4 space-y-2">
        {workspace.evaluations.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-white/10 bg-zinc-950/40 px-4 py-6 text-center">
            <p className="text-xs text-zinc-400">
              Todavía no cargaste instancias de evaluación para esta materia.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadTemplate(courseId)}
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Cargar plantilla ORT (Parcial 1 + Oblig. + Parcial 2)
            </Button>
          </div>
        ) : (
          workspace.evaluations.map((ev) => {
            const failedMin =
              ev.puntajeObtenido !== null &&
              ev.puntajeObtenido < ev.puntajeMinimoRequerido;

            return (
              <div
                key={ev.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5",
                  failedMin
                    ? "border-rose-500/45 bg-rose-950/20"
                    : "border-white/[0.07] bg-[#18181B]"
                )}
              >
                <div className="min-w-[140px] flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-zinc-100">
                      {ev.name}
                    </span>
                    <Badge variant="neutral">{KIND_LABELS[ev.kind]}</Badge>
                    {failedMin && (
                      <Badge variant="rose">Bajo mínimo ({ev.puntajeMinimoRequerido})</Badge>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                    Máx: {ev.puntajeMaximo} pts · Mín requerido:{" "}
                    {ev.puntajeMinimoRequerido} pts
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500">Obtenido:</span>
                    <input
                      type="number"
                      min={0}
                      max={ev.puntajeMaximo}
                      step={0.5}
                      placeholder="Pend."
                      value={ev.puntajeObtenido ?? ""}
                      onChange={(e) => {
                        const raw = e.target.value;
                        updateEvaluation(courseId, ev.id, {
                          puntajeObtenido:
                            raw === "" ? null : Math.max(0, Number(raw)),
                        });
                      }}
                      className="w-16 rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 text-right font-mono text-xs tabular-nums text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteEvaluation(courseId, ev.id)}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-rose-400 cursor-pointer"
                    aria-label={`Eliminar ${ev.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Evaluation Form */}
      <form
        onSubmit={handleAdd}
        className="mt-4 grid grid-cols-12 gap-2 border-t border-white/[0.07] pt-3"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nueva instancia (ej: Parcial 1)"
          className="col-span-12 rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none sm:col-span-4"
        />
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as EvaluationKind)}
          className="col-span-4 rounded-lg border border-white/10 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none sm:col-span-3"
        >
          <option value="parcial">Parcial</option>
          <option value="obligatorio">Obligatorio</option>
          <option value="ejercicio">Ejercicio</option>
        </select>
        <input
          type="number"
          min={1}
          value={maxPts}
          onChange={(e) => setMaxPts(e.target.value)}
          placeholder="Máx"
          title="Puntaje máximo"
          className="col-span-3 rounded-lg border border-white/10 bg-zinc-950 px-2 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none sm:col-span-2"
        />
        <input
          type="number"
          min={0}
          value={minPts}
          onChange={(e) => setMinPts(e.target.value)}
          placeholder="Mín"
          title="Puntaje mínimo requerido"
          className="col-span-3 rounded-lg border border-white/10 bg-zinc-950 px-2 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none sm:col-span-2"
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="col-span-2 h-8 px-2 sm:col-span-1"
          title="Agregar instancia"
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </form>
    </section>
  );
}
