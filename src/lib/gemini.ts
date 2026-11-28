import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-3.8-flash";

export interface StudyDocPayload {
  fileName: string;
  category: string;
  text: string;
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Falta la variable de entorno GEMINI_API_KEY en .env.local."
    );
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * Construye el bloque de contexto con los PDFs seleccionados,
 * respetando un tope seguro de caracteres para respuestas rápidas.
 */
export function buildDocumentsContext(
  documents: readonly StudyDocPayload[],
  maxTotalChars = 160_000
): string {
  if (documents.length === 0) return "";
  const perDocBudget = Math.floor(maxTotalChars / documents.length);

  return documents
    .map((doc) => {
      const trimmed =
        doc.text.length > perDocBudget
          ? doc.text.slice(0, perDocBudget) + "\n[...contenido truncado por longitud...]"
          : doc.text;
      return `=== DOCUMENTO: ${doc.fileName} (Tipo: ${doc.category}) ===\n${trimmed}`;
    })
    .join("\n\n");
}
