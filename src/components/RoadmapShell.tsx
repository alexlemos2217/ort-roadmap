"use client";

import { useRoadmapStore } from "@/store/useRoadmapStore";
import { TopNav } from "@/components/layout/TopNav";
import { SimulationBanner } from "@/components/layout/SimulationBanner";
import { CommandPalette } from "@/components/command/CommandPalette";
import { CourseInspectorSheet } from "@/components/inspector/CourseInspectorSheet";
import { PrerequisiteGraphView } from "@/components/graph/PrerequisiteGraphView";
import { BestRouteView } from "@/components/route/BestRouteView";
import { BudgetSimulatorView } from "@/components/budget/BudgetSimulatorView";
import { ActiveStudyView } from "@/components/study/ActiveStudyView";

export function RoadmapShell() {
  const activeView = useRoadmapStore((s) => s.activeView);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#09090B] text-[#F4F4F5]">
      <TopNav />
      <SimulationBanner />

      <main className="flex-1">
        {activeView === "graph" && <PrerequisiteGraphView />}
        {activeView === "route" && <BestRouteView />}
        {activeView === "budget" && <BudgetSimulatorView />}
        {activeView === "study" && <ActiveStudyView />}
      </main>

      <CourseInspectorSheet />
      <CommandPalette />
    </div>
  );
}
