"""
Extrae el plan de estudios de 'Licenciatura en Sistemas — Plan de estudio.xlsm'
leyendo las hojas Grilla, Escolaridad y Plan optimizado con openpyxl,
incluyendo todos los comentarios de celda con las previas del Plan 2019,
y genera data/curriculum.json.
"""

from __future__ import annotations

import datetime
import json
import re
import sys
import unicodedata
from pathlib import Path
from typing import Any

import openpyxl

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
EXCEL_PATH = ROOT / "Licenciatura en Sistemas — Plan de estudio.xlsm"
OUTPUT_PATH = ROOT / "data" / "curriculum.json"


def normalize_text(text: str) -> str:
    """Normaliza texto para matching tolerante a tildes, mayúsculas y espacios."""
    text = text.strip().lower()
    text = unicodedata.normalize("NFD", text)
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    text = re.sub(r"\s+", " ", text)
    return text


def slugify(text: str) -> str:
    norm = normalize_text(text)
    norm = re.sub(r"[^a-z0-9]+", "-", norm).strip("-")
    return norm


# Metadatos canónicos (código corto y alias conocidos de Grilla / Escolaridad / comentarios)
COURSE_CATALOG: list[dict[str, Any]] = [
    # Semestre 1
    {"code": "PROG1", "name": "Programación 1", "aliases": ["programacion 1"]},
    {"code": "FMAT", "name": "Fundamentos de Matemáticas", "aliases": ["fundamentos de matematicas", "fundamentos de matematica"]},
    {"code": "TTEC1", "name": "Taller de Tecnologías 1", "aliases": ["taller de tecnologias 1"]},
    {"code": "ADMG", "name": "Administración General", "aliases": ["administracion general"]},
    # Semestre 2
    {"code": "PROG2", "name": "Programación 2", "aliases": ["programacion 2"]},
    {"code": "LMD", "name": "Lógica y Matemática Discreta", "aliases": ["logica y matematica discreta"]},
    {"code": "FSI", "name": "Fundamentos de Sistemas de Información", "aliases": ["fundamentos de sistemas de informacion"]},
    # Semestre 3
    {"code": "EDA1", "name": "Estructuras de Datos y Algoritmos 1", "aliases": ["estructuras de datos y algoritmos 1", "estructura de datos y algoritmos 1", "algoritmos 1"]},
    {"code": "FIS", "name": "Fundamentos de Ingeniería de Software", "aliases": ["fundamentos de ingenieria de software", "fundamentos de ingenieria"]},
    {"code": "MMPD", "name": "Marketing, Mercados y Productos Digitales", "aliases": ["marketing, mercados y productos digitales"]},
    {"code": "BD1", "name": "Bases de Datos 1", "aliases": ["bases de datos 1", "base de datos 1"]},
    # Semestre 3.5 (Taller)
    {
        "code": "T-AYO",
        "name": "Taller de Visualización de Datos y Storytelling",
        "aliases": [
            "taller de visualizacion de datos y storytelling",
            "taller: materia de administracion y organizaciones",
            "materia de administracion y organizaciones",
        ],
    },
    # Semestre 4
    {"code": "INFRA", "name": "Infraestructura", "aliases": ["infraestructura"]},
    {"code": "DA1", "name": "Diseño de Aplicaciones 1", "aliases": ["diseno de aplicaciones 1", "diseno 1"]},
    {
        "code": "PEA",
        "name": "Probabilidad y Estadística Aplicada",
        "aliases": [
            "probabilidad y estadistica aplicada",
            "portabilidad y estadistica aplicada",  # typo en Grilla G13
            "probabilidad y estadistica",
        ],
    },
    {"code": "BD2", "name": "Bases de Datos 2", "aliases": ["bases de datos 2", "base de datos 2"]},
    # Semestre 4.5 (Taller)
    {
        "code": "T-LNC",
        "name": "Taller: Liderazgo, Negociación y Comunicación",
        "aliases": [
            "taller: materia de liderazgo, negociacion y comunicacion",
            "materia de liderazgo, negociacion y comunicacion",
            "liderazgo, negociacion y comunicacion",
        ],
    },
    # Semestre 5
    {"code": "REDES", "name": "Redes", "aliases": ["redes"]},
    {"code": "MCN", "name": "Métodos Cuantitativos para los Negocios", "aliases": ["metodos cuantitativos para los negocios"]},
    {"code": "ADF", "name": "Análisis y Diseño Funcional", "aliases": ["analisis y diseno funcional"]},
    {"code": "DA2", "name": "Diseño de Aplicaciones 2", "aliases": ["diseno de aplicaciones 2", "diseno 2"]},
    # Semestre 5.5 (Taller)
    {
        "code": "T-SEG",
        "name": "Taller de Seguridad Informática",
        "aliases": ["taller de seguridad informatica", "seguridad informatica"],
    },
    # Semestre 6
    {"code": "PRED", "name": "Programación de Redes", "aliases": ["programacion de redes"]},
    {"code": "ISA1", "name": "Ingeniería de Software Ágil 1", "aliases": ["ingenieria de software agil 1", "ingenieria de software agil"]},
    {
        "code": "SI-ML",
        "name": "Sistemas Inteligentes (Machine Learning)",
        "aliases": [
            "materia de sistemas inteligentes (machine learning)",
            "sistemas inteligentes (machine learning)",
            "sistemas inteligentes",
        ],
    },
    {"code": "BD3", "name": "Bases de Datos 3", "aliases": ["bases de datos 3", "base de datos 3"]},
    {"code": "ELEC1", "name": "Electiva 1", "aliases": ["electiva 1"]},
    # Semestre 7
    {
        "code": "IPS",
        "name": "Ingeniería de Productos de Software",
        "aliases": ["materia de ingenieria de productos de software", "ingenieria de productos de software"],
    },
    {"code": "ARQE", "name": "Arquitecturas Empresariales", "aliases": ["arquitecturas empresariales"]},
    {"code": "FVP", "name": "Finanzas y Valoración de Proyectos", "aliases": ["finanzas y valoracion de proyectos"]},
    {
        "code": "GI-BD",
        "name": "Gestión de la Información (Big Data)",
        "aliases": [
            "materia de gestion de la informacion (big data)",
            "materia de gestion de la informacion",
            "gestion de la informacion (big data)",
            "gestion de la informacion",
        ],
    },
    {"code": "ELEC2", "name": "Electiva 2", "aliases": ["electiva 2"]},
    # Semestre 7.5 (Taller)
    {
        "code": "T-IYE",
        "name": "Taller: Innovación y Emprendedurismo",
        "aliases": [
            "taller: materia de innovacion y emprendedurismo",
            "materia de innovacion y emprendedurismo",
            "innovacion y emprendedurismo",
        ],
    },
    # Semestre 8
    {"code": "ENEG", "name": "Estrategia de Negocios", "aliases": ["estrategia de negocios"]},
    {
        "code": "SSD",
        "name": "Sistemas de Soporte de Decisión",
        "aliases": ["sistemas de soporte de decision", "sistema de soporte de desicion"],  # typo en Grilla E31
    },
    {"code": "ELEC3", "name": "Electiva 3", "aliases": ["electiva 3"]},
    {"code": "PROY", "name": "Proyecto", "aliases": ["proyecto"]},
]

