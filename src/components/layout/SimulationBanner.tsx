"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FlaskConical, Check, Undo2 } from "lucide-react";
import { useRoadmapStore } from "@/store/useRoadmapStore";
import { Button } from "@/components/ui/primitives";

export function SimulationBanner() {
  const isSimulating = useRoadmapStore((s) => s.isSimulating);
  const discardSimulation = useRoadmapStore((s) => s.discardSimulation);
  const applySimulation = useRoadmapStore((s) => s.applySimulation);

  return (
    <AnimatePresence initial={false}>
      {isSimulating && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ type: "spring", stiffness: 320, damping: 28 }}
          className="border-b border-amber-500/25 bg-amber-500/[0.08] px-4 py-2 backdrop-blur-md"
        >
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-amber-200">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/20 text-amber-300">
                <FlaskConical className="h-3.5 w-3.5" />
              </span>
              <span className="font-semibold text-amber-100">
                Modo Simulación (What-If) activo
              </span>
              <span className="hidden text-amber-200/75 sm:inline">
                Probá cambios de materias, notas, ritmo o beca sin alterar tu
                escolaridad real hasta confirmar.
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={discardSimulation}
                className="border-amber-500/30 text-amber-200 hover:bg-amber-500/15 hover:text-amber-100"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Descartar
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={applySimulation}
              >
                <Check className="h-3.5 w-3.5" />
                Aplicar cambios
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
