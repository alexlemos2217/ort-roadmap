"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import curriculumJson from "@data/curriculum.json";
import type {
  Course,
  CourseStatus,
  CourseStudyWorkspace,
  CurriculumData,
  DeliverableItem,
  EvaluationInstance,
  Flashcard,
  ReviewRating,
  StudyMistake,
  StudyPace,
  StudySession,
  SyllabusTopic,
  TopicMastery,
} from "@/domain/types";
import {
  createFlashcard,
  reviewFlashcardSM2,
} from "@/domain/spacedRepetition";

const initialCurriculum = curriculumJson as CurriculumData;

export type ActiveView = "graph" | "route" | "budget" | "study";

export interface BudgetConfigState {
  pace: StudyPace;
  scholarshipPercent: number;
  annualAdjustmentPercent: number;
  includeSummerTalleres: boolean;
  cuota1Materia: number;
  cuota2Materias: number;
  mesesFacturados: number;
  startYear: number;
}

interface SimulationSnapshot {
  courses: Course[];
  budgetConfig: BudgetConfigState;
  pinnedPeriods: Record<string, string>;
}

export interface CoursePatch {
  status?: CourseStatus;
  grade?: number | undefined;
  completedDate?: string | undefined;
  notesUrl?: string | undefined;
}

function createEmptyWorkspace(courseId: string): CourseStudyWorkspace {
  return {
    courseId,
    gananciaPercent: 60,
    exoneracionPercent: 86,
    evaluations: [],
    topics: [],
    deliverables: [],
    mistakes: [],
    flashcards: [],
  };
}

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

interface RoadmapStoreState {
  courses: Course[];
  budgetConfig: BudgetConfigState;
  pinnedPeriods: Record<string, string>;

  // Estudio Activo
  studyWorkspaces: Record<string, CourseStudyWorkspace>;
  studySessions: StudySession[];
  activeStudyCourseId: string | null;

  // Modo Simulación (What-If)
  isSimulating: boolean;
  snapshot: SimulationSnapshot | null;

  // Estado de UI efímero
  activeView: ActiveView;
  selectedCourseId: string | null;
  hoveredCourseId: string | null;
  commandOpen: boolean;
  focusRequest: { courseId: string; nonce: number } | null;

  // Acciones de navegación / UI
  setActiveView: (view: ActiveView) => void;
  selectCourse: (courseId: string | null) => void;
  setHoveredCourse: (courseId: string | null) => void;
  setCommandOpen: (open: boolean) => void;
  focusCourseOnGraph: (courseId: string) => void;
  openStudyWorkspace: (courseId: string) => void;
  setActiveStudyCourseId: (courseId: string | null) => void;

  // Acciones de datos curriculares
  updateCourse: (courseId: string, patch: CoursePatch) => void;
  setBudgetConfig: (patch: Partial<BudgetConfigState>) => void;
  pinCourseToPeriod: (courseId: string, periodLabel: string) => void;
  unpinCourse: (courseId: string) => void;
  clearAllPins: () => void;
  resetAllData: () => void;

  // Acciones de Estudio Activo (por materia)
  updateWorkspaceThresholds: (
    courseId: string,
    patch: { gananciaPercent?: number; exoneracionPercent?: number }
  ) => void;
  addEvaluation: (
    courseId: string,
    ev: Omit<EvaluationInstance, "id">
  ) => void;
  updateEvaluation: (
    courseId: string,
    evalId: string,
    patch: Partial<Omit<EvaluationInstance, "id">>
  ) => void;
  deleteEvaluation: (courseId: string, evalId: string) => void;
  loadOrtEvaluationTemplate: (courseId: string) => void;

  addTopicsBulk: (courseId: string, titles: string[]) => void;
  updateTopicMastery: (
    courseId: string,
    topicId: string,
    mastery: TopicMastery
  ) => void;
  markTopicReviewedToday: (courseId: string, topicId: string) => void;
  deleteTopic: (courseId: string, topicId: string) => void;

  addDeliverable: (
    courseId: string,
    item: Omit<DeliverableItem, "id" | "subtasks">
  ) => void;
  deleteDeliverable: (courseId: string, deliverableId: string) => void;
  addDeliverableSubtask: (
    courseId: string,
    deliverableId: string,
    title: string
  ) => void;
  toggleDeliverableSubtask: (
    courseId: string,
    deliverableId: string,
    subtaskId: string
  ) => void;
  deleteDeliverableSubtask: (
    courseId: string,
    deliverableId: string,
    subtaskId: string
  ) => void;

