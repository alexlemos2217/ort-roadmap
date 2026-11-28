# ORT Roadmap

Aplicación web para planificar la cursada, simular presupuestos y gestionar el estudio diario de la Licenciatura en Sistemas (Plan 2019 — Universidad ORT Uruguay). Combina un grafo interactivo de previas con motor de ruta automática y un workspace por materia en curso conectado a Gemini para practicar sobre PDFs propios.

---

## El problema

Cuando empecé a llevar el seguimiento de la Licenciatura en Sistemas en una planilla de Excel, el mantenimiento se volvió incómodo muy rápido. Cruzar a mano qué previas exigen crédito parcial (`P`) frente a crédito total (`T`), controlar el standing acumulado de 9, 12 o 16 materias y detectar qué materias son cuello de botella para no atrasar el egreso termina siendo propenso a errores.

A eso se suman dos problemas cotidianos que una planilla estática no resuelve bien:
- Evaluar escenarios financieros reales (cuánto cambia el costo total y la fecha de título intermedio si paso de 1 a 2 o 3 materias por semestre, aplico una beca o sumo un porcentaje de reajuste anual).
- Estudiar durante el semestre con PDFs sueltos de teóricos, prácticos y parciales viejos, calculando a mano cuántos puntos faltan para ganar o exonerar cada materia y qué unidades quedaron sin repasar.

---

## Qué hace la app

### Planificación curricular y financiera
- **Extracción de datos desde Excel:** scripts en Python (`scripts/extract_curriculum.py` y `scripts/validate_curriculum.py`) que leen la planilla original con `openpyxl`, extraen los comentarios de previas y validan que el grafo no tenga ciclos ni referencias rotas antes de generar `data/curriculum.json` (37 materias).
- **Mapa de Previas:** grafo interactivo armado con React Flow y layout automático por columnas de semestre (1 al 8 + carriles de talleres de receso) usando ELKjs, con una línea vertical que marca el hito de Título Intermedio (Analista de Sistemas).
- **Efecto Spotlight y Camino Crítico:** al pasar el cursor o hacer clic en una materia, el resto del grafo se atenúa al 20% mientras se animan las aristas de sus previas hacia atrás (ámbar) y todo el árbol de materias que desbloquea hacia adelante (cian). Incluye resaltado de Camino Crítico, buscador rápido (`Ctrl+K`) e Inspector lateral para editar estado, nota, fecha y link a apuntes.
- **Mejor Ruta automática:** calcula una secuencia semestre a semestre (`2027.1`, `2027.2`, etc.) para ritmos de 1 a 4 materias pagas por semestre, priorizando materias críticas y de mayor impacto dominó, y ubicando los talleres gratuitos en recesos de verano. Permite fijar materias manualmente en otro período y muestra alertas inmediatas si se viola una previa o el requisito de standing.
- **Simulador & Presupuesto:** controles deslizantes para ritmo (1 a 4), porcentaje de beca, porcentaje de reajuste anual compuesto y talleres de verano. Calcula en tiempo real fechas estimadas de Analista y Licenciado, cuota mensual en UYU, costo anual (12 cuotas), reserva semanal, costo total proyectado y horas semanales de estudio independiente.
- **Modo Simulación (What-If):** clona el estado actual en un snapshot temporal con un banner superior para probar cambios de materias, ritmo o beca y luego elegir entre **Descartar** o **Aplicar cambios**.

### Estudio Activo (Workspace por materia en curso)
Cada materia marcada `en_curso` tiene su propio espacio de trabajo con dos pestañas:

**Panel Diario:**
- **Calculadora de Exoneración (modelo ORT):** carga de parciales, obligatorios y ejercicios con puntaje máximo, mínimo requerido y puntaje obtenido (más plantilla rápida ORT). Calcula acumulado, cumplimiento de mínimos y puntos exactos faltantes para ganar (60% por defecto) y exonerar (86% por defecto), con porcentajes editables por materia.
- **Semáforo de Temario:** carga individual o pegado masivo (un tema por línea), niveles de dominio (`pendiente`, `flojo`, `bien`, `dominado`) y bloque superior de sugerencias para repasar hoy priorizando temas flojos o con más de 7 días sin repaso.
- **Timer de Deep Work / Pomodoro:** modos `25/5`, `50/10` y libre vinculados a la materia y al tema elegido. Al guardar una sesión actualiza la fecha de último repaso del tema y la barra de progreso semanal contra la meta de horas.
- **Radar de Entregas y Parciales:** lista ordenada por fecha límite con cuenta regresiva en días y subtareas marcables por entrega.

