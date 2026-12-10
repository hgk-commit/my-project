import { Gauges } from "@/components/game/gauges";
import { Badge } from "@/components/ui/badge";
import type { RunState } from "@/lib/game/engine";
import { ROLE_INFO, SITUATIONS_PER_RUN } from "@/lib/game/rules";
import { cn } from "@/lib/utils";

const SHELL_WIDTH = {
  narrow: "max-w-[400px] lg:max-w-xl",
  medium: "max-w-[400px] lg:max-w-3xl",
  wide: "max-w-[400px] lg:max-w-5xl",
  play: "max-w-[400px] lg:max-w-[1400px]",
} as const;

/** Page frame for the participant screens: phone width, wider on large screens. */
export function Shell({ children, width = "narrow" }: { children: React.ReactNode; width?: keyof typeof SHELL_WIDTH }) {
  return (
    <main className={cn("mx-auto flex w-full flex-col gap-3 px-3 pt-4 pb-10 lg:gap-5 lg:px-8 lg:pt-10", SHELL_WIDTH[width])}>
      {children}
    </main>
  );
}

/** Role, progress dots and gauges shown beside the situation. */
export function RunStatus({ run, children }: { run: RunState; children?: React.ReactNode }) {
  const info = ROLE_INFO[run.role];
  const delta = run.resolution ? { da: run.resolution.da, db: run.resolution.db, key: `${run.index}` } : null;
  return (
    <div className="tg-status">
      <div className="flex items-center justify-between">
        <Badge variant="secondary" className="lg:h-7 lg:px-3 lg:text-sm">
          {info.icon} {info.name}
        </Badge>
        <span className="text-sm text-muted-foreground lg:text-base" data-testid="situation-count">
          {run.index + 1} / {SITUATIONS_PER_RUN}
        </span>
      </div>
      <div className="tg-dots" aria-hidden>
        {Array.from({ length: SITUATIONS_PER_RUN }, (_, k) => (
          <i key={k} className={cn(k < run.index && "done", k === run.index && "now")} />
        ))}
      </div>
      <Gauges labels={info.gauges} a={run.a} b={run.b} delta={delta} />
      {children}
    </div>
  );
}
