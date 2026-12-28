import { MOVES } from "../game";
import { play } from "../sound";
import { FIGHTERS, Mascot } from "./Mascot";

export function MovePicker({ value, onChange }: { value?: number; onChange: (move: number) => void }) {
  return (
    <div className="picker" role="group" aria-label="Choose your fighter">
      {MOVES.map((move) => (
        <button
          key={move}
          type="button"
          className={value === move ? "fighter selected" : "fighter"}
          style={{ "--tint": FIGHTERS[move].color } as React.CSSProperties}
          aria-pressed={value === move}
          onClick={() => {
            play("select");
            onChange(move);
          }}
        >
          <Mascot move={move} mood={value === move ? "win" : "idle"} />
          <strong>{FIGHTERS[move].name}</strong>
          <span>{FIGHTERS[move].title}</span>
        </button>
      ))}
    </div>
  );
}
