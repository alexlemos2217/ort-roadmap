import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  buildDocumentsContext,
  GEMINI_MODEL,
  getGeminiClient,
  type StudyDocPayload,
} from "@/lib/gemini";

export const runtime = "nodejs";

interface MistakeInput {
  question: string;
  concept: string;
  userAnswer: string;
  correctAnswer: string;
}

interface QuizRequestBody {
  courseName: string;
  documents: StudyDocPayload[];
  count: number;
  questionType: "mc" | "tf" | "mixed";
  mistakesMode?: boolean;
  mistakes?: MistakeInput[];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as QuizRequestBody;
    const {
      courseName,
      documents = [],
      count = 5,
      questionType = "mixed",
      mistakesMode = false,
      mistakes = [],
    } = body;

    if (!documents.length && !mistakesMode) {
      return NextResponse.json(
        { error: "Seleccioná al menos un PDF para generar el simulacro." },
        { status: 400 }
      );
    }

    if (mistakesMode && mistakes.length === 0) {
      return NextResponse.json(
        { error: "No tenés errores pendientes para practicar." },
        { status: 400 }
      );
    }

    const safeCount = Math.min(15, Math.max(3, Number(count) || 5));
    const context = buildDocumentsContext(documents);

    const typeInstruction =
      questionType === "mc"
        ? "Todas las preguntas deben ser de tipo 'mc' (Multiple Choice con exactamente 4 opciones, solo 1 correcta)."
        : questionType === "tf"
        ? "Todas las preguntas deben ser de tipo 'tf' (Verdadero/Falso con exactamente 2 opciones: ['Verdadero', 'Falso'])."
        : "Combiná preguntas de tipo 'mc' (4 opciones) y 'tf' (['Verdadero', 'Falso']) de forma balanceada.";

    const mistakesInstruction = mistakesMode
      ? `\nMODO REFUERZO DE ERRORES: Generá VARIACIONES NUEVAS (no repitas el enunciado literal) que evalúen específicamente los siguientes conceptos donde el estudiante falló anteriormente:\n${mistakes
          .map(
            (m, i) =>
              `${i + 1}. Concepto: ${m.concept} | Pregunta previa: ${m.question} | Respondió: ${m.userAnswer} | Correcta: ${m.correctAnswer}`
          )
          .join("\n")}\n`
      : "";

    const prompt = `Sos profesor universitario de la materia "${courseName}" (Universidad ORT Uruguay).
Generá exactamente ${safeCount} preguntas de simulacro de parcial en español rioplatense/neutro, basadas ESTRICTAMENTE en el material adjunto.
${typeInstruction}
${mistakesInstruction}
Reglas estrictas:
- Cada pregunta debe tener una explicación paso a paso clara y rigurosa, fundamentada en el documento fuente.
- Citá el nombre exacto del documento en "sourceDoc" y la página o sección en "sourceSection" (ej: "Página 4").
- Para tipo "mc": exactamente 4 opciones en "options" y "correctIndex" entre 0 y 3.
- Para tipo "tf": exactamente ["Verdadero", "Falso"] en "options" y "correctIndex" 0 o 1.
- En "concept" indicá una etiqueta corta del concepto evaluado (3 a 6 palabras).

MATERIAL DE ESTUDIO:
${context || "(Basate en los conceptos fallados provistos arriba con rigor académico universitario)"}`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING, enum: ["mc", "tf"] },
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctIndex: { type: Type.INTEGER },
                  concept: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  sourceDoc: { type: Type.STRING },
                  sourceSection: { type: Type.STRING },
                },
                required: [
                  "type",
                  "question",
                  "options",
                  "correctIndex",
                  "concept",
                  "explanation",
                  "sourceDoc",
                  "sourceSection",
                ],
              },
            },
          },
          required: ["questions"],
        },
      },
    });

    const parsed = JSON.parse(response.text ?? '{"questions":[]}');
    const questions = (parsed.questions ?? []).map(
      (q: Record<string, unknown>, idx: number) => ({
        ...q,
        id: `q-${Date.now()}-${idx}`,
      })
    );

    return NextResponse.json({ questions });
  } catch (err) {
    console.error("quiz api error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error generando el simulacro con Gemini.",
      },
      { status: 500 }
    );
  }
}
