"""
Valida data/curriculum.json:
- Integridad de esquema y tipos enumerados
- Unicidad de IDs y códigos
- Sin referencias rotas en prerequisites
- Sin ciclos ni auto-dependencias en el grafo de previas (DAG)
- Consistencia de semestres (toda previa debe pertenecer a un semestre anterior)
- Validez de budgetDefaults
"""

from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "curriculum.json"

VALID_CATEGORIES = {"core", "taller", "electiva"}
VALID_MILESTONES = {"analista", "licenciado"}
VALID_STATUSES = {"aprobada_exoneracion", "aprobada_examen", "en_curso", "pendiente"}
VALID_COST_TYPES = {"paga", "gratuita"}
VALID_PREREQ_TYPES = {"P", "T"}


def validate() -> int:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    errors: list[str] = []
    warnings: list[str] = []

    courses = data.get("courses")
    budget = data.get("budgetDefaults")

    if not isinstance(courses, list) or not courses:
        errors.append("'courses' debe ser un array no vacío.")
        courses = []

    if not isinstance(budget, dict):
        errors.append("'budgetDefaults' debe ser un objeto.")
    else:
        for req_key in ("cuota1Materia", "cuota2Materias", "mesesFacturados", "horasSemanalesEstudio"):
            val = budget.get(req_key)
            if not isinstance(val, (int, float)) or val <= 0:
                errors.append(f"budgetDefaults.{req_key} inválido: {val!r}")

    by_id: dict[str, dict] = {}
    seen_codes: set[str] = set()

    for idx, c in enumerate(courses):
        cid = c.get("id")
        code = c.get("code")
        name = c.get("name")

        if not cid or not isinstance(cid, str):
            errors.append(f"Curso #{idx}: 'id' faltante o inválido.")
            continue
        if cid in by_id:
            errors.append(f"ID duplicado: {cid}")
        by_id[cid] = c

        if not code or not isinstance(code, str):
            errors.append(f"Curso {cid}: 'code' faltante o inválido.")
        elif code in seen_codes:
            errors.append(f"Código duplicado: {code}")
        else:
            seen_codes.add(code)

        if not name or not isinstance(name, str):
            errors.append(f"Curso {cid}: 'name' faltante o inválido.")

        if c.get("category") not in VALID_CATEGORIES:
            errors.append(f"Curso {cid}: category inválida ({c.get('category')!r}).")
        if c.get("milestone") not in VALID_MILESTONES:
            errors.append(f"Curso {cid}: milestone inválido ({c.get('milestone')!r}).")
        if c.get("status") not in VALID_STATUSES:
            errors.append(f"Curso {cid}: status inválido ({c.get('status')!r}).")
        if c.get("costType") not in VALID_COST_TYPES:
            errors.append(f"Curso {cid}: costType inválido ({c.get('costType')!r}).")

        if not isinstance(c.get("prerequisites"), list):
            errors.append(f"Curso {cid}: 'prerequisites' debe ser un array.")

        if "standingRequired" in c:
            sr = c["standingRequired"]
            if not isinstance(sr, int) or sr <= 0:
                errors.append(f"Curso {cid}: standingRequired inválido ({sr!r}).")

    # Validar referencias y construir grafo (previa -> curso dependiente)
    adj: dict[str, list[str]] = {cid: [] for cid in by_id}
    in_degree: dict[str, int] = {cid: 0 for cid in by_id}

    for cid, c in by_id.items():
        for p in c.get("prerequisites", []):
            pid = p.get("courseId")
            ptype = p.get("type")
            if ptype not in VALID_PREREQ_TYPES:
                errors.append(f"Curso {cid}: tipo de previa inválido ({ptype!r}) para {pid!r}.")
            if pid not in by_id:
                errors.append(f"ID roto en previas de '{cid}': '{pid}' no existe.")
                continue
            if pid == cid:
                errors.append(f"Auto-dependencia detectada en '{cid}'.")
                continue

            # Verificar orden de semestres
            if by_id[pid]["semester"] >= c["semester"]:
                warnings.append(
                    f"Previa '{pid}' (sem {by_id[pid]['semester']}) no es de un semestre anterior a '{cid}' (sem {c['semester']})."
                )

            adj[pid].append(cid)
            in_degree[cid] += 1

    # Detección de ciclos con Kahn (orden topológico)
    queue = deque([cid for cid, deg in in_degree.items() if deg == 0])
    visited = 0
    while queue:
        node = queue.popleft()
        visited += 1
        for nxt in adj[node]:
            in_degree[nxt] -= 1
            if in_degree[nxt] == 0:
                queue.append(nxt)

    if visited != len(by_id):
        cycle_nodes = [cid for cid, deg in in_degree.items() if deg > 0]
        errors.append(f"Ciclo detectado en el grafo de previas involucrando: {cycle_nodes}")

    print("=== VALIDACIÓN DE data/curriculum.json ===")
    print(f"Materias totales: {len(by_id)}")
    print(f"Aristas de previas: {sum(len(c['prerequisites']) for c in courses)}")
    print(f"Materias con standingRequired: {sum(1 for c in courses if 'standingRequired' in c)}")
    print(f"Orden topológico válido (sin ciclos): {'SÍ' if visited == len(by_id) else 'NO'}")
    print(f"Errores: {len(errors)} | Advertencias: {len(warnings)}")

    for w in warnings:
        print(f"  [WARN] {w}")
    for e in errors:
        print(f"  [ERROR] {e}")

    if not errors:
        print("\n=== TABLA RESUMEN ===")
        for c in courses:
            prereq_str = ", ".join(
                f"{by_id[p['courseId']]['name']} ({p['type']})" for p in c["prerequisites"]
            ) or "—"
            standing_str = f"{c['standingRequired']} mat." if "standingRequired" in c else "—"
            grade_str = str(c["grade"]) if "grade" in c else "—"
            print(
                f"Sem {c['semester']} | {c['code']:<6} | {c['name']:<48} | "
                f"{c['milestone']:<10} | {c['status']:<20} | Nota:{grade_str:<3} | "
                f"Previas: {prereq_str} | Standing: {standing_str}"
            )

    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(validate())
