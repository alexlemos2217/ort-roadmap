"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  BackgroundVariant,
  MarkerType,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import { Flame, RotateCcw } from "lucide-react";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import {
  computeCriticalPath,
  computeDominoImpact,
  getCourseEligibility,
} from "@/domain/graphEngine";
import {
  computeGraphLayout,
  NODE_HEIGHT,
  NODE_WIDTH,
  type GraphLayoutResult,
} from "./elkLayout";
import {
  ColumnHeaderNodeComponent,
  CourseNodeComponent,
  MilestoneDividerNodeComponent,
  type SpotlightRole,
} from "./CourseNode";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const nodeTypes = {
  courseNode: CourseNodeComponent,
  columnHeader: ColumnHeaderNodeComponent,
  milestoneDivider: MilestoneDividerNodeComponent,
};

function getUpstreamAncestors(
  courseId: string,
  prereqMap: Map<string, string[]>
): Set<string> {
  const visited = new Set<string>();
  const queue = [...(prereqMap.get(courseId) ?? [])];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const parent of prereqMap.get(curr) ?? []) {
      if (!visited.has(parent)) queue.push(parent);
    }
  }
  return visited;
}

function GraphCanvasInner() {
  const courses = useRoadmapStore((s) => s.courses);
  const selectedCourseId = useRoadmapStore((s) => s.selectedCourseId);
  const hoveredCourseId = useRoadmapStore((s) => s.hoveredCourseId);
  const selectCourse = useRoadmapStore((s) => s.selectCourse);
  const setHoveredCourse = useRoadmapStore((s) => s.setHoveredCourse);
  const focusRequest = useRoadmapStore((s) => s.focusRequest);

  const { setCenter, fitView } = useReactFlow();
  const [layout, setLayout] = useState<GraphLayoutResult | null>(null);
  const [highlightCritical, setHighlightCritical] = useState(false);

  // Calcular layout ELKjs cuando cambia el conjunto de materias
  useEffect(() => {
    let cancelled = false;
    computeGraphLayout(courses).then((res) => {
      if (!cancelled) setLayout(res);
    });
    return () => {
      cancelled = true;
    };
  }, [courses]);

  // Centrar nodo cuando viene una solicitud desde Ctrl+K o el Inspector
  useEffect(() => {
    if (!focusRequest || !layout) return;
    const pos = layout.positions[focusRequest.courseId];
    if (!pos) return;
    setCenter(pos.x + NODE_WIDTH / 2, pos.y + NODE_HEIGHT / 2, {
      zoom: 1.0,
      duration: 500,
    });
  }, [focusRequest, layout, setCenter]);

  const analysis = useMemo(() => {
    const domino = computeDominoImpact(courses);
    const critical = computeCriticalPath(courses, {
      targetCourseId: "proyecto",
    });
    const criticalSet = new Set(critical.courseIds);
    const prereqMap = new Map(
      courses.map((c) => [c.id, c.prerequisites.map((p) => p.courseId)])
    );
    const eligibilityMap = new Map(
      courses.map((c) => [c.id, getCourseEligibility(courses, c.id).eligible])
    );

    return { domino, criticalSet, prereqMap, eligibilityMap };
  }, [courses]);

  const spotlightTarget = hoveredCourseId ?? selectedCourseId;

  const spotlightSets = useMemo(() => {
    if (!spotlightTarget) return null;
    const upstream = getUpstreamAncestors(spotlightTarget, analysis.prereqMap);
    const downstream = new Set(
      analysis.domino[spotlightTarget]?.transitiveUnlocks ?? []
    );
    return { target: spotlightTarget, upstream, downstream };
  }, [spotlightTarget, analysis]);

  const nodes: Node[] = useMemo(() => {
    if (!layout) return [];

    const headerNodes: Node[] = layout.columns.map((col) => ({
      id: `header-${col.semester}`,
      type: "columnHeader",
      position: { x: col.x, y: 12 },
      draggable: false,
      selectable: false,
      focusable: false,
      data: {
        label: col.label,
        isTaller: col.isTaller,
        semester: col.semester,
      },
    }));

    const dividerNode: Node = {
      id: "milestone-analista-divider",
      type: "milestoneDivider",
      position: { x: layout.milestoneDividerX - 110, y: -30 },
      draggable: false,
      selectable: false,
      focusable: false,
      data: { height: layout.totalHeight + 36 },
    };

    const courseNodes: Node[] = courses.map((course) => {
      const pos = layout.positions[course.id] ?? { x: 0, y: 0 };
      let spotlightRole: SpotlightRole = "none";

      if (spotlightSets) {
        if (course.id === spotlightSets.target) {
          spotlightRole = "active";
        } else if (spotlightSets.upstream.has(course.id)) {
          spotlightRole = "prerequisite";
        } else if (spotlightSets.downstream.has(course.id)) {
          spotlightRole = "unlocked";
        } else {
          spotlightRole = "dimmed";
        }
      }

      return {
        id: course.id,
        type: "courseNode",
        position: pos,
        draggable: false,
        data: {
          course,
          eligible: analysis.eligibilityMap.get(course.id) ?? false,
          isCritical: analysis.criticalSet.has(course.id),
          dominoImpact: analysis.domino[course.id]?.impactScore ?? 0,
          spotlightRole,
          isSelected: selectedCourseId === course.id,
          highlightCriticalMode: highlightCritical,
        },
      };
    });

    return [...headerNodes, dividerNode, ...courseNodes];
  }, [
    layout,
    courses,
    spotlightSets,
    analysis,
    selectedCourseId,
    highlightCritical,
  ]);

  const edges: Edge[] = useMemo(() => {
    const result: Edge[] = [];
    for (const course of courses) {
      for (const prereq of course.prerequisites) {
        const edgeId = `${prereq.courseId}->${course.id}`;
        let stroke = "rgba(161, 161, 170, 0.25)";
        let strokeWidth = 1.5;
        let opacity = 1;
        let className = "";
        let zIndex = 0;

        if (spotlightSets) {
          const isUpstreamEdge =
            (course.id === spotlightSets.target ||
              spotlightSets.upstream.has(course.id)) &&
            spotlightSets.upstream.has(prereq.courseId);

          const isDownstreamEdge =
            (prereq.courseId === spotlightSets.target ||
              spotlightSets.downstream.has(prereq.courseId)) &&
            spotlightSets.downstream.has(course.id);

          if (isUpstreamEdge) {
            stroke = "#F59E0B"; // Ámbar para previas hacia atrás
            strokeWidth = 2.4;
            className = "edge-spotlight-animated";
            zIndex = 20;
          } else if (isDownstreamEdge) {
            stroke = "#06B6D4"; // Cian/Esmeralda para árbol desbloqueado hacia adelante
            strokeWidth = 2.4;
            className = "edge-spotlight-animated";
            zIndex = 20;
          } else {
            opacity = 0.14;
          }
        } else if (
          highlightCritical &&
          analysis.criticalSet.has(prereq.courseId) &&
          analysis.criticalSet.has(course.id)
        ) {
          stroke = "#F43F5E";
          strokeWidth = 2.4;
          className = "edge-spotlight-animated";
          zIndex = 15;
        } else if (highlightCritical) {
          opacity = 0.12;
        }

        result.push({
          id: edgeId,
          source: prereq.courseId,
          target: course.id,
          type: "smoothstep",
          label: prereq.type === "T" ? "T" : undefined,
          labelStyle: {
            fill: "#F59E0B",
            fontSize: 10,
            fontWeight: 700,
            fontFamily: "var(--font-geist-mono)",
          },
          labelBgStyle: {
            fill: "#18181B",
            fillOpacity: 0.9,
          },
          className,
          zIndex,
          style: {
            stroke,
            strokeWidth,
            opacity,
            transition: "opacity 180ms ease, stroke 180ms ease",
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: stroke,
            width: 14,
            height: 14,
          },
        });
      }
    }
    return result;
  }, [courses, spotlightSets, highlightCritical, analysis.criticalSet]);

  return (
    <div className="relative h-[calc(100dvh-57px)] w-full bg-[#09090B]">
      {/* Floating Toolbar / Legend */}
      <div className="pointer-events-none absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#111215]/90 px-3.5 py-2 text-[11px] text-zinc-400 shadow-xl backdrop-blur-md">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Aprobada
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            En curso / Previa
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            Desbloquea
          </span>
        </div>

        <Button
          variant={highlightCritical ? "danger" : "outline"}
          size="sm"
          onClick={() => setHighlightCritical((v) => !v)}
          className={cn(
            "pointer-events-auto bg-[#111215]/90 backdrop-blur-md",
            highlightCritical && "border-rose-500/50"
          )}
        >
          <Flame className="h-3.5 w-3.5" />
          Camino Crítico
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => fitView({ padding: 0.15, duration: 400 })}
          className="pointer-events-auto bg-[#111215]/90 backdrop-blur-md"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Ajustar vista
        </Button>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.14 }}
        minZoom={0.28}
        maxZoom={1.6}
        onNodeMouseEnter={(_, node) => {
          if (node.type === "courseNode") setHoveredCourse(node.id);
        }}
        onNodeMouseLeave={() => setHoveredCourse(null)}
        onNodeClick={(_, node) => {
          if (node.type === "courseNode") selectCourse(node.id);
        }}
        onPaneClick={() => selectCourse(null)}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={22}
          size={1}
          color="rgba(255,255,255,0.08)"
        />
        <Controls position="bottom-left" />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          nodeColor={(n) => {
            if (n.type !== "courseNode") return "transparent";
            const status = (n.data as { course?: { status?: string } })?.course
              ?.status;
            if (
              status === "aprobada_exoneracion" ||
              status === "aprobada_examen"
            )
              return "#10B981";
            if (status === "en_curso") return "#F59E0B";
            return "#3F3F46";
          }}
          maskColor="rgba(9, 9, 11, 0.72)"
        />
      </ReactFlow>
    </div>
  );
}

export function PrerequisiteGraphView() {
  return (
    <ReactFlowProvider>
      <GraphCanvasInner />
    </ReactFlowProvider>
  );
}
