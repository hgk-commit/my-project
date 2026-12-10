import { cn } from "@/lib/utils";

type Props = {
  labels: readonly [string, string];
  a: number;
  b: number;
  /** last change; a new `deltaKey` replays the floating number */
  delta?: { da: number; db: number; key: string } | null;
};

function Delta({ value, id }: { value: number; id: string }) {
  if (!value) return null;
  return (
    <span key={id} aria-hidden className={cn("tg-delta", value > 0 ? "up" : "down")}>
      {value > 0 ? `+${value}` : value}
    </span>
  );
}

export function Gauges({ labels, a, b, delta }: Props) {
  return (
    <div className="tg-gauges">
      {([
        ["a", labels[0], a, delta?.da ?? 0],
        ["b", labels[1], b, delta?.db ?? 0],
      ] as const).map(([side, label, value, change]) => (
        <div key={side} className={cn("tg-gauge", side)}>
          <div className="tg-gauge-label">
            <span>{label}</span>
            <b data-testid={`gauge-${side}`}>{value}</b>
          </div>
          <div
            className="tg-track"
            role="meter"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={value}
          >
            <div className="tg-fill" style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
          </div>
          {delta ? <Delta value={change} id={`${delta.key}-${side}`} /> : null}
        </div>
      ))}
    </div>
  );
}
