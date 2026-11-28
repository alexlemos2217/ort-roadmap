"use client";

import { useRef, useState } from "react";
import { MessageSquare, Send, Trash2, AlertTriangle } from "lucide-react";
import type { StoredPdfDocument } from "@/domain/types";
import { Badge, Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface Props {
  courseName: string;
  selectedPdfs: StoredPdfDocument[];
}

const STARTER_PROMPTS = [
  "Resumime los conceptos clave más evaluables en parciales",
  "Explicame paso a paso el tema más difícil de estos apuntes",
];

export function NotesChatPanel({ courseName, selectedPdfs }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `m-${Date.now()}`,
      role: "user",
      content: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/study/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseName,
          documents: selectedPdfs.map((d) => ({
            fileName: d.fileName,
            category: d.category,
            text: d.text,
          })),
          messages: nextHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al consultar con Gemini.");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}-a`,
          role: "assistant",
          content: data.reply,
        },
      ]);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo obtener respuesta."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="flex h-[680px] flex-col rounded-2xl border border-white/[0.08] bg-[#111215] lg:sticky lg:top-[76px]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <MessageSquare className="h-3.5 w-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-zinc-100">
              Chat con tus apuntes
            </h3>
            <div className="font-mono text-[10px] text-zinc-500">
              gemini-3.8-flash · {selectedPdfs.length} PDF
              {selectedPdfs.length === 1 ? "" : "s"}
            </div>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setMessages([])}
            className="rounded-md p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 cursor-pointer"
            title="Limpiar chat"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="space-y-3 pt-4">
            <p className="text-xs leading-relaxed text-zinc-400">
              Pegá un ejercicio o consultá cualquier duda sobre los PDFs
              seleccionados de <strong className="text-zinc-200">{courseName}</strong>.
              Las respuestas citan el documento y página fuente.
            </p>
            <div className="space-y-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={selectedPdfs.length === 0}
                  onClick={() => sendMessage(prompt)}
                  className="block w-full rounded-xl border border-white/[0.07] bg-zinc-900/70 px-3 py-2 text-left text-[11px] text-zinc-300 transition-colors hover:border-emerald-500/35 hover:bg-zinc-900 disabled:opacity-45 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap",
                m.role === "user"
                  ? "ml-6 bg-emerald-500/15 border border-emerald-500/25 text-zinc-100"
                  : "mr-4 bg-[#18181B] border border-white/[0.07] text-zinc-200"
              )}
            >
              {m.content}
            </div>
          ))
        )}

        {loading && (
          <div className="mr-8 space-y-2 rounded-xl border border-white/[0.06] bg-zinc-900/60 p-3">
            <div className="h-3 w-3/4 animate-pulse rounded bg-zinc-800" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-zinc-800" />
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="border-t border-white/[0.07] p-3"
      >
        {selectedPdfs.length === 0 && (
          <div className="mb-2">
            <Badge variant="amber">Subí y seleccioná un PDF para contexto</Badge>
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage(input);
              }
            }}
            placeholder="Pegá un ejercicio o preguntá sobre tus apuntes..."
            className="w-full resize-none rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
          />
          <Button
            type="submit"
            variant="primary"
            size="icon"
            disabled={loading || !input.trim()}
            title="Enviar"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </aside>
  );
}
