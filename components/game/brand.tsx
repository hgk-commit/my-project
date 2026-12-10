import { cn } from "@/lib/utils";

export function Brand({ children = "팀장/팀원 체험", className }: { children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2 font-heading text-lg", className)}>
      <span
        aria-hidden
        className="grid size-[1.8em] place-items-center rounded-full bg-secondary text-[1em] shadow-[0_3px_0_var(--border)]"
      >
        🐣
      </span>
      {children}
    </div>
  );
}
