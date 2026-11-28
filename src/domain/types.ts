export type CourseCategory = "core" | "taller" | "electiva";

export type Milestone = "analista" | "licenciado";

export type PrerequisiteType = "P" | "T";

export type CourseStatus =
  | "aprobada_exoneracion"
  | "aprobada_examen"
  | "en_curso"
  | "pendiente";

export type CostType = "paga" | "gratuita";

export type StudyPace = 1 | 2 | 3 | 4;

export interface Prerequisite {
  courseId: string;
  type: PrerequisiteType;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  semester: number;
  category: CourseCategory;
  milestone: Milestone;
  prerequisites: Prerequisite[];
  standingRequired?: number;
  status: CourseStatus;
  grade?: number;
  completedDate?: string;
  costType: CostType;
  notesUrl?: string;
}

export interface BudgetDefaults {
  currency: string;
  cuota1Materia: number;
  cuota2Materias: number;
  mesesFacturados: number;
  horasSemanalesEstudio: number;
  horasSemanalesPorRitmo: Record<string, number>;
  ritmoElegido: number;
  inicioPlan: number;
  costoTalleres: number;
}

export interface CurriculumData {
  courses: Course[];
  budgetDefaults: BudgetDefaults;
}

export interface EligibilityOptions {
  /** Si es true, las materias `en_curso` se consideran aprobadas (útil para proyectar el próximo semestre). */
  assumeInProgressCompleted?: boolean;
  /** IDs adicionales con crédito parcial simulado (P). */
  extraPartialCreditIds?: ReadonlySet<string>;
  /** IDs adicionales con crédito total simulado (T). */
  extraTotalCreditIds?: ReadonlySet<string>;
}

export interface CourseEligibility {
  courseId: string;
  eligible: boolean;
  missingPrerequisites: Prerequisite[];
  missingStanding: number;
}

export interface DominoImpactInfo {
  courseId: string;
  directUnlocks: string[];
  transitiveUnlocks: string[];
  impactScore: number;
}

export interface CriticalPathOptions {
  targetCourseId?: string;
  onlyPending?: boolean;
}

export interface CriticalPathResult {
  courseIds: string[];
  length: number;
  endsAtTarget: boolean;
}

export interface RoutePlanOptions {
  pace: StudyPace;
  startYear?: number;
  startHalf?: 1 | 2;
  assumeInProgressCompleted?: boolean;
  maxTalleresPerRecess?: number;
}

export interface PlannedPeriod {
  label: string;
  year: number;
  kind: "semestre" | "verano";
  half?: 1 | 2;
  courseIds: string[];
}

export interface RoutePlanResult {
  periods: PlannedPeriod[];
  unscheduledCourseIds: string[];
  analistaCompletionLabel: string | null;
  licenciadoCompletionLabel: string | null;
  totalPaidSemesters: number;
  totalTalleresScheduled: number;
}

export interface BudgetInput {
  pace: StudyPace;
  cuota1Materia: number;
  cuota2Materias: number;
  mesesFacturados: number;
  scholarshipPercent: number;
  annualAdjustmentPercent: number;
  totalPaidSemesters: number;
  startYear?: number;
  horasSemanalesPorRitmo?: Record<string, number>;
}

export interface YearlyBudgetProjection {
  year: number;
  semestersInYear: number;
  monthsBilled: number;
  monthlyFeeAdjusted: number;
  yearlyCost: number;
}

export interface BudgetProjection {
  baseMonthlyFee: number;
  monthlyFee: number;
  annualCost: number;
  weeklyReserve: number;
  weeklyStudyHours: number;
  yearlyBreakdown: YearlyBudgetProjection[];
  totalProjectedCost: number;
  totalWithoutAdjustment: number;
  totalAdjustmentImpact: number;
  totalScholarshipSavings: number;
}

// --- Estudio Activo (Workspace por materia en curso) ---

export type EvaluationKind = "parcial" | "obligatorio" | "ejercicio";

export interface EvaluationInstance {
  id: string;
  name: string;
  kind: EvaluationKind;
  puntajeMaximo: number;
  puntajeMinimoRequerido: number;
  puntajeObtenido: number | null;
}

export type TopicMastery = "pendiente" | "flojo" | "bien" | "dominado";

export interface SyllabusTopic {
  id: string;
  title: string;
  mastery: TopicMastery;
  ultimoRepaso: string | null; // YYYY-MM-DD
}

export type DeliverableKind = "entrega" | "parcial" | "obligatorio";

export interface DeliverableSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface DeliverableItem {
  id: string;
  title: string;
  kind: DeliverableKind;
  dueDate: string; // YYYY-MM-DD
  subtasks: DeliverableSubtask[];
}

export interface CourseStudyWorkspace {
  courseId: string;
  gananciaPercent: number; // default 60
  exoneracionPercent: number; // default 86
  evaluations: EvaluationInstance[];
  topics: SyllabusTopic[];
  deliverables: DeliverableItem[];
  mistakes?: StudyMistake[];
  flashcards?: Flashcard[];
}

export interface StudySession {
  id: string;
  courseId: string;
  topicId?: string;
  minutes: number;
  completedAt: string; // ISO timestamp
}

// --- Estudiar con IA (PDFs, Simulacros, Errores, Flashcards SM-2) ---

export type PdfCategory = "teorico" | "practico" | "parcial";

export interface StoredPdfDocument {
  id: string;
  courseId: string;
  fileName: string;
  category: PdfCategory;
  pageCount: number;
  charCount: number;
  text: string;
  uploadedAt: string;
}

export type QuizQuestionType = "mc" | "tf";
export type QuizTypeOption = "mc" | "tf" | "mixed";

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  question: string;
  options: string[];
  correctIndex: number;
  concept: string;
  explanation: string;
  sourceDoc: string;
  sourceSection: string;
}

export interface StudyMistake {
  id: string;
  question: string;
  concept: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  sourceDoc: string;
  resolved: boolean;
  createdAt: string;
}

export type ReviewRating = "hard" | "good" | "easy";

export interface Flashcard {
  id: string;
  courseId: string;
  front: string;
  back: string;
  sourceDoc: string;
  sourceSection?: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewDate: string; // YYYY-MM-DD
  lastReviewedAt: string | null;
}
