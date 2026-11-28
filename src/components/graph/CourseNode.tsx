"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import {
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Sparkles,
  Link as LinkIcon,
  Award,
} from "lucide-react";
import type { Course } from "@/domain/types";
import { cn } from "@/lib/utils";

export type SpotlightRole =
  | "none"
  | "active"
  | "prerequisite"
  | "unlocked"
  | "dimmed";

export interface CourseNodeData extends Record<string, unknown> {
  course: Course;
  eligible: boolean;
  isCritical: boolean;
  dominoImpact: number;
  spotlightRole: SpotlightRole;
  isSelected: boolean;
  highlightCriticalMode: boolean;
}

export type CourseFlowNode = Node<CourseNodeData, "courseNode">;

export interface ColumnHeaderData extends Record<string, unknown> {
  label: string;
  isTaller: boolean;
  semester: number;
}

export type ColumnHeaderNode = Node<ColumnHeaderData, "columnHeader">;

export interface MilestoneDividerData extends Record<string, unknown> {
  height: number;
}

export type MilestoneDividerNode = Node<MilestoneDividerData, "milestoneDivider">;

export const CourseNodeComponent = memo(function CourseNodeComponent({
  data,
}: NodeProps<CourseFlowNode>) {
  const {
    course,
    eligible,
    isCritical,
    dominoImpact,
    spotlightRole,
    isSelected,
    highlightCriticalMode,
  } = data;

  const isApproved =
    course.status === "aprobada_exoneracion" ||
    course.status === "aprobada_examen";
  const isInProgress = course.status === "en_curso";

  const borderStyle =
    spotlightRole === "active"
      ? "border-zinc-100 ring-2 ring-zinc-100/25 shadow-lg shadow-black/60"
      : spotlightRole === "prerequisite"
      ? "border-amber-400/80 ring-2 ring-amber-500/20 bg-amber-950/20"
      : spotlightRole === "unlocked"
      ? "border-cyan-400/80 ring-2 ring-cyan-500/20 bg-cyan-950/20"
      : highlightCriticalMode && isCritical
      ? "border-rose-500/80 ring-1 ring-rose-500/30"
      : isSelected
      ? "border-emerald-400/80 ring-2 ring-emerald-500/20"
      : isApproved
      ? "border-emerald-500/35 bg-emerald-950/[0.18]"
      : isInProgress
      ? "border-amber-500/40 bg-amber-950/[0.15]"
      : eligible
      ? "border-white/15 bg-[#18181B]"
      : "border-white/[0.07] bg-[#131417]";

  const isDimmed =
    spotlightRole === "dimmed" ||
    (highlightCriticalMode && !isCritical && spotlightRole === "none");

  return (
    <div
      className={cn(
        "group relative flex h-[104px] w-[228px] flex-col justify-between rounded-xl border p-3 transition-all duration-200 select-none cursor-pointer",
        borderStyle,
        isDimmed ? "opacity-20" : "opacity-100",
        spotlightRole === "active" && "scale-[1.02]"
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-zinc-700 !bg-zinc-900"
      />

      {/* Top row: Code + Status + Grade */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[11px] font-semibold tracking-tight text-zinc-400">
            {course.code}
          </span>
          {course.costType === "gratuita" && (
            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9px] font-medium text-cyan-300">
              GRATIS
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {isApproved && course.grade !== undefined && (
            <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-emerald-300">
              {course.grade}
            </span>
          )}
          {isApproved && (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          )}
          {isInProgress && <Clock className="h-3.5 w-3.5 text-amber-400" />}
          {course.status === "pendiente" && eligible && (
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
          )}
          {course.status === "pendiente" && !eligible && (
            <Lock className="h-3.5 w-3.5 text-zinc-600" />
          )}
        </div>
      </div>

      {/* Middle: Name */}
      <div className="line-clamp-2 text-[12px] font-medium leading-snug text-zinc-100">
        {course.name}
      </div>

      {/* Bottom: Critical badge, Domino impact, Notes */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          {isCritical && (
            <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300 border border-rose-500/25">
              <Flame className="h-2.5 w-2.5" />
              Crítica
            </span>
          )}
          {course.standingRequired !== undefined && (
            <span className="font-mono text-[10px] text-zinc-500">
              {course.standingRequired}m
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {course.notesUrl && (
            <LinkIcon className="h-3 w-3 text-emerald-400/80" />
          )}
          {dominoImpact > 0 && (
            <span
              className="font-mono text-[10px] tabular-nums text-zinc-400"
              title={`Desbloquea ${dominoImpact} materias futuras`}
            >
              +{dominoImpact}
            </span>
          )}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-zinc-700 !bg-zinc-900"
      />
    </div>
  );
});

export const ColumnHeaderNodeComponent = memo(function ColumnHeaderNodeComponent({
  data,
}: NodeProps<ColumnHeaderNode>) {
  return (
    <div
      className={cn(
        "flex h-9 w-[228px] items-center justify-between rounded-lg border px-3 text-xs font-semibold tracking-tight select-none pointer-events-none",
        data.isTaller
          ? "border-cyan-500/20 bg-cyan-500/[0.06] text-cyan-300"
          : "border-white/[0.07] bg-zinc-900/80 text-zinc-300"
      )}
    >
      <span>{data.label}</span>
      <span className="font-mono text-[10px] font-normal text-zinc-500">
        {data.isTaller ? "Taller" : `S${data.semester}`}
      </span>
    </div>
  );
});

export const MilestoneDividerNodeComponent = memo(
  function MilestoneDividerNodeComponent({
    data,
  }: NodeProps<MilestoneDividerNode>) {
    return (
      <div
        style={{ height: data.height }}
        className="relative flex flex-col items-center pointer-events-none select-none"
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-200 shadow-lg backdrop-blur-md">
          <Award className="h-3.5 w-3.5 text-amber-400" />
          Título Intermedio: Analista de Sistemas
        </div>
        <div className="mt-2 h-full w-px border-l-2 border-dashed border-amber-500/40" />
      </div>
    );
  }
);
