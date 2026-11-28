"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Sparkles, Layers } from "lucide-react";
import type { CourseStudyWorkspace, StoredPdfDocument } from "@/domain/types";
import { getCoursePdfs } from "@/lib/pdfDb";
import { PdfLibraryPanel } from "./PdfLibraryPanel";
import { QuizSimulatorPanel } from "./QuizSimulatorPanel";
import { FlashcardsDeckPanel } from "./FlashcardsDeckPanel";
import { NotesChatPanel } from "./NotesChatPanel";
import { cn } from "@/lib/utils";

interface Props {
  courseId: string;
  courseName: string;
  workspace: CourseStudyWorkspace;
}

export function AiStudyHub({ courseId, courseName, workspace }: Props) {
  const [pdfs, setPdfs] = useState<StoredPdfDocument[]>([]);
  const [selectedPdfIds, setSelectedPdfIds] = useState<string[]>([]);
  const [subTab, setSubTab] = useState<"quiz" | "flashcards">("quiz");

  const loadPdfs = useCallback(async () => {
    try {
      const docs = await getCoursePdfs(courseId);
      setPdfs(docs);
      setSelectedPdfIds((prev) => {
        const validIds = new Set(docs.map((d) => d.id));
        const kept = prev.filter((id) => validIds.has(id));
        // Si no había selección previa o se subió un PDF nuevo, seleccionar todos por defecto
        if (kept.length === 0 && docs.length > 0) {
          return docs.map((d) => d.id);
        }
        // Incluir recién subidos automáticamente
        const newlyAdded = docs
          .map((d) => d.id)
          .filter((id) => !prev.includes(id));
        return [...kept, ...newlyAdded];
      });
    } catch {
      setPdfs([]);
    }
  }, [courseId]);

  useEffect(() => {
    setSelectedPdfIds([]);
    loadPdfs();
  }, [loadPdfs]);

  const togglePdf = (id: string) => {
    setSelectedPdfIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedPdfs = useMemo(
    () => pdfs.filter((d) => selectedPdfIds.includes(d.id)),
    [pdfs, selectedPdfIds]
  );

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Main Area: Library + Quiz / Flashcards */}
      <div className="flex flex-col gap-5 lg:col-span-8">
        <PdfLibraryPanel
          courseId={courseId}
          pdfs={pdfs}
          selectedPdfIds={selectedPdfIds}
          onToggleSelect={togglePdf}
          onRefresh={loadPdfs}
        />

        {/* Sub-tab Switcher */}
        <div className="flex items-center gap-1 self-start rounded-xl border border-white/[0.08] bg-[#111215] p-1">
          <button
            type="button"
            onClick={() => setSubTab("quiz")}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              subTab === "quiz"
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Simulacros & Banco de Errores
          </button>
          <button
            type="button"
            onClick={() => setSubTab("flashcards")}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              subTab === "flashcards"
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            <Layers className="h-3.5 w-3.5" />
            Flashcards SM-2
          </button>
        </div>

        {subTab === "quiz" ? (
          <QuizSimulatorPanel
            courseId={courseId}
            courseName={courseName}
            workspace={workspace}
            selectedPdfs={selectedPdfs}
          />
        ) : (
          <FlashcardsDeckPanel
            courseId={courseId}
            courseName={courseName}
            workspace={workspace}
            selectedPdfs={selectedPdfs}
          />
        )}
      </div>

      {/* Right Side Panel: Chat con tus apuntes */}
      <div className="lg:col-span-4">
        <NotesChatPanel courseName={courseName} selectedPdfs={selectedPdfs} />
      </div>
    </div>
  );
}
