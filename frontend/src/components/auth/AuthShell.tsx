import type { ReactNode } from "react";
import { ShieldCheck, Sparkles, Ticket } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  eyebrow: string;
  children: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: Ticket,
    title: "Live Seat Selection",
    desc: "Pick exact rows, Club, Executive, or Recliner seats in real time.",
  },
  {
    icon: Sparkles,
    title: "5-Minute Seat Hold",
    desc: "Your chosen seats stay reserved while you complete checkout.",
  },
  {
    icon: ShieldCheck,
    title: "Instant QR Passes",
    desc: "Manage bookings and cancel eligible tickets anytime.",
  },
];

export function AuthShell({ title, subtitle, eyebrow, children }: AuthShellProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="mx-auto flex w-full flex-1 items-center justify-center py-4 sm:py-8">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 16, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-border bg-card shadow-xl md:grid-cols-[0.95fr_1.05fr]"
      >
        {/* Brand Panel */}
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-zinc-950 p-8 text-white md:flex">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(99,102,241,0.35),transparent_55%),radial-gradient(circle_at_bottom_right,rgba(34,211,238,0.22),transparent_60%)]"
          />

          <div className="relative space-y-6">
           

            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold tracking-[0.2em] text-cyan-300 uppercase">
                {eyebrow}
              </p>
              <h2 className="font-display text-3xl leading-tight font-bold tracking-tight">
                Your front-row pass to live experiences.
              </h2>
            </div>
          </div>

          <ul className="relative space-y-4 border-t border-white/10 pt-6">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, desc }) => (
              <li key={itemTitle} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-cyan-300">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">{itemTitle}</p>
                  <p className="text-xs leading-relaxed text-zinc-400">{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        {/* Form Panel */}
        <div className="flex flex-col justify-center p-6 sm:p-10">
          <div className="mb-6 space-y-1.5">
            <div className="mb-3 inline-flex items-center gap-2 md:hidden">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="font-display text-base font-bold text-foreground">
                Tada
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>

          {children}
        </div>
      </motion.div>
    </div>
  );
}
