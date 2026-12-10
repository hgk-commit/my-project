export function Brand({ children = "팀장/팀원 체험" }: { children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 font-semibold">
      <span
        aria-hidden
        className="grid size-7 place-items-center rounded-lg bg-primary text-[15px] text-primary-foreground"
      >
        팀
      </span>
      {children}
    </div>
  );
}
