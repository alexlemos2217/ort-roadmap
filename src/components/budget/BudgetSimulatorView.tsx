"use client";

import { useMemo } from "react";
import {
  Award,
  Clock,
  DollarSign,
  TrendingUp,
  Wallet,
  CalendarCheck,
  PiggyBank,
} from "lucide-react";
import curriculumJson from "@data/curriculum.json";
import type { CurriculumData, StudyPace } from "@/domain/types";
import { generateBestRoute } from "@/domain/graphEngine";
import { calculateBudgetProjection } from "@/domain/budgetEngine";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import { RangeSlider, ToggleSwitch, Badge } from "@/components/ui/primitives";
import { formatUYU } from "@/lib/utils";

const defaults = (curriculumJson as CurriculumData).budgetDefaults;

export function BudgetSimulatorView() {
  const courses = useRoadmapStore((s) => s.courses);
  const budgetConfig = useRoadmapStore((s) => s.budgetConfig);
  const setBudgetConfig = useRoadmapStore((s) => s.setBudgetConfig);

  const routePlan = useMemo(
    () =>
      generateBestRoute(courses, {
        pace: budgetConfig.pace,
        startYear: budgetConfig.startYear,
        startHalf: 1,
        assumeInProgressCompleted: true,
        maxTalleresPerRecess: budgetConfig.includeSummerTalleres ? 1 : 0,
      }),
    [
      courses,
      budgetConfig.pace,
      budgetConfig.startYear,
      budgetConfig.includeSummerTalleres,
    ]
  );

  const projection = useMemo(
    () =>
      calculateBudgetProjection({
        pace: budgetConfig.pace,
        cuota1Materia: budgetConfig.cuota1Materia,
        cuota2Materias: budgetConfig.cuota2Materias,
        mesesFacturados: budgetConfig.mesesFacturados,
        scholarshipPercent: budgetConfig.scholarshipPercent,
        annualAdjustmentPercent: budgetConfig.annualAdjustmentPercent,
        totalPaidSemesters: routePlan.totalPaidSemesters,
        startYear: budgetConfig.startYear,
        horasSemanalesPorRitmo: defaults.horasSemanalesPorRitmo,
      }),
    [budgetConfig, routePlan.totalPaidSemesters]
  );

  const maxYearlyCost = useMemo(
    () =>
      Math.max(
        1,
        ...projection.yearlyBreakdown.map((y) => y.yearlyCost)
      ),
    [projection.yearlyBreakdown]
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Controls */}
        <section className="space-y-6 rounded-2xl border border-white/[0.08] bg-[#111215] p-5 lg:col-span-4">
          <div className="space-y-1 border-b border-white/[0.07] pb-4">
            <h1 className="text-base font-semibold tracking-tight text-zinc-50">
              Parámetros de Simulación
            </h1>
            <p className="text-xs text-zinc-400">
              Ajustá ritmo, beca y reajuste anual para proyectar el costo real y
              las fechas de egreso.
            </p>
          </div>

          <div className="space-y-5">
            <RangeSlider
              label="Ritmo académico"
              value={budgetConfig.pace}
              min={1}
              max={4}
              step={1}
              displayValue={`${budgetConfig.pace} ${
                budgetConfig.pace === 1 ? "materia" : "materias"
              } / sem`}
              helperText={`Completa las materias pagas pendientes en ${routePlan.totalPaidSemesters} semestres.`}
              onChange={(val) => setBudgetConfig({ pace: val as StudyPace })}
            />

            <RangeSlider
              label="Beca ORT"
              value={budgetConfig.scholarshipPercent}
              min={0}
              max={100}
              step={5}
              displayValue={`${budgetConfig.scholarshipPercent}%`}
              helperText={
                projection.totalScholarshipSavings > 0
                  ? `Ahorro acumulado estimado: ${formatUYU(
                      projection.totalScholarshipSavings
                    )}`
                  : "Sin beca aplicada actualmente."
              }
              onChange={(val) => setBudgetConfig({ scholarshipPercent: val })}
            />

            <RangeSlider
              label="Reajuste anual estimado"
              value={budgetConfig.annualAdjustmentPercent}
              min={0}
              max={25}
              step={0.5}
              displayValue={`${budgetConfig.annualAdjustmentPercent}% / año`}
              helperText="Incremento compuesto aplicado cada año sobre la cuota mensual."
              onChange={(val) =>
                setBudgetConfig({ annualAdjustmentPercent: val })
              }
            />

            <ToggleSwitch
              checked={budgetConfig.includeSummerTalleres}
              onChange={(checked) =>
                setBudgetConfig({ includeSummerTalleres: checked })
              }
              label="Talleres gratuitos en recesos de verano"
              description="Ubica los talleres ($0) en Verano 2027, 2028 y 2029 (uno por vez)."
            />
          </div>

          {/* Editable Base Assumptions */}
          <div className="space-y-3 border-t border-white/[0.07] pt-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Supuestos base (Plan optimizado)
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">
                  Cuota 1 mat. (UYU)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={budgetConfig.cuota1Materia}
                  onChange={(e) =>
                    setBudgetConfig({
                      cuota1Materia: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs tabular-nums text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">
                  Cuota 2 mat. (UYU)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={budgetConfig.cuota2Materias}
                  onChange={(e) =>
                    setBudgetConfig({
                      cuota2Materias: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs tabular-nums text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">
                  Meses facturados/año
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={budgetConfig.mesesFacturados}
                  onChange={(e) =>
                    setBudgetConfig({
                      mesesFacturados: Math.min(
                        12,
                        Math.max(1, Number(e.target.value) || 12)
                      ),
                    })
                  }
                  className="w-full rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs tabular-nums text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Año inicio</label>
                <input
                  type="number"
                  min={2026}
                  max={2035}
                  value={budgetConfig.startYear}
                  onChange={(e) =>
                    setBudgetConfig({
                      startYear: Number(e.target.value) || 2027,
                    })
                  }
                  className="w-full rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs tabular-nums text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Real-Time KPIs + Yearly Breakdown */}
        <section className="space-y-6 lg:col-span-8">
          {/* Top Milestones Row (Asymmetric 2-col) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-amber-500/25 bg-[#111215] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  Título Intermedio · Analista de Sistemas
                </span>
                <Award className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tracking-tight text-amber-300">
                {routePlan.analistaCompletionLabel ?? "Pendiente"}
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">
                Incluye materias hasta Semestre 5 y Taller de Seguridad
                Informática.
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-[#111215] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  Título Final · Licenciado en Sistemas
                </span>
                <CalendarCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tracking-tight text-emerald-300">
                {routePlan.licenciadoCompletionLabel ?? "Pendiente"}
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">
                {routePlan.totalPaidSemesters} semestres pagos ·{" "}
                {routePlan.totalTalleresScheduled} talleres gratuitos agendados.
              </p>
            </div>
          </div>

          {/* Financial & Study Load KPI Grid (2x2) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/[0.08] bg-[#18181B] p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Cuota mensual (Año 1)</span>
                <DollarSign className="h-4 w-4 text-zinc-500" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-zinc-50">
                {formatUYU(projection.monthlyFee)}
              </div>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-500">
                <span>Reserva semanal:</span>
                <span className="font-mono font-semibold text-zinc-300">
                  {formatUYU(projection.weeklyReserve)}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#18181B] p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Costo anual ({budgetConfig.mesesFacturados} cuotas)</span>
                <Wallet className="h-4 w-4 text-zinc-500" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-zinc-50">
                {formatUYU(projection.annualCost)}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">
                Base bruta anual:{" "}
                <span className="font-mono text-zinc-400">
                  {formatUYU(
                    projection.baseMonthlyFee * budgetConfig.mesesFacturados
                  )}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#18181B] p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Costo total proyectado</span>
                <TrendingUp className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-zinc-50">
                {formatUYU(projection.totalProjectedCost)}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-amber-300/90 font-mono">
                  +{formatUYU(projection.totalAdjustmentImpact)} por reajuste
                </span>
                {projection.totalScholarshipSavings > 0 && (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-mono">
                    <PiggyBank className="h-3 w-3" />-
                    {formatUYU(projection.totalScholarshipSavings)} beca
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#18181B] p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Estudio semanal independiente</span>
                <Clock className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-cyan-300">
                {projection.weeklyStudyHours} h / sem
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">
                Fuera de horario de clases (Plan optimizado: 5 h en ritmo 1, 8.5
                h en ritmo 2).
              </div>
            </div>
          </div>

          {/* Yearly Projection Breakdown */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#111215] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">
                Proyección año a año (reajuste compuesto{" "}
                {budgetConfig.annualAdjustmentPercent}%)
              </h2>
              <Badge variant="neutral">
                {projection.yearlyBreakdown.length} años
              </Badge>
            </div>

            <div className="space-y-3">
              {projection.yearlyBreakdown.map((row) => {
                const widthPct = Math.max(
                  6,
                  Math.round((row.yearlyCost / maxYearlyCost) * 100)
                );
                return (
                  <div
                    key={row.year}
                    className="grid grid-cols-12 items-center gap-3 text-xs"
                  >
                    <div className="col-span-2 font-mono font-semibold text-zinc-200">
                      {row.year}
                      <span className="ml-1.5 text-[10px] font-normal text-zinc-500">
                        ({row.semestersInYear}s)
                      </span>
                    </div>
                    <div className="col-span-5">
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-900">
                        <div
                          className="h-full rounded-full bg-emerald-500/80 transition-all duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                    <div className="col-span-2 text-right font-mono text-[11px] tabular-nums text-zinc-400">
                      {formatUYU(row.monthlyFeeAdjusted)}/m
                    </div>
                    <div className="col-span-3 text-right font-mono font-semibold tabular-nums text-zinc-100">
                      {formatUYU(row.yearlyCost)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
