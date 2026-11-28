import { describe, expect, it } from "vitest";
import curriculumJson from "@data/curriculum.json";
import type { CurriculumData } from "../types";
import {
  calculateBaseMonthlyFee,
  calculateBudgetProjection,
  calculateWeeklyStudyHours,
} from "../budgetEngine";

const realCurriculum = curriculumJson as CurriculumData;

describe("budgetEngine — cuota base y carga semanal", () => {
  it("calcula la cuota mensual base para ritmos de 1 a 4 materias", () => {
    expect(calculateBaseMonthlyFee(1, 7500, 15000)).toBe(7500);
    expect(calculateBaseMonthlyFee(2, 7500, 15000)).toBe(15000);
    expect(calculateBaseMonthlyFee(3, 7500, 15000)).toBe(22500);
    expect(calculateBaseMonthlyFee(4, 7500, 15000)).toBe(30000);
  });

  it("calcula las horas semanales de estudio independiente para cada ritmo", () => {
    const defaults = realCurriculum.budgetDefaults.horasSemanalesPorRitmo;
    expect(calculateWeeklyStudyHours(1, defaults)).toBe(5);
    expect(calculateWeeklyStudyHours(2, defaults)).toBe(8.5);
    expect(calculateWeeklyStudyHours(3, defaults)).toBe(12);
    expect(calculateWeeklyStudyHours(4, defaults)).toBe(15.5);
  });
});

describe("budgetEngine — proyecciones financieras", () => {
  it("reproduce exactamente los valores base de la hoja Plan optimizado (ritmo 2, sin beca, sin reajuste)", () => {
    const d = realCurriculum.budgetDefaults;
    const result = calculateBudgetProjection({
      pace: 2,
      cuota1Materia: d.cuota1Materia,
      cuota2Materias: d.cuota2Materias,
      mesesFacturados: d.mesesFacturados,
      scholarshipPercent: 0,
      annualAdjustmentPercent: 0,
      totalPaidSemesters: 12,
      startYear: d.inicioPlan,
      horasSemanalesPorRitmo: d.horasSemanalesPorRitmo,
    });

    expect(result.baseMonthlyFee).toBe(15000);
    expect(result.monthlyFee).toBe(15000);
    expect(result.annualCost).toBe(180000);
    expect(result.weeklyReserve).toBeCloseTo(180000 / 52, 2);
    expect(result.weeklyStudyHours).toBe(8.5);
    expect(result.yearlyBreakdown).toHaveLength(6);
    expect(result.totalProjectedCost).toBe(180000 * 6);
    expect(result.totalAdjustmentImpact).toBe(0);
    expect(result.totalScholarshipSavings).toBe(0);
  });

  it("aplica porcentaje de beca correctamente y calcula el ahorro total", () => {
    const result = calculateBudgetProjection({
      pace: 2,
      cuota1Materia: 7500,
      cuota2Materias: 15000,
      mesesFacturados: 12,
      scholarshipPercent: 25,
      annualAdjustmentPercent: 0,
      totalPaidSemesters: 4, // 2 años
      startYear: 2027,
    });

    expect(result.baseMonthlyFee).toBe(15000);
    expect(result.monthlyFee).toBe(11250);
    expect(result.annualCost).toBe(135000);
    expect(result.weeklyReserve).toBeCloseTo(135000 / 52, 2);
    expect(result.totalProjectedCost).toBe(270000);
    expect(result.totalScholarshipSavings).toBe(90000); // 360000 bruto - 270000 neto
  });

  it("aplica reajuste anual compuesto y maneja cantidad impar de semestres", () => {
    const result = calculateBudgetProjection({
      pace: 2,
      cuota1Materia: 7500,
      cuota2Materias: 15000,
      mesesFacturados: 12,
      scholarshipPercent: 0,
      annualAdjustmentPercent: 10,
      totalPaidSemesters: 5, // 2027 (2 sem), 2028 (2 sem), 2029 (1 sem = 6 meses)
      startYear: 2027,
    });

    expect(result.yearlyBreakdown).toHaveLength(3);

    // Año 0 (2027): 15000 * 12 = 180000
    expect(result.yearlyBreakdown[0]).toEqual({
      year: 2027,
      semestersInYear: 2,
      monthsBilled: 12,
      monthlyFeeAdjusted: 15000,
      yearlyCost: 180000,
    });

    // Año 1 (2028): 16500 * 12 = 198000
    expect(result.yearlyBreakdown[1].year).toBe(2028);
    expect(result.yearlyBreakdown[1].monthlyFeeAdjusted).toBeCloseTo(16500, 2);
    expect(result.yearlyBreakdown[1].yearlyCost).toBeCloseTo(198000, 2);

    // Año 2 (2029): 18150 * 6 = 108900
    expect(result.yearlyBreakdown[2].year).toBe(2029);
    expect(result.yearlyBreakdown[2].semestersInYear).toBe(1);
    expect(result.yearlyBreakdown[2].monthsBilled).toBe(6);
    expect(result.yearlyBreakdown[2].monthlyFeeAdjusted).toBeCloseTo(18150, 2);
    expect(result.yearlyBreakdown[2].yearlyCost).toBeCloseTo(108900, 2);

    const expectedTotal = 180000 + 198000 + 108900;
    const expectedWithoutAdj = 15000 * 30; // 5 semestres * 6 meses
    expect(result.totalProjectedCost).toBeCloseTo(expectedTotal, 2);
    expect(result.totalWithoutAdjustment).toBe(expectedWithoutAdj);
    expect(result.totalAdjustmentImpact).toBeCloseTo(expectedTotal - expectedWithoutAdj, 2);
  });

  it("maneja 0 semestres pendientes devolviendo costo total 0 sin errores", () => {
    const result = calculateBudgetProjection({
      pace: 1,
      cuota1Materia: 7500,
      cuota2Materias: 15000,
      mesesFacturados: 12,
      scholarshipPercent: 50,
      annualAdjustmentPercent: 8,
      totalPaidSemesters: 0,
      startYear: 2027,
    });

    expect(result.yearlyBreakdown).toEqual([]);
    expect(result.totalProjectedCost).toBe(0);
    expect(result.totalWithoutAdjustment).toBe(0);
    expect(result.totalAdjustmentImpact).toBe(0);
    expect(result.totalScholarshipSavings).toBe(0);
  });

  it("valida límites de beca (0..100) y reajuste no negativo", () => {
    expect(() =>
      calculateBudgetProjection({
        pace: 2,
        cuota1Materia: 7500,
        cuota2Materias: 15000,
        mesesFacturados: 12,
        scholarshipPercent: 120,
        annualAdjustmentPercent: 5,
        totalPaidSemesters: 2,
      })
    ).toThrow();

    expect(() =>
      calculateBudgetProjection({
        pace: 2,
        cuota1Materia: 7500,
        cuota2Materias: 15000,
        mesesFacturados: 12,
        scholarshipPercent: 0,
        annualAdjustmentPercent: -5,
        totalPaidSemesters: 2,
      })
    ).toThrow();
  });
});