**Estudiar con IA (`gemini-2.5-flash`):**
- **Biblioteca de PDFs:** carga de teóricos, prácticos y parciales viejos por materia; el texto se extrae página por página en el servidor (`unpdf`) y se persiste en IndexedDB para no ocupar `localStorage`.
- **Simulacros de Parcial y Banco de Errores:** genera 5, 10 o 15 preguntas (Multiple Choice, Verdadero/Falso o Mixto) a partir de los PDFs seleccionados, con corrección inmediata y explicación paso a paso citada. Cada error se guarda automáticamente en "Mis Errores" y el botón **Practicar solo mis errores** genera variaciones nuevas sobre esos conceptos.
- **Flashcards SM-2:** genera 15 flashcards clave desde los PDFs y permite repasarlas con atajos de teclado (`Espacio` para dar vuelta, `1` Difícil, `2` Bien, `3` Fácil) programando el próximo intervalo con el algoritmo SM-2.
- **Chat con apuntes:** panel lateral para pegar ejercicios o hacer consultas sobre los PDFs seleccionados, citando documento y página fuente.

---

## Decisiones técnicas y arquitectura

### Stack principal (`package.json`)
- **Framework y lenguaje:** Next.js `^15.3.0` (App Router), React `^19.1.0`, TypeScript `^5.8.2` (strict).
- **Estilos y animación:** Tailwind CSS `^4.1.0`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, Framer Motion `^12.6.0`.
- **Grafo y layout:** `@xyflow/react` `^12.6.0` y `elkjs` `^0.10.0`.
- **Estado y almacenamiento:** Zustand `^5.0.3` (middleware `persist` en `localStorage`) + wrapper nativo de IndexedDB (`src/lib/pdfDb.ts`).
- **IA y procesamiento de PDFs:** `@google/genai` `^3.6.1` (`gemini-2.5-flash`) y `unpdf` `^2.2.3`.
- **Testing:** Vitest `^3.1.1` (28 tests unitarios en 4 suites).

### Separación de capas y persistencia
- **Dominio puro en `src/domain/`:** `graphEngine.ts`, `budgetEngine.ts`, `studyEngine.ts` y `spacedRepetition.ts` no importan React, Next.js ni APIs del navegador. Toda la lógica de elegibilidad, camino crítico, impacto dominó, cálculo de cuotas con reajuste compuesto, exoneración ORT y algoritmo SM-2 está aislada en funciones determinísticas cubiertas por tests en `src/domain/__tests__/`.
- **Almacenamiento híbrido (`localStorage` + `IndexedDB`):** el estado liviano (progreso de materias, pins de ruta, configuración financiera, historial de sesiones, errores y flashcards) se guarda en `localStorage` vía Zustand para no depender de un backend con base de datos. El texto extraído de los PDFs se guarda en `IndexedDB` (`ort-roadmap-pdfs-v1`) indexado por `courseId` para evitar el límite de 5 MB de `localStorage`.
- **Integración con Gemini en Route Handlers (`src/app/api/study/*`):** la clave `GEMINI_API_KEY` nunca se expone al cliente. Las rutas `/api/study/quiz` y `/api/study/flashcards` usan `responseMimeType: "application/json"` junto con `responseSchema` en `@google/genai` para forzar respuestas tipadas y parseables sin heurísticas frágiles sobre texto libre. `/api/study/extract-pdf` extrae el texto etiquetado por página (`[Página N]`) y `/api/study/chat` inyecta los documentos activos como contexto de sistema.

### Flujo principal

```mermaid
flowchart LR
  Excel["Planilla Excel (.xlsm)"] --> Py["scripts/extract_curriculum.py"]
  Py --> JSON["data/curriculum.json"]
  JSON --> Store["Zustand Store (localStorage)"]
  Store --> Domain["src/domain/ (graph, budget, study, SM-2)"]
  Domain --> UI["Next.js App Router UI (React Flow + Views)"]
  PDF["PDFs del estudiante"] --> Extract["/api/study/extract-pdf (unpdf)"]
  Extract --> IDB["IndexedDB (pdfDb.ts)"]
  IDB --> GeminiRoutes["/api/study/quiz | flashcards | chat"]
  GeminiRoutes --> Gemini["Gemini API (gemini-2.5-flash)"]
  Gemini --> UI
```

---

## Cómo correrlo en local

### Requisitos
- Node.js 20 o superior (probado con Node 26 y npm 11).
- Una API key de Google AI Studio para las funciones de **Estudiar con IA** (el resto de la app funciona 100% offline sin API key).

### Pasos

1. Instalar dependencias:
   ```bash
   npm install
   ```

2. Crear un archivo `.env.local` en la raíz del proyecto con tu clave de Gemini:
   ```env
   GEMINI_API_KEY=tu_api_key_aqui
   ```

3. Iniciar el servidor de desarrollo:
   ```bash
   npm run dev
   ```
   Abrir [http://localhost:3000](http://localhost:3000).

### Scripts útiles
```bash
npm test            # Ejecuta la suite unitaria en Vitest (28 tests)
npm run test:watch  # Vitest en modo watch
npm run typecheck   # Verificación estricta de tipos (tsc --noEmit)
npm run build       # Build de producción de Next.js
```

---

## Capturas

<!-- Reemplazar con capturas reales en ./docs/ -->

![Mapa de Previas con efecto Spotlight](./docs/preview-grafo.png)

<!--
![Mejor Ruta por semestre](./docs/preview-ruta.png)
![Simulador y Presupuesto](./docs/preview-presupuesto.png)
![Workspace de Estudio Activo e IA](./docs/preview-estudio-ia.png)
-->
