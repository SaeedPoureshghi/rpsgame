import { zeroAddress, type Address } from "viem";
import { amount, prizeFor, same, short, State, type Game } from "../game";
import { useGames } from "../useGames";
import { Avatar } from "./Avatar";

type Row = { address: Address; wins: number; losses: number; draws: number; won: bigint };

function rank(games: { game: Game }[]): Row[] {
  const rows = new Map<Address, Row>();
  const row = (address: Address) => {
    let found = rows.get(address);
    if (!found) rows.set(address, (found = { address, wins: 0, losses: 0, draws: 0, won: 0n }));
    return found;
  };
  for (const { game } of games) {
    if (game.state !== State.Settled) continue;
    for (const address of [game.creator, game.joiner]) {
      const entry = row(address);
      if (game.winner === zeroAddress) entry.draws++;
      else if (same(game.winner, address)) {
        entry.wins++;
        entry.won += prizeFor(game.stake) - game.stake; // net of the fee
      } else entry.losses++;
    }
  }
  return [...rows.values()].sort((a, b) => b.wins - a.wins || a.losses - b.losses || Number(b.won - a.won));
}

export function Ranks({ player }: { player?: Address }) {
  const { games, loading } = useGames();
  const rows = rank(games).slice(0, 25);

  return (
    <section className="panel">
      <h1 className="title">Hall of fame</h1>
      <p className="muted">Based on the latest 200 battles.</p>
      {loading ? (
        <p className="muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p>No finished battles yet. The crown is up for grabs.</p>
      ) : (
        <ol className="ranks">
          {rows.map((r, i) => (
            <li key={r.address} className={same(r.address, player) ? "me" : ""}>
              <span className="place">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
              <Avatar address={r.address} />
              <strong>{same(r.address, player) ? "You" : short(r.address)}</strong>
              <span className="muted">
                {r.wins}W · {r.losses}L · {r.draws}D
              </span>
              <span className="chip chip-coin">+{amount(r.won)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
