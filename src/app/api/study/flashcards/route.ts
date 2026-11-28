import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  buildDocumentsContext,
  GEMINI_MODEL,
  getGeminiClient,
  type StudyDocPayload,
} from "@/lib/gemini";

export const runtime = "nodejs";

interface FlashcardsRequestBody {
  courseName: string;
  documents: StudyDocPayload[];
  count?: number;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as FlashcardsRequestBody;
    const { courseName, documents = [], count = 15 } = body;

    if (!documents.length) {
      return NextResponse.json(
        { error: "Seleccioná al menos un PDF para generar flashcards." },
        { status: 400 }
      );
    }

    const safeCount = Math.min(20, Math.max(5, Number(count) || 15));
    const context = buildDocumentsContext(documents);

    const prompt = `Sos profesor universitario de "${courseName}" (ORT Uruguay).
Generá exactamente ${safeCount} flashcards clave de alta calidad para estudio con repetición espaciada (estilo Anki), basadas ESTRICTAMENTE en el material adjunto.

Reglas:
- "front": pregunta concreta, definición a recordar, fórmula o caso conceptual corto (máx 2 líneas).
- "back": respuesta precisa, directa y completa (con fórmula o criterio clave si aplica).
- "sourceDoc": nombre exacto del PDF fuente.
- "sourceSection": página o sección del PDF (ej: "Página 7").
- Cubrí los conceptos más evaluables en parciales y evitá redundancias.

MATERIAL DE ESTUDIO:
${context}`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            flashcards: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  front: { type: Type.STRING },
                  back: { type: Type.STRING },
                  sourceDoc: { type: Type.STRING },
                  sourceSection: { type: Type.STRING },
                },
                required: ["front", "back", "sourceDoc", "sourceSection"],
              },
            },
          },
          required: ["flashcards"],
        },
      },
    });

    const parsed = JSON.parse(response.text ?? '{"flashcards":[]}');
    return NextResponse.json({ flashcards: parsed.flashcards ?? [] });
  } catch (err) {
    console.error("flashcards api error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error generando flashcards con Gemini.",
      },
      { status: 500 }
    );
  }
}
