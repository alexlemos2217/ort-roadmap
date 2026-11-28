"use client";

import { useMemo, useState } from "react";
import {
  Radar,
  Plus,
  Trash2,
  CheckSquare,
  Square,
  CalendarClock,
} from "lucide-react";
import type { CourseStudyWorkspace, DeliverableKind } from "@/domain/types";
import { daysBetweenISO } from "@/domain/studyEngine";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import { Badge, Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface Props {
  courseId: string;
  workspace: CourseStudyWorkspace;
}

function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

export function DeliverablesRadar({ courseId, workspace }: Props) {
  const addDeliverable = useRoadmapStore((s) => s.addDeliverable);
  const deleteDeliverable = useRoadmapStore((s) => s.deleteDeliverable);
  const addSubtask = useRoadmapStore((s) => s.addDeliverableSubtask);
  const toggleSubtask = useRoadmapStore((s) => s.toggleDeliverableSubtask);
  const deleteSubtask = useRoadmapStore((s) => s.deleteDeliverableSubtask);

  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<DeliverableKind>("entrega");
  const [dueDate, setDueDate] = useState(() => getTodayISO());
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>(
    {}
  );

  const today = useMemo(() => getTodayISO(), []);

  const sortedDeliverables = useMemo(
    () =>
      [...workspace.deliverables].sort((a, b) =>
        a.dueDate.localeCompare(b.dueDate)
      ),
    [workspace.deliverables]
  );

  const handleAddDeliverable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;
    addDeliverable(courseId, {
      title: title.trim(),
      kind,
      dueDate,
    });
    setTitle("");
  };

  return (
    <section className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#111215] p-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
            <Radar className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Radar de Entregas y Parciales
            </h2>
            <p className="text-[11px] text-zinc-500">
              Cuenta regresiva y checklist de subtareas por fecha límite
            </p>
          </div>
        </div>
        <Badge variant="neutral">{workspace.deliverables.length}</Badge>
      </div>

      {/* Deliverables List */}
      <div className="mt-4 max-h-[340px] space-y-3 overflow-y-auto pr-1">
        {sortedDeliverables.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-zinc-950/40 px-4 py-6 text-center text-xs text-zinc-500">
            Cargá tus próximos parciales, obligatorios o entregas para seguir la
            cuenta regresiva y dividirlos en subtareas.
          </div>
        ) : (
          sortedDeliverables.map((item) => {
            const daysLeft = daysBetweenISO(today, item.dueDate);
            const doneCount = item.subtasks.filter((s) => s.done).length;
            const totalSubs = item.subtasks.length;
            const subPct =
              totalSubs > 0 ? Math.round((doneCount / totalSubs) * 100) : 0;

            const countdownLabel =
              daysLeft < 0
                ? `Vencida (${Math.abs(daysLeft)}d)`
                : daysLeft === 0
                ? "Hoy"
                : daysLeft === 1
                ? "Mañana"
                : `En ${daysLeft} días`;

            const badgeVariant =
              daysLeft <= 0
                ? "rose"
                : daysLeft <= 4
                ? "amber"
                : "cyan";

            return (
              <div
                key={item.id}
                className="rounded-xl border border-white/[0.07] bg-[#18181B] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-100">
                        {item.title}
                      </span>
                      <Badge variant={badgeVariant}>
                        <CalendarClock className="h-3 w-3" />
                        {countdownLabel}
                      </Badge>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                      {item.dueDate} ·{" "}
                      <span className="capitalize">{item.kind}</span>
                      {totalSubs > 0 && ` · ${doneCount}/${totalSubs} subtareas`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteDeliverable(courseId, item.id)}
                    className="rounded-md p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-rose-400 cursor-pointer"
                    title="Eliminar entrega"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {totalSubs > 0 && (
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                      style={{ width: `${subPct}%` }}
                    />
                  </div>
                )}

                {/* Subtasks */}
                <div className="mt-3 space-y-1.5">
                  {item.subtasks.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          toggleSubtask(courseId, item.id, sub.id)
                        }
                        className="flex items-center gap-2 text-left cursor-pointer"
                      >
                        {sub.done ? (
                          <CheckSquare className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Square className="h-3.5 w-3.5 text-zinc-500" />
                        )}
                        <span
                          className={cn(
                            sub.done
                              ? "text-zinc-500 line-through"
                              : "text-zinc-200"
                          )}
                        >
                          {sub.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          deleteSubtask(courseId, item.id, sub.id)
                        }
                        className="text-zinc-600 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}

                  {/* Add Subtask Inline */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = subtaskDrafts[item.id] ?? "";
                      if (!text.trim()) return;
                      addSubtask(courseId, item.id, text);
                      setSubtaskDrafts((prev) => ({ ...prev, [item.id]: "" }));
                    }}
                    className="flex items-center gap-1.5 pt-1"
                  >
                    <input
                      type="text"
                      value={subtaskDrafts[item.id] ?? ""}
                      onChange={(e) =>
                        setSubtaskDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="+ Agregar subtarea..."
                      className="w-full rounded-md border border-white/[0.07] bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none"
                    />
                  </form>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Deliverable Form */}
      <form
        onSubmit={handleAddDeliverable}
        className="mt-4 grid grid-cols-12 gap-2 border-t border-white/[0.07] pt-3"
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ej: Entrega Obligatorio 1"
          className="col-span-12 rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none sm:col-span-5"
        />
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as DeliverableKind)}
          className="col-span-5 rounded-lg border border-white/10 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none sm:col-span-3"
        >
          <option value="entrega">Entrega</option>
          <option value="parcial">Parcial</option>
          <option value="obligatorio">Obligatorio</option>
        </select>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="col-span-5 rounded-lg border border-white/10 bg-zinc-950 px-2 py-1.5 font-mono text-[11px] text-zinc-200 focus:border-emerald-500/60 focus:outline-none sm:col-span-3"
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="col-span-2 h-8 px-2 sm:col-span-1"
          title="Agregar fecha límite"
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </form>
    </section>
  );
}
