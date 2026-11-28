import ELK from "elkjs/lib/elk.bundled.js";
import type { Course } from "@/domain/types";

export const NODE_WIDTH = 228;
export const NODE_HEIGHT = 104;
const COLUMN_GAP = 72;
const TALLER_COLUMN_GAP = 48;
const ROW_GAP = 32;
const HEADER_HEIGHT = 56;
const MILESTONE_GAP = 76;

export interface SemesterColumnLayout {
  semester: number;
  isTaller: boolean;
  label: string;
  x: number;
  width: number;
}

export interface GraphLayoutResult {
  positions: Record<string, { x: number; y: number }>;
  columns: SemesterColumnLayout[];
  milestoneDividerX: number;
  totalHeight: number;
}

/**
 * Combina ELKjs (para minimizar cruces de aristas entre capas) con
 * alineación estricta por columnas de semestre (1..8 + carriles de talleres .5)
 * y espacio dedicado para el divisor vertical del Título Intermedio.
 */
export async function computeGraphLayout(
  courses: readonly Course[]
): Promise<GraphLayoutResult> {
  const elk = new ELK();

  // 1. Ejecutar ELKjs en modo layered LR para obtener el ordenamiento Y óptimo sin cruces
  const elkGraph = {
    id: "ort-roadmap",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "RIGHT",
      "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
      "elk.spacing.nodeNode": "28",
      "elk.layered.spacing.nodeNodeBetweenLayers": "60",
    },
    children: courses.map((c) => ({
      id: c.id,
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
    })),
    edges: courses.flatMap((c) =>
      c.prerequisites.map((p) => ({
        id: `${p.courseId}->${c.id}`,
        sources: [p.courseId],
        targets: [c.id],
      }))
    ),
  };

  const elkYById = new Map<string, number>();
  try {
    const laidOut = await elk.layout(elkGraph);
    for (const child of laidOut.children ?? []) {
      elkYById.set(child.id, child.y ?? 0);
    }
  } catch {
    // Fallback determinístico si ELK falla en algún entorno
    courses.forEach((c, idx) => elkYById.set(c.id, idx * (NODE_HEIGHT + ROW_GAP)));
  }

  // 2. Agrupar por semestre único ordenado (1, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6, 7, 7.5, 8)
  const uniqueSemesters = Array.from(new Set(courses.map((c) => c.semester))).sort(
    (a, b) => a - b
  );

  const columns: SemesterColumnLayout[] = [];
  let cursorX = 40;
  let milestoneDividerX = 0;

  for (const sem of uniqueSemesters) {
    const isTaller = !Number.isInteger(sem);

    // Insertar divisor vertical justo antes del Semestre 6 (luego del Título Intermedio Analista)
    if (sem === 6) {
      milestoneDividerX = cursorX + MILESTONE_GAP / 2 - COLUMN_GAP / 2;
      cursorX += MILESTONE_GAP;
    }

    const label = isTaller ? `Receso ${sem}` : `Semestre ${sem}`;
    columns.push({
      semester: sem,
      isTaller,
      label,
      x: cursorX,
      width: NODE_WIDTH,
    });

    cursorX += NODE_WIDTH + (isTaller ? TALLER_COLUMN_GAP : COLUMN_GAP);
  }

  // 3. Posicionar nodos dentro de cada columna ordenados por el Y calculado por ELKjs
  const positions: Record<string, { x: number; y: number }> = {};
  let maxRows = 1;

  for (const col of columns) {
    const colCourses = courses
      .filter((c) => c.semester === col.semester)
      .sort((a, b) => {
        const ya = elkYById.get(a.id) ?? 0;
        const yb = elkYById.get(b.id) ?? 0;
        if (ya !== yb) return ya - yb;
        return a.code.localeCompare(b.code);
      });

    maxRows = Math.max(maxRows, colCourses.length);

    // Los talleres de receso van en la parte superior/central de su carril
    const startY = col.isTaller ? HEADER_HEIGHT + 28 : HEADER_HEIGHT + 28;
    colCourses.forEach((course, rowIdx) => {
      positions[course.id] = {
        x: col.x,
        y: startY + rowIdx * (NODE_HEIGHT + ROW_GAP),
      };
    });
  }

  const totalHeight =
    HEADER_HEIGHT + 40 + maxRows * (NODE_HEIGHT + ROW_GAP) + 40;

  return {
    positions,
    columns,
    milestoneDividerX,
    totalHeight,
  };
}