ALIAS_TO_META: dict[str, dict[str, Any]] = {}
for item in COURSE_CATALOG:
    item["id"] = slugify(item["name"])
    for alias in item["aliases"]:
        ALIAS_TO_META[normalize_text(alias)] = item


def resolve_course_meta(raw_name: str) -> dict[str, Any] | None:
    key = normalize_text(raw_name)
    return ALIAS_TO_META.get(key)


SEMESTER_LABEL_MAP = {
    "primer semestre": 1,
    "segundo semestre": 2,
    "tercer semestre": 3,
    "cuarto semestre": 4,
    "quinto semestre": 5,
    "sexto semestre": 6,
    "septimo semestre": 7,
    "octavo semestre": 8,
}


def parse_comment_lines(comment_text: str) -> list[str]:
    """Limpia los metadatos de comentarios de Excel/Google Sheets y devuelve solo el contenido útil."""
    cleaned: list[str] = []
    for raw_line in comment_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if re.fullmatch(r"[=-]{3,}", line):
            continue
        if line.startswith("ID#"):
            continue
        # Encabezado de autor y timestamp: "Alexander Lemos    (2026-07-13 15:29:07)"
        if re.search(r"\(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\)$", line):
            continue
        # Acciones del hilo de comentarios
        if line.startswith("_") and line.endswith("_"):
            continue
        cleaned.append(line)
    return cleaned


