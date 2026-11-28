import type {
  BudgetInput,
  BudgetProjection,
  StudyPace,
  YearlyBudgetProjection,
} from "./types";

const WEEKS_PER_YEAR = 52;

/**
 * Calcula la cuota mensual bruta (sin beca ni reajuste) según el ritmo elegido.
 */
export function calculateBaseMonthlyFee(
  pace: StudyPace,
  cuota1Materia: number,
  cuota2Materias: number
): number {
  if (cuota1Materia < 0 || cuota2Materias < 0) {
    throw new Error("Las cuotas base no pueden ser negativas.");
  }
  if (pace === 1) return cuota1Materia;
  if (pace === 2) return cuota2Materias;
  return cuota1Materia * pace;
}

/**
 * Calcula las horas semanales de estudio independiente para un ritmo de 1 a 4 materias.
 * Respeta el mapa de configuración de la hoja "Plan optimizado" (5 h / 8.5 h)
 * y extrapola linealmente (+3.5 h por materia adicional: 12 h / 15.5 h).
 */
export function calculateWeeklyStudyHours(
  pace: StudyPace,
  horasSemanalesPorRitmo?: Record<string, number>
): number {
  const configured = horasSemanalesPorRitmo?.[String(pace)];
  if (typeof configured === "number" && configured > 0) {
    return configured;
  }
  return 5 + (pace - 1) * 3.5;
}

/**
 * Proyecta cuota mensual, costo anual, reserva semanal, carga de estudio y
 * costo total acumulado aplicando beca (%) y reajuste anual compuesto (%).
 */
export function calculateBudgetProjection(input: BudgetInput): BudgetProjection {
  const {
    pace,
    cuota1Materia,
    cuota2Materias,
    mesesFacturados,
    scholarshipPercent,
    annualAdjustmentPercent,
    totalPaidSemesters,
    startYear = 2027,
    horasSemanalesPorRitmo,
  } = input;

  if (mesesFacturados <= 0) {
    throw new Error("mesesFacturados debe ser mayor a 0.");
  }
  if (scholarshipPercent < 0 || scholarshipPercent > 100) {
    throw new Error("scholarshipPercent debe estar entre 0 y 100.");
  }
  if (annualAdjustmentPercent < 0) {
    throw new Error("annualAdjustmentPercent no puede ser negativo.");
  }
  if (totalPaidSemesters < 0) {
    throw new Error("totalPaidSemesters no puede ser negativo.");
  }

  const baseMonthlyFee = calculateBaseMonthlyFee(
    pace,
    cuota1Materia,
    cuota2Materias
  );
  const discountFactor = 1 - scholarshipPercent / 100;
  const monthlyFee = baseMonthlyFee * discountFactor;
  const annualCost = monthlyFee * mesesFacturados;
  const weeklyReserve = annualCost / WEEKS_PER_YEAR;
  const weeklyStudyHours = calculateWeeklyStudyHours(
    pace,
    horasSemanalesPorRitmo
  );

  const monthsPerSemester = mesesFacturados / 2;
  const adjustmentFactor = 1 + annualAdjustmentPercent / 100;

  const yearlyBreakdown: YearlyBudgetProjection[] = [];
  let remainingSemesters = totalPaidSemesters;
  let yearIndex = 0;
  let totalProjectedCost = 0;
  let totalGrossProjectedCost = 0;

  while (remainingSemesters > 0) {
    const semestersInYear = Math.min(2, remainingSemesters);
    const monthsBilled = semestersInYear * monthsPerSemester;
    const multiplier = Math.pow(adjustmentFactor, yearIndex);

    const monthlyFeeAdjusted = monthlyFee * multiplier;
    const yearlyCost = monthlyFeeAdjusted * monthsBilled;
    const grossYearlyCost = baseMonthlyFee * multiplier * monthsBilled;

    yearlyBreakdown.push({
      year: startYear + yearIndex,
      semestersInYear,
      monthsBilled,
      monthlyFeeAdjusted,
      yearlyCost,
    });

    totalProjectedCost += yearlyCost;
    totalGrossProjectedCost += grossYearlyCost;
    remainingSemesters -= semestersInYear;
    yearIndex += 1;
  }

  const totalWithoutAdjustment =
    monthlyFee * monthsPerSemester * totalPaidSemesters;
  const totalAdjustmentImpact = totalProjectedCost - totalWithoutAdjustment;
  const totalScholarshipSavings = totalGrossProjectedCost - totalProjectedCost;

  return {
    baseMonthlyFee,
    monthlyFee,
    annualCost,
    weeklyReserve,
    weeklyStudyHours,
    yearlyBreakdown,
    totalProjectedCost,
    totalWithoutAdjustment,
    totalAdjustmentImpact,
    totalScholarshipSavings,
  };
}
