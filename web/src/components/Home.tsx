import type { Address } from "viem";
import { Lobby } from "./Lobby";
import { Mascot } from "./Mascot";

/** Both ways in are on one screen: create a battle, or pick one from the list below. */
export function Home({ player }: { player?: Address }) {
  return (
    <>
      <section className="hero">
        <div className="hero-fighters" aria-hidden="true">
          <Mascot move={1} size={72} />
          <Mascot move={2} mood="win" size={88} />
          <Mascot move={3} size={72} />
        </div>
        <h1>
          Rock. Paper. <em>Loot.</em>
        </h1>
        <p>Winner takes 95% of the pot. Draws and cancellations are free.</p>
        <a className="btn btn-primary btn-big" href="#/create">
          ⚔️ Create a battle
        </a>
      </section>

      <Lobby player={player} />

      <section className="how">
        {[
          ["🤫", "Sealed", "The creator's choice stays hidden until the showdown."],
          ["⚔️", "Equal stakes", "Both players put in the same amount of tBNB."],
          ["💰", "5% fee", "Taken from the pot only when someone wins."],
        ].map(([icon, title, text]) => (
          <article key={title}>
            <span>{icon}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>
    </>
  );
}
