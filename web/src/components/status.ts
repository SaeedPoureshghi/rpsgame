import { zeroAddress, type Address } from "viem";
import { same, short, State, type Game } from "../game";

export type Tone = "open" | "action" | "wait" | "win" | "lose" | "neutral";

export function status(game: Game, player?: Address, now = Date.now() / 1000): { text: string; tone: Tone } {
  const mine = same(game.creator, player) || same(game.joiner, player);
  switch (game.state) {
    case State.Open:
      return { text: "Waiting for a challenger", tone: "open" };
    case State.Joined:
      if (now > Number(game.revealDeadline)) {
        return same(game.joiner, player)
          ? { text: "Claim your win!", tone: "action" }
          : { text: "Reveal time ran out", tone: same(game.creator, player) ? "lose" : "neutral" };
      }
      return same(game.creator, player)
        ? { text: "Your turn to reveal!", tone: "action" }
        : { text: "Waiting for the reveal", tone: "wait" };
    case State.Cancelled:
      return { text: "Cancelled", tone: "neutral" };
    case State.Settled:
      if (game.winner === zeroAddress) return { text: "Draw", tone: "neutral" };
      if (!mine) return { text: `${short(game.winner)} won`, tone: "neutral" };
      return same(game.winner, player) ? { text: "Victory", tone: "win" } : { text: "Defeat", tone: "lose" };
    default:
      return { text: "Not found", tone: "neutral" };
  }
}