  logStudySession: (
    courseId: string,
    minutes: number,
    topicId?: string
  ) => void;

  // Banco de Errores y Flashcards SM-2
  recordMistake: (
    courseId: string,
    mistake: Omit<StudyMistake, "id" | "resolved" | "createdAt">
  ) => void;
  toggleMistakeResolved: (courseId: string, mistakeId: string) => void;
  deleteMistake: (courseId: string, mistakeId: string) => void;

  addFlashcards: (
    courseId: string,
    cards: {
      front: string;
      back: string;
      sourceDoc: string;
      sourceSection?: string;
    }[]
  ) => void;
  reviewFlashcard: (
    courseId: string,
    cardId: string,
    rating: ReviewRating
  ) => void;
  deleteFlashcard: (courseId: string, cardId: string) => void;

  // Acciones de Modo Simulación (What-If)
  startSimulation: () => void;
  discardSimulation: () => void;
  applySimulation: () => void;
}

function cloneCourses(courses: Course[]): Course[] {
  return courses.map((c) => ({
    ...c,
    prerequisites: c.prerequisites.map((p) => ({ ...p })),
  }));
}

function getDefaultBudgetConfig(): BudgetConfigState {
  const d = initialCurriculum.budgetDefaults;
  return {
    pace: (d.ritmoElegido as StudyPace) || 2,
    scholarshipPercent: 0,
    annualAdjustmentPercent: 8,
    includeSummerTalleres: true,
    cuota1Materia: d.cuota1Materia,
    cuota2Materias: d.cuota2Materias,
    mesesFacturados: d.mesesFacturados,
    startYear: d.inicioPlan,
  };
}

function mutateWorkspace(
  workspaces: Record<string, CourseStudyWorkspace>,
  courseId: string,
  updater: (ws: CourseStudyWorkspace) => CourseStudyWorkspace
): Record<string, CourseStudyWorkspace> {
  const current = workspaces[courseId] ?? createEmptyWorkspace(courseId);
  return {
    ...workspaces,
    [courseId]: updater(current),
  };
}

