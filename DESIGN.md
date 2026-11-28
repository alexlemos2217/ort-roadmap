# DESIGN.md — ORT Roadmap Design System

## 1. Visual Theme & Atmosphere
A focused, high-craft studio cockpit inspired by precision engineering tools. Dark neutral Zinc-950 surfaces with hairline borders, calm typographic hierarchy, monospace tabular telemetry, and purposeful color strictly reserved for academic state and dependency flow (amber for prerequisites, emerald/cyan for unlocked downstream courses).

## 2. Color Palette & Roles
- **Obsidian Canvas** (`#09090B`) — Primary application background
- **Studio Surface** (`#111215`) — Navigation bars, sidebars, inspector panels
- **Elevated Card** (`#18181B`) — Course nodes, timeline cards, metric blocks
- **Primary Ink** (`#F4F4F5`) — Headings, course titles, primary values
- **Muted Steel** (`#A1A1AA`) — Metadata, subtitles, secondary labels
- **Hairline Border** (`rgba(255, 255, 255, 0.08)`) — Structural 1px dividers
- **Primary Accent — Emerald** (`#10B981`) — Completed courses, unlocked tree highlight, primary CTAs
- **Prerequisite Highlight — Amber** (`#F59E0B`) — Upstream prerequisite edges, in-progress status, What-If simulation banner
- **Unlocked Flow — Cyan** (`#06B6D4`) — Downstream transitive unlocks in Spotlight mode
- **Violation / Alert — Rose** (`#F43F5E`) — Prerequisite violations, critical path badge

## 3. Typography Rules
- **Sans (`Geist`)**: UI labels, headings (`tracking-tight`), body text. `Inter` is banned.
- **Mono (`Geist Mono`)**: All numerical data (`tabular-nums`), course codes, grades, UYU currency, semesters, weekly hours.
- **No emojis**: Exclusively crisp `lucide-react` vector icons.

## 4. Layout & Motion
- `min-h-[100dvh]` root layout (never `h-screen`).
- Framer Motion spring transitions (`stiffness: 320, damping: 30`) on sheets, modals, and simulation banner, animating only `transform` and `opacity`.
- Spotlight dimming transitions non-related graph nodes to `opacity: 0.2`.
