# SPEC.md — ORT Roadmap (Licenciatura en Sistemas — Plan 2019)

## 1. Propósito y Alcance
Aplicación web interactiva para planificar, simular y visualizar el avance de la carrera **Licenciatura en Sistemas (Plan 2019 — Universidad ORT Uruguay)** a partir de los datos reales extraídos de la escolaridad y planilla personal (`data/curriculum.json`).

Esta especificación define:
1. La arquitectura de capas con separación estricta entre **lógica de dominio pura** y **capa de presentación (UI)**.
2. Los modelos de datos canónicos.
3. Los contratos y algoritmos de los motores de dominio (`graphEngine.ts` y `budgetEngine.ts`).
4. El plan de fases e hitos de implementación bajo **TDD (Test-Driven Development)**.

---

## 2. Stack Tecnológico
- **Framework**: Next.js (App Router) + React 19 + TypeScript (strict)
- **Estilos y Componentes**: Tailwind CSS + shadcn/ui + Framer Motion
- **Visualización de Grafo**: React Flow (`@xyflow/react`) + ELKjs (`elkjs`)
- **Estado Persistente**: Zustand con persistencia en `localStorage`
- **Testing**: Vitest (tests unitarios puros de dominio)

---

## 3. Arquitectura y Separación de Responsabilidades

```text
ort-roadmap/
├── data/
│   └── curriculum.json              # Fuente de verdad generada desde el Excel (.xlsm)
├── scripts/
│   ├── extract_curriculum.py        # Extractor openpyxl (Grilla + Escolaridad + Plan optimizado)
│   └── validate_curriculum.py       # Validador de integridad y DAG
├── src/
│   ├── domain/                      # CAPA DE DOMINIO PURA (cero React, cero DOM, cero I/O)
│   │   ├── types.ts                 # Tipos canónicos del dominio
│   │   ├── graphEngine.ts           # Motor de previas, camino crítico, dominó y mejor ruta
│   │   ├── budgetEngine.ts          # Motor financiero y de carga horaria semanal
│   │   └── __tests__/               # Suites unitarias Vitest (escritas primero por TDD)
│   │       ├── graphEngine.test.ts
│   │       └── budgetEngine.test.ts
│   ├── store/                       # (Fase UI) Estado Zustand persistido en localStorage
│   ├── components/                  # (Fase UI) React Flow, ELK layout, shadcn/ui, Framer Motion
│   └── app/                         # Next.js App Router
│       ├── layout.tsx
│       ├── globals.css
│       └── page.tsx
├── SPEC.md
├── package.json
├── tsconfig.json
├── next.config.ts
└── vitest.config.ts
```

### Reglas Arquitectónicas Estrictas
1. **Pureza de `src/domain/`**: Ningún archivo dentro de `src/domain/` puede importar React, Next.js, Zustand, `window`, `localStorage` ni librerías de UI. Toda función debe ser determinística y sin efectos secundarios (no mutar arrays ni objetos recibidos).
2. **Flujo Unidireccional**: La UI consume estado desde el store (Zustand) y deriva métricas ejecutando funciones puras de `src/domain/`.
3. **Inmutabilidad de Datos Base**: `data/curriculum.json` actúa como semilla inicial; las simulaciones del usuario en el navegador se persisten aparte en `localStorage`.

---

## 4. Modelo de Datos (`src/domain/types.ts`)

