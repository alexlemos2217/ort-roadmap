"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 disabled:pointer-events-none disabled:opacity-45 active:translate-y-[1px] cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-emerald-500 text-zinc-950 hover:bg-emerald-400 font-semibold",
        secondary:
          "bg-zinc-800/90 text-zinc-100 hover:bg-zinc-700/90 border border-white/10",
        outline:
          "border border-white/10 bg-transparent text-zinc-200 hover:bg-white/[0.06] hover:text-white",
        ghost:
          "bg-transparent text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100",
        amber:
          "bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25",
        danger:
          "bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-3.5 text-sm",
        lg: "h-10 px-4 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium border",
  {
    variants: {
      variant: {
        neutral: "bg-zinc-800/80 text-zinc-300 border-white/10",
        emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
        amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
        cyan: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
        rose: "bg-rose-500/15 text-rose-300 border-rose-500/30",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue: string;
  helperText?: string;
  onChange: (value: number) => void;
}

export function RangeSlider({
  label,
  value,
  min,
  max,
  step = 1,
  displayValue,
  helperText,
  onChange,
}: SliderProps) {
  const percent = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-zinc-300">{label}</label>
        <span className="font-mono text-xs font-semibold tabular-nums text-emerald-300">
          {displayValue}
        </span>
      </div>
      <div className="relative flex items-center">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-zinc-800 accent-emerald-400"
          style={{
            background: `linear-gradient(to right, #10b981 0%, #10b981 ${percent}%, #27272a ${percent}%, #27272a 100%)`,
          }}
        />
      </div>
      {helperText && (
        <p className="text-[11px] text-zinc-500 leading-relaxed">{helperText}</p>
      )}
    </div>
  );
}

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-zinc-900/60 p-3 text-left transition-colors hover:bg-zinc-900 cursor-pointer"
    >
      <div className="space-y-0.5">
        <div className="text-xs font-medium text-zinc-200">{label}</div>
        {description && (
          <div className="text-[11px] text-zinc-500">{description}</div>
        )}
      </div>
      <div
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200",
          checked ? "bg-emerald-500" : "bg-zinc-700"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-zinc-950 transition-transform duration-200",
            checked ? "translate-x-4" : "translate-x-0"
          )}
        />
      </div>
    </button>
  );
}
