export function Brand({ children = "팀장/팀원 체험" }: { children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 font-heading text-lg">
      <span
        aria-hidden
        className="grid size-8 place-items-center rounded-full bg-secondary text-[18px] shadow-[0_3px_0_var(--border)]"
      >
        🐣
      </span>
      {children}
    </div>
  );
}
