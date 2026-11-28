"use client";

import { useMemo, useState } from "react";
import {
  ListChecks,
  Plus,
  ClipboardPaste,
  Trash2,
  RotateCw,
  AlertCircle,
} from "lucide-react";
import type { CourseStudyWorkspace, TopicMastery } from "@/domain/types";
import { getSuggestedReviewTopics } from "@/domain/studyEngine";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface Props {
  courseId: string;
  workspace: CourseStudyWorkspace;
}

const MASTERY_OPTIONS: {
  value: TopicMastery;
  label: string;
  dotClass: string;
  activeClass: string;
}[] = [
  {
    value: "pendiente",
    label: "Pend.",
    dotClass: "bg-zinc-500",
    activeClass: "bg-zinc-800 text-zinc-200 border-zinc-600",
  },
  {
    value: "flojo",
    label: "Flojo",
    dotClass: "bg-rose-400",
    activeClass: "bg-rose-500/20 text-rose-200 border-rose-500/45",
  },
  {
    value: "bien",
    label: "Bien",
    dotClass: "bg-amber-400",
    activeClass: "bg-amber-500/20 text-amber-200 border-amber-500/45",
  },
  {
    value: "dominado",
    label: "Dom.",
    dotClass: "bg-emerald-400",
    activeClass: "bg-emerald-500/20 text-emerald-200 border-emerald-500/45",
  },
];

function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

export function SyllabusTrafficLight({ courseId, workspace }: Props) {
  const addTopicsBulk = useRoadmapStore((s) => s.addTopicsBulk);
  const updateTopicMastery = useRoadmapStore((s) => s.updateTopicMastery);
  const markTopicReviewedToday = useRoadmapStore(
    (s) => s.markTopicReviewedToday
  );
  const deleteTopic = useRoadmapStore((s) => s.deleteTopic);

  const [singleTitle, setSingleTitle] = useState("");
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState("");

  const today = useMemo(() => getTodayISO(), []);
  const suggested = useMemo(
    () => getSuggestedReviewTopics(workspace.topics, today, 7),
    [workspace.topics, today]
  );

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleTitle.trim()) return;
    addTopicsBulk(courseId, [singleTitle]);
    setSingleTitle("");
  };

  const handleAddBulk = () => {
    const lines = bulkText.split(/\r?\n/);
    addTopicsBulk(courseId, lines);
    setBulkText("");
    setBulkMode(false);
  };

  return (
    <section className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#111215] p-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
            <ListChecks className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Semáforo de Temario
            </h2>
            <p className="text-[11px] text-zinc-500">
              {workspace.topics.length} unidades · seguimiento de dominio y
              repaso espaciado
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setBulkMode((v) => !v)}
        >
          <ClipboardPaste className="h-3.5 w-3.5" />
          {bulkMode ? "Cerrar" : "Pegar lista"}
        </Button>
      </div>

      {/* Sugerido para repasar hoy */}
      {suggested.length > 0 && (
        <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
            <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
            Sugerido para repasar hoy ({suggested.length})
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {suggested.slice(0, 5).map((item) => (
              <div
                key={item.topic.id}
                className="flex items-center gap-2 rounded-lg border border-amber-500/20 bg-zinc-950/80 px-2.5 py-1.5 text-xs"
              >
                <span className="max-w-[180px] truncate text-zinc-100">
                  {item.topic.title}
                </span>
                <span className="font-mono text-[10px] text-amber-300">
                  {item.reason === "flojo"
                    ? "Flojo"
                    : item.reason === "stale"
                    ? `${item.daysSinceReview}d sin repaso`
                    : "Sin repaso"}
                </span>
                <button
                  type="button"
                  onClick={() => markTopicReviewedToday(courseId, item.topic.id)}
                  className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                  title="Marcar repasado hoy"
                >
                  Hoy
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bulk Paste Box */}
      {bulkMode && (
        <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-zinc-950 p-3">
          <label className="text-[11px] font-medium text-zinc-400">
            Pegá el temario completo (un tema por línea)
          </label>
          <textarea
            rows={4}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={"Unidad 1: Lógica proposicional\nUnidad 2: Inducción matemática\nUnidad 3: Grafos y árboles"}
            className="w-full rounded-lg border border-white/10 bg-zinc-900 p-2.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setBulkMode(false)}
            >
              Cancelar
            </Button>
            <Button variant="primary" size="sm" onClick={handleAddBulk}>
              Importar temas
            </Button>
          </div>
        </div>
      )}

      {/* Topics List */}
      <div className="mt-4 max-h-[300px] space-y-2 overflow-y-auto pr-1">
        {workspace.topics.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-zinc-950/40 px-4 py-6 text-center text-xs text-zinc-500">
            Agregá temas uno por uno o usá &ldquo;Pegar lista&rdquo; para cargar
            todo el programa de la materia.
          </div>
        ) : (
          workspace.topics.map((topic) => (
            <div
              key={topic.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#18181B] px-3 py-2.5"
            >
              <div className="min-w-[140px] flex-1">
                <div className="text-xs font-medium text-zinc-100">
                  {topic.title}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                  Último repaso: {topic.ultimoRepaso ?? "Nunca"}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1">
                  {MASTERY_OPTIONS.map((opt) => {
                    const active = topic.mastery === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateTopicMastery(courseId, topic.id, opt.value)
                        }
                        className={cn(
                          "flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer",
                          active
                            ? opt.activeClass
                            : "border-white/[0.06] bg-zinc-900 text-zinc-500 hover:text-zinc-300"
                        )}
                      >
                        <span
                          className={cn("h-1.5 w-1.5 rounded-full", opt.dotClass)}
                        />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => markTopicReviewedToday(courseId, topic.id)}
                  className="rounded-md p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-emerald-400 cursor-pointer"
                  title="Marcar repasado hoy"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteTopic(courseId, topic.id)}
                  className="rounded-md p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-rose-400 cursor-pointer"
                  title="Eliminar tema"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Single Add Input */}
      <form
        onSubmit={handleAddSingle}
        className="mt-4 flex items-center gap-2 border-t border-white/[0.07] pt-3"
      >
        <input
          type="text"
          value={singleTitle}
          onChange={(e) => setSingleTitle(e.target.value)}
          placeholder="Agregar unidad o tema..."
          className="flex-1 rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
        />
        <Button type="submit" variant="secondary" size="sm">
          <Plus className="h-3.5 w-3.5" />
          Agregar
        </Button>
      </form>
    </section>
  );
}
