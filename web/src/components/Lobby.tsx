import { useState } from "react";
import { zeroAddress, type Address } from "viem";
import { amount, same, short, State, type Game } from "../game";
import { useGames } from "../useGames";
import { Avatar } from "./Avatar";
import { Mascot } from "./Mascot";
import { status } from "./status";

type Entry = { id: bigint; game: Game };

function GameCard({ id, game, player }: Entry & { player?: Address }) {
  const { text, tone } = status(game, player);
  const invitesMe = game.state === State.Open && same(game.invited, player);
  const cta = game.state === State.Open && !same(game.creator, player) ? "Fight!" : "View";
  return (
    <li>
      <a className={`card tone-${tone}`} href={`#/game/${id}`}>
        <Avatar address={game.creator} size={44} />
        <span className="card-main">
          <strong>{same(game.creator, player) ? "Your challenge" : short(game.creator)}</strong>
          <span className="muted">
            Battle #{String(id)} · {invitesMe ? "✉️ invites you" : tone === "open" ? "Open" : text}
          </span>
        </span>
        <span className="chip chip-coin">🪙 {amount(game.stake)}</span>
        <span className="card-cta">{cta}</span>
      </a>
    </li>
  );
}

export function Lobby({ player }: { player?: Address }) {
  const [tab, setTab] = useState<"open" | "mine">("open");
  const { games, loading, failed } = useGames();

  const mine = games.filter(({ game }) => same(game.creator, player) || same(game.joiner, player));
  const open = games.filter(
    ({ game }) =>
      game.state === State.Open &&
      (game.invited === zeroAddress || same(game.invited, player) || same(game.creator, player)),
  );
  const shown = tab === "mine" ? mine : open;

  return (
    <section className="panel">
      <div className="spread">
        <h2 className="title">Join a battle</h2>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "open"} onClick={() => setTab("open")}>
            Open <b>{open.length}</b>
          </button>
          <button role="tab" aria-selected={tab === "mine"} onClick={() => setTab("mine")}>
            My battles <b>{mine.length}</b>
          </button>
        </div>
      </div>

      {failed ? (
        <p className="error">Could not reach the chain. Check your connection; this page keeps retrying.</p>
      ) : loading ? (
        <ul className="cards">
          {[0, 1, 2].map((i) => (
            <li key={i} className="skeleton" />
          ))}
        </ul>
      ) : shown.length === 0 ? (
        <div className="empty">
          <Mascot move={0} size={88} />
          <p>{tab === "open" ? "No one is waiting right now. Start a battle yourself!" : "No battles yet."}</p>
        </div>
      ) : (
        <ul className="cards">
          {shown.map((entry) => (
            <GameCard key={String(entry.id)} {...entry} player={player} />
          ))}
        </ul>
      )}
    </section>
  );
}
