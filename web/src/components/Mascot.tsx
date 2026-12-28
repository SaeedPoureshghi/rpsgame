/** The three fighters. All artwork is original inline SVG, so there are no image assets to load. */

export const FIGHTERS = [
  { name: "Mystery", title: "Hidden fighter", color: "#8b7bff" },
  { name: "Rocky", title: "Rock", color: "#4cc9f0" },
  { name: "Papyra", title: "Paper", color: "#7ae582" },
  { name: "Snips", title: "Scissors", color: "#ff6b9d" },
] as const;

export type Mood = "idle" | "win" | "lose";

const INK = "#1b1033";

function Face({ x, y, mood }: { x: number; y: number; mood: Mood }) {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none">
      {mood === "lose" ? (
        <>
          <path d={`M${x - 20} ${y - 6}l10 10m0 -10l-10 10`} />
          <path d={`M${x + 10} ${y - 6}l10 10m0 -10l-10 10`} />
          <path d={`M${x - 11} ${y + 22}q11 -10 22 0`} />
        </>
      ) : (
        <>
          <g className="mascot-eyes">
            <circle cx={x - 15} cy={y} r="7" fill={INK} stroke="none" />
            <circle cx={x + 15} cy={y} r="7" fill={INK} stroke="none" />
            <circle cx={x - 13} cy={y - 3} r="2.5" fill="#fff" stroke="none" />
            <circle cx={x + 17} cy={y - 3} r="2.5" fill="#fff" stroke="none" />
          </g>
          {mood === "win" ? (
            <path d={`M${x - 14} ${y + 13}q14 20 28 0z`} fill={INK} />
          ) : (
            <path d={`M${x - 10} ${y + 15}q10 9 20 0`} />
          )}
        </>
      )}
    </g>
  );
}

function Body({ move, mood }: { move: number; mood: Mood }) {
  switch (move) {
    case 1:
      return (
        <>
          <path
            d="M22 84 30 46 54 24 88 20 106 38 112 76 96 104 56 110 30 102Z"
            fill="#aab4d4"
            stroke={INK}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path d="M34 50 54 32 80 28" stroke="#d6ddf2" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M42 52l20 8m40 -8l-20 8" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <Face x={72} y={70} mood={mood} />
        </>
      );
    case 2:
      return (
        <>
          <path
            d="M30 14H82L104 36V112Q104 116 100 116H30Q26 116 26 112V18Q26 14 30 14Z"
            fill="#fffaf0"
            stroke={INK}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path d="M82 14V36H104Z" fill="#cfe9ff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M40 34h28M40 46h44M40 96h50M40 106h34" stroke="#b9c3e6" strokeWidth="4" strokeLinecap="round" />
          <circle cx="42" cy="84" r="5" fill="#ff9fb8" />
          <circle cx="88" cy="84" r="5" fill="#ff9fb8" />
          <Face x={65} y={70} mood={mood} />
        </>
      );
    case 3:
      return (
        <>
          <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
            <path d="M30 12 76 70 62 82 22 20Z" fill="#dfe7ff" />
            <path d="M98 12 52 70 66 82 106 20Z" fill="#c3cdf0" />
          </g>
          <g fill="none" stroke={INK} strokeWidth="18">
            <circle cx="36" cy="96" r="15" />
            <circle cx="92" cy="96" r="15" />
          </g>
          <g fill="none" stroke="#ff6b9d" strokeWidth="9">
            <circle cx="36" cy="96" r="15" />
            <circle cx="92" cy="96" r="15" />
          </g>
          <circle cx="64" cy="66" r="31" fill="#ffd0dd" stroke={INK} strokeWidth="5" />
          <Face x={64} y={61} mood={mood} />
        </>
      );
    default:
      return (
        <>
          <rect x="22" y="24" width="84" height="88" rx="18" fill="#6c5ce7" stroke={INK} strokeWidth="5" />
          <path d="M22 50H106" stroke={INK} strokeWidth="5" />
          <text x="64" y="98" textAnchor="middle" fontSize="50" fontWeight="700" fill="#ffd23f">
            ?
          </text>
        </>
      );
  }
}

export function Mascot({ move, mood = "idle", size = 96 }: { move: number; mood?: Mood; size?: number }) {
  return (
    <svg
      className={`mascot mascot-${mood}`}
      viewBox="0 0 128 128"
      width={size}
      height={size}
      role="img"
      aria-label={FIGHTERS[move].title}
    >
      <Body move={move} mood={mood} />
    </svg>
  );
}