def parse_prerequisites_from_comment(comment_text: str) -> tuple[list[dict[str, str]], int | None]:
    """Extrae previas ({courseId, type}) y standingRequired de un comentario de celda."""
    lines = parse_comment_lines(comment_text)
    prerequisites: list[dict[str, str]] = []
    standing_required: int | None = None
    seen_ids: set[str] = set()

    for line in lines:
        norm = normalize_text(line)
        # Detectar requisitos de cantidad de materias (standingRequired)
        standing_match = re.search(r"(?:credito total de\s+)?(\d+)\s+materias", norm)
        if standing_match:
            standing_required = int(standing_match.group(1))
            continue

        # Detectar si exige crédito total explícitamente: ej. "Infraestructura (crédito total)"
        prereq_type = "P"
        if "credito total" in norm or "(t)" in norm:
            prereq_type = "T"

        # Quitar sufijos entre paréntesis referidos al tipo de crédito
        course_part = re.sub(r"\([^)]*cr[eé]dito[^)]*\)", "", line, flags=re.IGNORECASE).strip()
        course_part = re.sub(r"\(\s*[PT]\s*\)$", "", course_part, flags=re.IGNORECASE).strip()

        meta = resolve_course_meta(course_part)
        if meta is None:
            raise ValueError(f"No se pudo resolver la previa '{line}' (limpia: '{course_part}')")

        if meta["id"] not in seen_ids:
            prerequisites.append({"courseId": meta["id"], "type": prereq_type})
            seen_ids.add(meta["id"])

    return prerequisites, standing_required


def extract_grilla(ws: openpyxl.worksheet.worksheet.Worksheet) -> list[dict[str, Any]]:
    """Lee la hoja Grilla (columnas A-K) y extrae orden, semestre, hito, categoría y comentarios."""
    courses: list[dict[str, Any]] = []
    current_semester: float = 0
    current_milestone = "analista"

    for r in range(1, ws.max_row + 1):
        b_val = ws.cell(r, 2).value
        if isinstance(b_val, str):
            b_norm = normalize_text(b_val)

            if "titulo intermedio" in b_norm:
                current_milestone = "licenciado"
                continue

            if b_norm in SEMESTER_LABEL_MAP:
                current_semester = SEMESTER_LABEL_MAP[b_norm]
                # Leer materias en columnas C, E, G, I, K (3, 5, 7, 9, 11)
                for c in (3, 5, 7, 9, 11):
                    cell = ws.cell(r, c)
                    val = cell.value
                    if not isinstance(val, str) or not val.strip():
                        continue
                    meta = resolve_course_meta(val)
                    if meta is None:
                        raise ValueError(f"Materia desconocida en Grilla!{cell.coordinate}: {val!r}")

                    comment_text = cell.comment.text if cell.comment else None
                    prereqs, standing = ([], None)
                    if comment_text:
                        prereqs, standing = parse_prerequisites_from_comment(comment_text)

                    category = "electiva" if meta["code"].startswith("ELEC") else "core"
                    courses.append(
                        {
                            "id": meta["id"],
                            "code": meta["code"],
                            "name": meta["name"],
                            "semester": current_semester,
                            "category": category,
                            "milestone": current_milestone,
                            "prerequisites": prereqs,
                            "standingRequired": standing,
                            "costType": "paga",
                            "_grillaCell": cell.coordinate,
                            "_rawComment": comment_text,
                        }
                    )
                continue

            if b_norm.startswith("taller"):
                taller_sem = current_semester + 0.5
                cell = ws.cell(r, 2)
                meta = resolve_course_meta(b_val)
                if meta is None:
                    raise ValueError(f"Taller desconocido en Grilla!{cell.coordinate}: {b_val!r}")

                comment_text = cell.comment.text if cell.comment else None
                prereqs, standing = ([], None)
                if comment_text:
                    prereqs, standing = parse_prerequisites_from_comment(comment_text)

                courses.append(
                    {
                        "id": meta["id"],
                        "code": meta["code"],
                        "name": meta["name"],
                        "semester": taller_sem,
                        "category": "taller",
                        "milestone": current_milestone,
                        "prerequisites": prereqs,
                        "standingRequired": standing,
                        "costType": "gratuita",
                        "_grillaCell": cell.coordinate,
                        "_rawComment": comment_text,
                    }
                )

    return courses


def extract_escolaridad(ws: openpyxl.worksheet.worksheet.Worksheet) -> dict[str, dict[str, Any]]:
    """Lee la hoja Escolaridad y devuelve un mapa courseId -> {status, grade, completedDate, semester}."""
    records: dict[str, dict[str, Any]] = {}
    current_semester: float | None = None

    for r in range(1, ws.max_row + 1):
        a_val = ws.cell(r, 1).value
        if not isinstance(a_val, str) or not a_val.strip():
            continue

        a_norm = normalize_text(a_val)
        sem_match = re.fullmatch(r"semestre\s+(\d+(?:\.\d+)?)", a_norm)
        if sem_match:
            sem_num = float(sem_match.group(1))
            current_semester = int(sem_num) if sem_num.is_integer() else sem_num
            continue

        if a_norm == "materias":
            continue

        meta = resolve_course_meta(a_val)
        if meta is None:
            raise ValueError(f"Materia desconocida en Escolaridad!A{r}: {a_val!r}")

        salvado = ws.cell(r, 2).value
        nota = ws.cell(r, 3).value
        fecha = ws.cell(r, 4).value

        status = "pendiente"
        grade: int | float | None = None
        completed_date: str | None = None

        if isinstance(salvado, str) and normalize_text(salvado) == "exonerado":
            status = "aprobada_exoneracion"
        elif isinstance(salvado, str) and normalize_text(salvado) == "examen":
            status = "aprobada_examen"
        elif isinstance(nota, str) and normalize_text(nota) == "en curso":
            status = "en_curso"

        if isinstance(nota, (int, float)):
            grade = int(nota) if float(nota).is_integer() else round(float(nota), 2)

        if isinstance(fecha, (datetime.datetime, datetime.date)):
            completed_date = fecha.strftime("%Y-%m-%d")

        records[meta["id"]] = {
            "status": status,
            "grade": grade,
            "completedDate": completed_date,
            "semester": current_semester,
        }

    return records


