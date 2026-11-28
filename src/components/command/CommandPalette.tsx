"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, ArrowRight, CornerDownLeft, X } from "lucide-react";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import { Badge } from "@/components/ui/primitives";
import { STATUS_SHORT_LABELS, cn } from "@/lib/utils";

function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function CommandPalette() {
  const open = useRoadmapStore((s) => s.commandOpen);
  const setOpen = useRoadmapStore((s) => s.setCommandOpen);
  const courses = useRoadmapStore((s) => s.courses);
  const focusCourseOnGraph = useRoadmapStore((s) => s.focusCourseOnGraph);

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return courses;
    return courses.filter(
      (c) =>
        normalize(c.name).includes(q) ||
        normalize(c.code).includes(q) ||
        `sem ${c.semester}`.includes(q) ||
        normalize(STATUS_SHORT_LABELS[c.status]).includes(q)
    );
  }, [courses, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelect = (courseId: string) => {
    setOpen(false);
    focusCourseOnGraph(courseId);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, filtered.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      handleSelect(filtered[activeIndex].id);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#111215] shadow-2xl"
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
              <Search className="h-4 w-4 text-zinc-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Buscar materia por nombre, código o semestre (ej: DA1, Infraestructura, Sem 5)..."
                className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Results */}
            <div className="max-h-[360px] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No se encontraron materias para &ldquo;{query}&rdquo;.
                </div>
              ) : (
                filtered.map((course, idx) => {
                  const isActive = idx === activeIndex;
                  const statusVariant =
                    course.status === "aprobada_exoneracion" ||
                    course.status === "aprobada_examen"
                      ? "emerald"
                      : course.status === "en_curso"
                      ? "amber"
                      : "neutral";

                  return (
                    <button
                      key={course.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(course.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer",
                        isActive ? "bg-zinc-800/90" : "hover:bg-zinc-900"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-zinc-400">
                            {course.code}
                          </span>
                          <span className="truncate text-sm font-medium text-zinc-100">
                            {course.name}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-zinc-500">
                          <span>Sem {course.semester}</span>
                          <span>·</span>
                          <span className="capitalize">{course.milestone}</span>
                          {course.grade !== undefined && (
                            <>
                              <span>·</span>
                              <span className="text-emerald-400">
                                Nota {course.grade}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={statusVariant}>
                          {STATUS_SHORT_LABELS[course.status]}
                        </Badge>
                        {isActive && (
                          <ArrowRight className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer hints */}
            <div className="flex items-center justify-between border-t border-white/[0.06] bg-zinc-950/60 px-4 py-2 text-[11px] text-zinc-500">
              <span>Centra el nodo en el grafo y abre su inspector</span>
              <span className="flex items-center gap-1 font-mono">
                <CornerDownLeft className="h-3 w-3" /> Enter
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
