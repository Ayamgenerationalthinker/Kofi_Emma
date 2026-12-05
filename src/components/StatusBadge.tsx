import { Lock, CheckCircle2, RotateCcw, Circle, PlayCircle } from "lucide-react";
import type { ProgressStatus } from "../lib/types";

const CONFIG: Record<ProgressStatus, { label: string; icon: React.ReactNode; className: string }> = {
  LOCKED: { label: "Locked", icon: <Lock className="h-3.5 w-3.5" />, className: "bg-charcoal-800/60 text-parchment/40" },
  AVAILABLE: { label: "Available", icon: <Circle className="h-3.5 w-3.5" />, className: "bg-parchment/10 text-parchment/85" },
  IN_PROGRESS: { label: "In Progress", icon: <PlayCircle className="h-3.5 w-3.5" />, className: "bg-ember-500/15 text-ember-400" },
  REPEAT: { label: "Repeat", icon: <RotateCcw className="h-3.5 w-3.5" />, className: "bg-amber-500/15 text-amber-300" },
  MASTERED: { label: "Mastered", icon: <CheckCircle2 className="h-3.5 w-3.5" />, className: "bg-gold-500/20 text-gold-300" },
};

// Section 47: mastery is never signalled by color alone — every badge pairs
// an icon and an explicit text label with the color.
export function StatusBadge({ status }: { status: ProgressStatus }) {
  const cfg = CONFIG[status] ?? CONFIG.LOCKED;
  return (
    <span className={`inline-flex items-center gap-1.5 shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${cfg.className}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}