export const useRoadmapStore = create<RoadmapStoreState>()(
  persist(
    (set, get) => ({
      courses: cloneCourses(initialCurriculum.courses),
      budgetConfig: getDefaultBudgetConfig(),
      pinnedPeriods: {},

      studyWorkspaces: {},
      studySessions: [],
      activeStudyCourseId:
        initialCurriculum.courses.find((c) => c.status === "en_curso")?.id ??
        null,

      isSimulating: false,
      snapshot: null,

      activeView: "graph",
      selectedCourseId: null,
      hoveredCourseId: null,
      commandOpen: false,
      focusRequest: null,

      setActiveView: (view) => set({ activeView: view }),

      selectCourse: (courseId) => set({ selectedCourseId: courseId }),

      setHoveredCourse: (courseId) => set({ hoveredCourseId: courseId }),

      setCommandOpen: (open) => set({ commandOpen: open }),

      focusCourseOnGraph: (courseId) =>
        set({
          activeView: "graph",
          selectedCourseId: courseId,
          focusRequest: { courseId, nonce: Date.now() },
        }),

      openStudyWorkspace: (courseId) =>
        set({
          activeStudyCourseId: courseId,
          activeView: "study",
          selectedCourseId: null,
        }),

      setActiveStudyCourseId: (courseId) =>
        set({ activeStudyCourseId: courseId }),

      updateCourse: (courseId, patch) =>
        set((state) => ({
          courses: state.courses.map((course) => {
            if (course.id !== courseId) return course;
            const next: Course = { ...course, ...patch };
            if (
              (patch.status === "pendiente" || patch.status === "en_curso") &&
              patch.grade === undefined
            ) {
              delete next.grade;
              delete next.completedDate;
            }
            if (next.notesUrl !== undefined && next.notesUrl.trim() === "") {
              delete next.notesUrl;
            }
            return next;
          }),
        })),

      setBudgetConfig: (patch) =>
        set((state) => ({
          budgetConfig: { ...state.budgetConfig, ...patch },
        })),

      pinCourseToPeriod: (courseId, periodLabel) =>
        set((state) => ({
          pinnedPeriods: { ...state.pinnedPeriods, [courseId]: periodLabel },
        })),

      unpinCourse: (courseId) =>
        set((state) => {
          const next = { ...state.pinnedPeriods };
          delete next[courseId];
          return { pinnedPeriods: next };
        }),

      clearAllPins: () => set({ pinnedPeriods: {} }),

      resetAllData: () =>
        set({
          courses: cloneCourses(initialCurriculum.courses),
          budgetConfig: getDefaultBudgetConfig(),
          pinnedPeriods: {},
          isSimulating: false,
          snapshot: null,
          selectedCourseId: null,
        }),

      updateWorkspaceThresholds: (courseId, patch) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              ...patch,
            })
          ),
        })),

      addEvaluation: (courseId, ev) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              evaluations: [
                ...ws.evaluations,
                { ...ev, id: makeId("eval") },
              ],
            })
          ),
        })),

      updateEvaluation: (courseId, evalId, patch) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              evaluations: ws.evaluations.map((e) =>
                e.id === evalId ? { ...e, ...patch } : e
              ),
            })
          ),
        })),

      deleteEvaluation: (courseId, evalId) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              evaluations: ws.evaluations.filter((e) => e.id !== evalId),
            })
          ),
        })),

      loadOrtEvaluationTemplate: (courseId) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              evaluations: [
                {
                  id: makeId("eval"),
                  name: "Parcial 1",
                  kind: "parcial",
                  puntajeMaximo: 30,
                  puntajeMinimoRequerido: 12,
                  puntajeObtenido: null,
                },
                {
                  id: makeId("eval"),
                  name: "Obligatorio",
                  kind: "obligatorio",
                  puntajeMaximo: 30,
                  puntajeMinimoRequerido: 15,
                  puntajeObtenido: null,
                },
                {
                  id: makeId("eval"),
                  name: "Parcial 2",
                  kind: "parcial",
                  puntajeMaximo: 40,
                  puntajeMinimoRequerido: 16,
                  puntajeObtenido: null,
                },
              ],
            })
          ),
        })),

      addTopicsBulk: (courseId, titles) =>
        set((state) => {
          const cleanTitles = titles
            .map((t) => t.trim())
            .filter((t) => t.length > 0);
          if (cleanTitles.length === 0) return state;

          return {
            studyWorkspaces: mutateWorkspace(
              state.studyWorkspaces,
              courseId,
              (ws) => ({
                ...ws,
                topics: [
                  ...ws.topics,
                  ...cleanTitles.map((title) => ({
                    id: makeId("topic"),
                    title,
                    mastery: "pendiente" as TopicMastery,
                    ultimoRepaso: null,
                  })),
                ],
              })
            ),
          };
        }),

      updateTopicMastery: (courseId, topicId, mastery) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              topics: ws.topics.map((t) =>
                t.id === topicId
                  ? {
                      ...t,
                      mastery,
                      ultimoRepaso:
                        mastery === "pendiente" ? t.ultimoRepaso : todayISO(),
                    }
                  : t
              ),
            })
          ),
        })),

      markTopicReviewedToday: (courseId, topicId) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              topics: ws.topics.map((t) =>
                t.id === topicId ? { ...t, ultimoRepaso: todayISO() } : t
              ),
            })
          ),
        })),

      deleteTopic: (courseId, topicId) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              topics: ws.topics.filter((t) => t.id !== topicId),
            })
          ),
        })),

      addDeliverable: (courseId, item) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              deliverables: [
                ...ws.deliverables,
                { ...item, id: makeId("deliv"), subtasks: [] },
              ],
            })
          ),
        })),

      deleteDeliverable: (courseId, deliverableId) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              deliverables: ws.deliverables.filter(
                (d) => d.id !== deliverableId
              ),
            })
          ),
        })),

      addDeliverableSubtask: (courseId, deliverableId, title) =>
        set((state) => {
          const clean = title.trim();
          if (!clean) return state;
          return {
            studyWorkspaces: mutateWorkspace(
              state.studyWorkspaces,
              courseId,
              (ws) => ({
                ...ws,
                deliverables: ws.deliverables.map((d) =>
                  d.id === deliverableId
                    ? {
                        ...d,
                        subtasks: [
                          ...d.subtasks,
                          { id: makeId("sub"), title: clean, done: false },
                        ],
                      }
                    : d
                ),
              })
            ),
          };
        }),

      toggleDeliverableSubtask: (courseId, deliverableId, subtaskId) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              deliverables: ws.deliverables.map((d) =>
                d.id === deliverableId
                  ? {
                      ...d,
                      subtasks: d.subtasks.map((st) =>
                        st.id === subtaskId ? { ...st, done: !st.done } : st
                      ),
                    }
                  : d
              ),
            })
          ),
        })),

      deleteDeliverableSubtask: (courseId, deliverableId, subtaskId) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              deliverables: ws.deliverables.map((d) =>
                d.id === deliverableId
                  ? {
                      ...d,
                      subtasks: d.subtasks.filter((st) => st.id !== subtaskId),
                    }
                  : d
              ),
            })
          ),
        })),

      logStudySession: (courseId, minutes, topicId) =>
        set((state) => {
          if (minutes <= 0) return state;
          const session: StudySession = {
            id: makeId("sess"),
            courseId,
            topicId,
            minutes: Math.round(minutes),
            completedAt: new Date().toISOString(),
          };
          const nextWorkspaces = topicId
            ? mutateWorkspace(state.studyWorkspaces, courseId, (ws) => ({
                ...ws,
                topics: ws.topics.map((t) =>
                  t.id === topicId ? { ...t, ultimoRepaso: todayISO() } : t
                ),
              }))
            : state.studyWorkspaces;

          return {
            studySessions: [session, ...state.studySessions],
            studyWorkspaces: nextWorkspaces,
          };
        }),

      recordMistake: (courseId, mistake) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => {
              const existing = ws.mistakes ?? [];
              // Evitar duplicados exactos de la misma pregunta
              if (existing.some((m) => m.question === mistake.question && !m.resolved)) {
                return ws;
              }
              return {
                ...ws,
                mistakes: [
                  {
                    ...mistake,
                    id: makeId("err"),
                    resolved: false,
                    createdAt: new Date().toISOString(),
                  },
                  ...existing,
                ],
              };
            }
          ),
        })),

      toggleMistakeResolved: (courseId, mistakeId) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              mistakes: (ws.mistakes ?? []).map((m) =>
                m.id === mistakeId ? { ...m, resolved: !m.resolved } : m
              ),
            })
          ),
        })),

      deleteMistake: (courseId, mistakeId) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              mistakes: (ws.mistakes ?? []).filter((m) => m.id !== mistakeId),
            })
          ),
        })),

      addFlashcards: (courseId, cards) =>
        set((state) => {
          const today = todayISO();
          const newCards: Flashcard[] = cards.map((c) =>
            createFlashcard(
              {
                id: makeId("fc"),
                courseId,
                front: c.front,
                back: c.back,
                sourceDoc: c.sourceDoc,
                sourceSection: c.sourceSection,
              },
              today
            )
          );
          return {
            studyWorkspaces: mutateWorkspace(
              state.studyWorkspaces,
              courseId,
              (ws) => ({
                ...ws,
                flashcards: [...newCards, ...(ws.flashcards ?? [])],
              })
            ),
          };
        }),

      reviewFlashcard: (courseId, cardId, rating) =>
        set((state) => {
          const today = todayISO();
          return {
            studyWorkspaces: mutateWorkspace(
              state.studyWorkspaces,
              courseId,
              (ws) => ({
                ...ws,
                flashcards: (ws.flashcards ?? []).map((c) =>
                  c.id === cardId ? reviewFlashcardSM2(c, rating, today) : c
                ),
              })
            ),
          };
        }),

      deleteFlashcard: (courseId, cardId) =>
        set((state) => ({
          studyWorkspaces: mutateWorkspace(
            state.studyWorkspaces,
            courseId,
            (ws) => ({
              ...ws,
              flashcards: (ws.flashcards ?? []).filter((c) => c.id !== cardId),
            })
          ),
        })),

      startSimulation: () => {
        const state = get();
        if (state.isSimulating) return;
        set({
          isSimulating: true,
          snapshot: {
            courses: cloneCourses(state.courses),
            budgetConfig: { ...state.budgetConfig },
            pinnedPeriods: { ...state.pinnedPeriods },
          },
        });
      },

      discardSimulation: () => {
        const state = get();
        if (!state.isSimulating || !state.snapshot) return;
        set({
          courses: cloneCourses(state.snapshot.courses),
          budgetConfig: { ...state.snapshot.budgetConfig },
          pinnedPeriods: { ...state.snapshot.pinnedPeriods },
          isSimulating: false,
          snapshot: null,
        });
      },

      applySimulation: () => {
        const state = get();
        if (!state.isSimulating) return;
        set({
          isSimulating: false,
          snapshot: null,
        });
      },
    }),
    {
      name: "ort-roadmap-storage-v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        courses: state.courses,
        budgetConfig: state.budgetConfig,
        pinnedPeriods: state.pinnedPeriods,
        studyWorkspaces: state.studyWorkspaces,
        studySessions: state.studySessions,
        activeStudyCourseId: state.activeStudyCourseId,
        isSimulating: state.isSimulating,
        snapshot: state.snapshot,
      }),
    }
  )
);
