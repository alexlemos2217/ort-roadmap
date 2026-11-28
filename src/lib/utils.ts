import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { CourseStatus } from "@/domain/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatUYU(amount: number): string {
  return new Intl.NumberFormat("es-UY", {
    style: "currency",
    currency: "UYU",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export const STATUS_LABELS: Record<CourseStatus, string> = {
  aprobada_exoneracion: "Exonerada",
  aprobada_examen: "Aprobada (Examen)",
  en_curso: "En curso",
  pendiente: "Pendiente",
};

export const STATUS_SHORT_LABELS: Record<CourseStatus, string> = {
  aprobada_exoneracion: "Exonerada",
  aprobada_examen: "Examen",
  en_curso: "En curso",
  pendiente: "Pendiente",
};