def extract_budget_defaults(ws_values: openpyxl.worksheet.worksheet.Worksheet, ws_formulas: openpyxl.worksheet.worksheet.Worksheet) -> dict[str, Any]:
    """Extrae los parámetros base de la hoja Plan optimizado."""
    cuota_1 = ws_values["B10"].value
    cuota_2 = ws_values["B11"].value
    meses_facturados = ws_values["B12"].value
    inicio_plan = ws_values["B13"].value
    costo_talleres = ws_values["B14"].value
    ritmo_elegido = ws_values["B5"].value
    horas_activas = ws_values["D14"].value

    # Extraer también las horas de ambos ritmos desde la fórmula CHOOSE(B5, 5, 8.5)
    formula_d14 = str(ws_formulas["D14"].value or "")
    horas_por_ritmo = {"1": 5.0, "2": 8.5}
    choose_match = re.search(r"CHOOSE\([^,]+,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\)", formula_d14, re.IGNORECASE)
    if choose_match:
        horas_por_ritmo = {
            "1": float(choose_match.group(1)),
            "2": float(choose_match.group(2)),
        }

    return {
        "currency": "UYU",
        "cuota1Materia": int(cuota_1),
        "cuota2Materias": int(cuota_2),
        "mesesFacturados": int(meses_facturados),
        "horasSemanalesEstudio": float(horas_activas),
        "horasSemanalesPorRitmo": horas_por_ritmo,
        "ritmoElegido": int(ritmo_elegido),
        "inicioPlan": int(inicio_plan),
        "costoTalleres": int(costo_talleres),
    }


def main() -> None:
    if not EXCEL_PATH.exists():
        raise FileNotFoundError(f"No se encontró el archivo Excel en: {EXCEL_PATH}")

    wb_values = openpyxl.load_workbook(EXCEL_PATH, data_only=True)
    wb_formulas = openpyxl.load_workbook(EXCEL_PATH, data_only=False)

    grilla_courses = extract_grilla(wb_values["Grilla"])
    escolaridad_map = extract_escolaridad(wb_values["Escolaridad"])
    budget_defaults = extract_budget_defaults(wb_values["Plan optimizado"], wb_formulas["Plan optimizado"])

    merged_courses: list[dict[str, Any]] = []
    for c in grilla_courses:
        esc = escolaridad_map.get(c["id"])
        if esc is None:
            raise ValueError(f"La materia '{c['name']}' (Grilla) no figura en Escolaridad.")

        course_obj: dict[str, Any] = {
            "id": c["id"],
            "code": c["code"],
            "name": c["name"],
            "semester": c["semester"],
            "category": c["category"],
            "milestone": c["milestone"],
            "prerequisites": c["prerequisites"],
        }
        if c["standingRequired"] is not None:
            course_obj["standingRequired"] = c["standingRequired"]

        course_obj["status"] = esc["status"]
        if esc["grade"] is not None:
            course_obj["grade"] = esc["grade"]
        if esc["completedDate"] is not None:
            course_obj["completedDate"] = esc["completedDate"]

        course_obj["costType"] = c["costType"]
        merged_courses.append(course_obj)

    # Verificar que no haya materias en Escolaridad que falten en Grilla
    grilla_ids = {c["id"] for c in merged_courses}
    missing_from_grilla = set(escolaridad_map.keys()) - grilla_ids
    if missing_from_grilla:
        raise ValueError(f"Materias en Escolaridad ausentes en Grilla: {missing_from_grilla}")

    payload = {
        "courses": merged_courses,
        "budgetDefaults": budget_defaults,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Reporte de extracción
    comments_count = sum(1 for c in grilla_courses if c["_rawComment"])
    print(f"OK: Generado {OUTPUT_PATH}")
    print(f"Total materias: {len(merged_courses)} | Comentarios de previas extraídos: {comments_count}")
    print(f"Budget defaults: {json.dumps(budget_defaults, ensure_ascii=False)}")


if __name__ == "__main__":
    main()
