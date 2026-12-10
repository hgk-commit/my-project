import { cn } from "@/lib/utils";
import type { Actor } from "@/lib/game/types";

type Props = {
  actors: readonly Actor[];
  sfx: string;
  /** after a choice: actors pop in and the camera punches */
  reacted?: boolean;
  /** emoji that bursts out of the scene after a choice */
  burst?: string;
};

const BURST = Array.from({ length: 10 }, (_, k) => {
  const angle = (k / 10) * Math.PI * 2;
  const distance = 70 + ((k * 37) % 40);
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance * 0.6, delay: k * 20 };
});

export function ComicScene({ actors, sfx, reacted = false, burst }: Props) {
  return (
    <div className={cn("tg-scene", reacted && "swap punch")} aria-hidden>
      <div className="tg-wall">
        <span>🪴</span>
        <span>🗂️</span>
        <span>🖥️</span>
      </div>
      {actors.map(([emoji, x, y, anim, size], k) => (
        <span
          key={`${emoji}-${k}`}
          className="tg-actor"
          style={{
            left: `${x}%`,
            bottom: `calc(${y}px * var(--actor-scale, 1))`,
            fontSize: `calc(${size}px * var(--actor-scale, 1))`,
            animationDelay: `${k * 90}ms`,
          }}
        >
          <span className={`a-${anim}`}>{emoji}</span>
        </span>
      ))}
      {sfx ? <span className="tg-sfx">{sfx}</span> : null}
      {reacted && burst ? (
        <div className="tg-burst">
          {BURST.map((point, k) => (
            <i
              key={k}
              style={
                {
                  "--x": `${point.x}px`,
                  "--y": `${point.y}px`,
                  animationDelay: `${point.delay}ms`,
                } as React.CSSProperties
              }
            >
              {burst}
            </i>
          ))}
        </div>
      ) : null}
    </div>
  );
}