### `Course`
| Campo | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | `string` | Identificador único slugificado (ej: `diseno-de-aplicaciones-1`) |
| `code` | `string` | Código corto único (ej: `DA1`, `T-SEG`, `PROY`) |
| `name` | `string` | Nombre legible de la materia |
| `semester` | `number` | Semestre sugerido (`1..8`, y `.5` para talleres de receso: `3.5`, `4.5`, `5.5`, `7.5`) |
| `category` | `'core' \| 'taller' \| 'electiva'` | Clasificación curricular |
| `milestone` | `'analista' \| 'licenciado'` | Título al que pertenece (hasta sem 5.5 = `analista`; desde sem 6 = `licenciado`) |
| `prerequisites` | `{ courseId: string; type: 'P' \| 'T' }[]` | Previas directas: `P` (crédito parcial) o `T` (crédito total) |
| `standingRequired?` | `number` | Cantidad mínima de materias con crédito total requeridas (ej: `9`, `12`, `16`) |
| `status` | `'aprobada_exoneracion' \| 'aprobada_examen' \| 'en_curso' \| 'pendiente'` | Estado académico actual |
| `grade?` | `number` | Nota final (0–100) si está aprobada |
| `completedDate?` | `string` | Fecha `YYYY-MM-DD` si está aprobada |
| `costType` | `'paga' \| 'gratuita'` | `gratuita` para los talleres de receso, `paga` para el resto |

### `BudgetDefaults`
- `currency`: `'UYU'`
- `cuota1Materia`: `7500`
- `cuota2Materias`: `15000`
- `mesesFacturados`: `12`
- `horasSemanalesEstudio`: `8.5`
- `horasSemanalesPorRitmo`: `{ "1": 5, "2": 8.5 }`
- `ritmoElegido`: `2`
- `inicioPlan`: `2027`
- `costoTalleres`: `0`

---

## 5. Especificación del Dominio

### 5.1 `src/domain/graphEngine.ts`

#### A. Créditos y Elegibilidad (`getCourseEligibility`, `getEligibleCourses`)
- **Crédito Total (`T`)**: se cumple si `status === 'aprobada_exoneracion' || status === 'aprobada_examen'`.
- **Crédito Parcial (`P`)**: se cumple si tiene Crédito Total. Opcionalmente, con `assumeInProgressCompleted: true` (usado para proyectar el próximo semestre), las materias `en_curso` también se consideran aprobadas (tanto para `P`, `T` y standing).
- **Standing**: cantidad de materias que cuentan con Crédito Total `>= course.standingRequired`.
- Una materia `pendiente` está **habilitada** (`eligible: true`) si y solo si satisface todas sus `prerequisites` (`P` y `T`) y su `standingRequired`.
- Devuelve detalle por materia: `{ courseId, eligible, missingPrerequisites, missingStanding }`.

#### B. Impacto Dominó (`computeDominoImpact`, `getDominoImpact`)
- Construye el grafo dirigido `previa -> dependiente`.
- Para cada materia `u`, calcula mediante recorrido BFS/DFS:
  - `directUnlocks`: IDs de materias que tienen a `u` como previa directa.
  - `transitiveUnlocks`: IDs de **todas** las materias futuras alcanzables desde `u` (sin duplicados).
  - `impactScore`: `transitiveUnlocks.length`.

#### C. Camino Crítico (`computeCriticalPath`)
- Ejecuta programación dinámica sobre el orden topológico del DAG para hallar la cadena más larga de dependencias.
- Parámetros opcionales: `{ targetCourseId?: string; onlyPending?: boolean }`.
- Por defecto intenta terminar en `targetCourseId = 'proyecto'`:
  - Si el nodo destino tiene dependencias entrantes (longitud de cadena > 1), devuelve la cadena más larga que desemboca en `proyecto` (`endsAtTarget: true`).
  - Si `proyecto` no posee aristas entrantes explícitas en el grafo actual, devuelve la cadena más larga global del DAG (`endsAtTarget: false`), desempatando de forma determinística por mayor impacto dominó acumulado, menor semestre inicial y código.

