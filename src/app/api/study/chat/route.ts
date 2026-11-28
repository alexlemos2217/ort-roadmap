import { NextResponse } from "next/server";
import {
  buildDocumentsContext,
  GEMINI_MODEL,
  getGeminiClient,
  type StudyDocPayload,
} from "@/lib/gemini";

export const runtime = "nodejs";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatRequestBody {
  courseName: string;
  documents: StudyDocPayload[];
  messages: ChatMessage[];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ChatRequestBody;
    const { courseName, documents = [], messages = [] } = body;

    if (messages.length === 0) {
      return NextResponse.json(
        { error: "Escribí una pregunta o pegá un ejercicio." },
        { status: 400 }
      );
    }

    const context = buildDocumentsContext(documents);
    const systemInstruction = `Sos un tutor universitario directo y riguroso para la materia "${courseName}" (Licenciatura en Sistemas — ORT Uruguay).
Reglas de respuesta:
1. Respondé de forma clara, concisa y estructurada paso a paso si es un ejercicio.
2. Basate en los apuntes/PDFs cargados por el estudiante y SIEMPRE citá la fuente entre corchetes, por ejemplo: [Teorico1.pdf — Página 5].
3. Si el material cargado no contiene suficiente información para responder algún punto, indicalo explícitamente antes de complementar con conocimiento general.
4. No uses relleno innecesario ni emojis.

APUNTES CARGADOS DE LA MATERIA:
${context || "(El estudiante aún no cargó PDFs para esta materia; respondé indicando que no hay apuntes cargados todavía.)"}`;

    const contents = messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: {
        systemInstruction,
      },
    });

    return NextResponse.json({
      reply: response.text ?? "No pude generar una respuesta.",
    });
  } catch (err) {
    console.error("chat api error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error consultando a Gemini.",
      },
      { status: 500 }
    );
  }
}
