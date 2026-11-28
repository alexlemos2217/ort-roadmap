"use client";

import { useRef, useState } from "react";
import {
  FileText,
  Upload,
  Trash2,
  CheckSquare,
  Square,
  AlertTriangle,
} from "lucide-react";
import type { PdfCategory, StoredPdfDocument } from "@/domain/types";
import { deleteCoursePdf, saveCoursePdf } from "@/lib/pdfDb";
import { Badge, Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface Props {
  courseId: string;
  pdfs: StoredPdfDocument[];
  selectedPdfIds: string[];
  onToggleSelect: (id: string) => void;
  onRefresh: () => Promise<void>;
}

const CATEGORY_LABELS: Record<PdfCategory, string> = {
  teorico: "Teórico",
  practico: "Práctico",
  parcial: "Parcial viejo",
};

export function PdfLibraryPanel({
  courseId,
  pdfs,
  selectedPdfIds,
  onToggleSelect,
  onRefresh,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<PdfCategory>("teorico");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);

    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/study/extract-pdf", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Error al procesar ${file.name}`);
        }

        const doc: StoredPdfDocument = {
          id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          courseId,
          fileName: data.fileName,
          category,
          pageCount: data.pageCount,
          charCount: data.charCount,
          text: data.text,
          uploadedAt: new Date().toISOString(),
        };
        await saveCoursePdf(doc);
      }
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al subir el PDF."
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDelete = async (id: string) => {
    await deleteCoursePdf(id);
    await onRefresh();
  };

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#111215] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Biblioteca de Material (PDFs)
            </h2>
            <p className="text-[11px] text-zinc-500">
              Guardados localmente en IndexedDB · marcá los que querés usar con
              Gemini
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PdfCategory)}
            className="rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
          >
            <option value="teorico">Teórico</option>
            <option value="practico">Práctico</option>
            <option value="parcial">Parcial viejo</option>
          </select>

          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            onChange={(e) => handleFiles(e.target.files)}
            className="hidden"
          />
          <Button
            variant="primary"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Extrayendo..." : "Subir PDF"}
          </Button>
        </div>
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {uploading && (
        <div className="mt-3 h-11 w-full animate-pulse rounded-xl border border-white/[0.06] bg-zinc-900/70" />
      )}

      <div className="mt-4">
        {pdfs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-zinc-950/40 px-4 py-6 text-center text-xs text-zinc-500">
            Subí PDFs de teóricos, prácticos o parciales viejos para generar
            simulacros, flashcards y chatear con tus apuntes.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {pdfs.map((doc) => {
              const selected = selectedPdfIds.includes(doc.id);
              return (
                <div
                  key={doc.id}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors",
                    selected
                      ? "border-emerald-500/35 bg-emerald-500/[0.06]"
                      : "border-white/[0.07] bg-[#18181B]"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onToggleSelect(doc.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                  >
                    {selected ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-zinc-600" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-zinc-100">
                        {doc.fileName}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-zinc-500">
                        <Badge
                          variant={
                            doc.category === "parcial"
                              ? "amber"
                              : doc.category === "practico"
                              ? "cyan"
                              : "neutral"
                          }
                          className="px-1.5 py-0 text-[9px]"
                        >
                          {CATEGORY_LABELS[doc.category]}
                        </Badge>
                        <span>{doc.pageCount} págs</span>
                        <span>·</span>
                        <span>{Math.round(doc.charCount / 1000)}k chars</span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(doc.id)}
                    className="rounded-md p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-rose-400 cursor-pointer"
                    title="Eliminar PDF"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