#### D. Mejor Ruta Automática (`generateBestRoute`)
- Entradas: `courses`, `options: { pace: 1 | 2 | 3 | 4; startYear?: number; startHalf?: 1 | 2; assumeInProgressCompleted?: boolean; maxTalleresPerRecess?: number }`.
- Reglas de planificación:
  1. Parte del año `startYear` (default `2027`) y mitad `startHalf` (default `1` → `2027.1`).
  2. **Talleres gratuitos en recesos de verano**: antes del 1.er semestre de cada año (`Verano {year}`), agenda hasta `maxTalleresPerRecess` (default `1`) talleres pendientes (`category === 'taller' && costType === 'gratuita'`) que estén habilitados. Al finalizar el receso suman al standing.
  3. **Materias pagas por semestre (`{year}.1`, `{year}.2`)**: toma hasta `pace` materias pendientes con `costType === 'paga'` que estén habilitadas, ordenadas por prioridad:
     1. Pertenencia al camino crítico de las materias restantes.
     2. Mayor **Impacto Dominó** sobre las materias restantes.
     3. Prioridad al título intermedio (`analista` antes que `licenciado`).
     4. Menor semestre sugerido en la grilla.
     5. Desempate determinístico por `code`.
  4. Registra el período exacto en que se completan todas las materias de `analista` (`analistaCompletionLabel`) y de `licenciado` (`licenciadoCompletionLabel`).
  5. Si alguna materia no pudiera agendarse por un bloqueo irresoluble, se reporta en `unscheduledCourseIds` sin entrar en bucle infinito.

---

### 5.2 `src/domain/budgetEngine.ts`

#### Entradas (`BudgetInput`)
- `pace`: `1 | 2 | 3 | 4`
- `cuota1Materia`: número (> 0)
- `cuota2Materias`: número (> 0)
- `mesesFacturados`: número (> 0, default `12`)
- `scholarshipPercent`: porcentaje de beca (`0..100`)
- `annualAdjustmentPercent`: reajuste anual compuesto (`>= 0`, ej. `8` = 8% anual)
- `totalPaidSemesters`: cantidad de semestres pagos proyectados (`>= 0`)
- `startYear`: año de inicio (default `2027`)
- `horasSemanalesPorRitmo?`: mapa opcional de horas semanales por ritmo

#### Salidas (`BudgetProjection`)
- `baseMonthlyFee`: cuota mensual bruta según ritmo (`1 -> cuota1Materia`, `2 -> cuota2Materias`, `3..4 -> cuota1Materia * pace`).
- `monthlyFee`: cuota mensual neta tras aplicar `scholarshipPercent`.
- `annualCost`: costo anual del primer año (`monthlyFee * mesesFacturados`).
- `weeklyReserve`: reserva semanal sugerida (`annualCost / 52`).
- `weeklyStudyHours`: horas semanales de estudio independiente (`5` para ritmo 1, `8.5` para ritmo 2, `12` para ritmo 3, `15.5` para ritmo 4, respetando overrides en `horasSemanalesPorRitmo`).
- `yearlyBreakdown`: desglose año a año con `{ year, semestersInYear, monthsBilled, monthlyFeeAdjusted, yearlyCost }` aplicando `(1 + annualAdjustmentPercent / 100) ^ yearIndex`.
- `totalProjectedCost`: costo total acumulado con beca y reajuste anual compuesto.
- `totalWithoutAdjustment`: costo total acumulado sin reajuste anual.
- `totalAdjustmentImpact`: diferencia atribuible al reajuste (`totalProjectedCost - totalWithoutAdjustment`).
- `totalScholarshipSavings`: ahorro total acumulado gracias a la beca.

---

## 6. Desglose de Fases y Tareas
- **Fase 1 (Completada)**: Extracción de Excel (`openpyxl`) → `data/curriculum.json` + validación del DAG.
- **Fase 2 (Actual)**: `SPEC.md` + Inicialización Next.js/Vitest + TDD estricto de `src/domain/graphEngine.ts` y `src/domain/budgetEngine.ts`.
- **Fase 3 (Próxima)**: Store Zustand con persistencia en `localStorage` + UI interactiva (React Flow + ELKjs + panel de simulación financiera y de ruta con shadcn/ui + Framer Motion).
