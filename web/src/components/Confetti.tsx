import { useMemo } from "react";

const COLORS = ["#ffd23f", "#ff6b9d", "#4cc9f0", "#7ae582", "#8b7bff"];

export function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        left: `${Math.random() * 100}%`,
        background: COLORS[i % COLORS.length],
        animationDelay: `${Math.random() * 0.8}s`,
        animationDuration: `${2.2 + Math.random() * 1.8}s`,
      })),
    [],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((style, i) => (
        <i key={i} style={style} />
      ))}
    </div>
  );
}
