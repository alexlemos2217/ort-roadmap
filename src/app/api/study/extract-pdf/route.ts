import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No se recibió ningún archivo PDF." },
        { status: 400 }
      );
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json(
        { error: "Solo se admiten archivos .pdf." },
        { status: 400 }
      );
    }

    const buffer = await file.arrayBuffer();
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { totalPages, text } = await extractText(pdf, { mergePages: false });

    const pages = Array.isArray(text) ? text : [String(text ?? "")];
    const formattedText = pages
      .map((pageContent, idx) => `[Página ${idx + 1}]\n${pageContent.trim()}`)
      .filter((chunk) => chunk.length > 12)
      .join("\n\n");

    if (!formattedText.trim()) {
      return NextResponse.json(
        {
          error:
            "El PDF no contiene texto seleccionable (puede ser un escaneo sin OCR).",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      fileName: file.name,
      pageCount: totalPages,
      charCount: formattedText.length,
      text: formattedText,
    });
  } catch (err) {
    console.error("extract-pdf error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "No se pudo procesar el archivo PDF.",
      },
      { status: 500 }
    );
  }
}
