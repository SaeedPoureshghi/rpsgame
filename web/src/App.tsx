import { useEffect, useState } from "react";
import type { Address } from "viem";
import { useConnection } from "wagmi";
import { chain, contractAddress } from "./config";
import { CreateForm } from "./components/CreateForm";
import { GameView } from "./components/GameView";
import { Home } from "./components/Home";
import { Mascot } from "./components/Mascot";
import { Ranks } from "./components/Ranks";
import { status } from "./components/status";
import { Toasts } from "./components/Toasts";
import { Treasure, WalletArea } from "./components/Wallet";
import { isMuted, setMuted } from "./sound";
import { useGames } from "./useGames";

function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const onChange = () => {
      setHash(location.hash);
      scrollTo(0, 0);
    };
    addEventListener("hashchange", onChange);
    return () => removeEventListener("hashchange", onChange);
  }, []);
  return hash.replace(/^#/, "") || "/";
}

/** Nudges the player back to any battle that is waiting on them, so nobody forfeits by forgetting. */
function Alerts({ player, route }: { player: Address; route: string }) {
  const { games } = useGames();
  const urgent = games.filter(({ id, game }) => route !== `/game/${id}` && status(game, player).tone === "action");
  return urgent.slice(0, 3).map(({ id, game }) => (
    <a key={String(id)} className="alert" href={`#/game/${id}`}>
      🔔 Battle #{String(id)}: {status(game, player).text} <span>Go →</span>
    </a>
  ));
}

function SoundToggle() {
  const [muted, set] = useState(isMuted);
  return (
    <button
      className="icon-button"
      aria-label={muted ? "Turn sound on" : "Turn sound off"}
      onClick={() => {
        setMuted(!muted);
        set(!muted);
      }}
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}

export function App() {
  const route = useRoute();
  const { address, chainId } = useConnection();
  const player = address && chainId === chain.id ? address : undefined;
  const gameId = /^\/game\/(\d+)$/.exec(route)?.[1];
  const path = route.split("?")[0];

  return (
    <>
      <header className="topbar">
        <a className="logo" href="#/">
          <Mascot move={1} size={34} />
          <span>
            RPS<em>Arena</em>
          </span>
        </a>
        <nav>
          {[
            ["/", "🏟️", "Arena"],
            ["/create", "⚔️", "Create"],
            ["/ranks", "🏆", "Ranks"],
          ].map(([to, icon, label]) => (
            <a key={to} href={`#${to}`} aria-current={path === to ? "page" : undefined}>
              <span aria-hidden="true">{icon}</span> {label}
            </a>
          ))}
        </nav>
        <div className="row">
          <SoundToggle />
          <WalletArea />
        </div>
      </header>

      <main>
        {!contractAddress ? (
          <section className="panel empty">
            <Mascot move={0} />
            <h2>The arena is not open yet</h2>
            <p>
              The game contract has no address on {chain.name}. Developers: see the deploy steps in the README.
            </p>
          </section>
        ) : (
          <>
            {player && <Treasure player={player} />}
            {player && <Alerts player={player} route={route} />}
            {gameId ? (
              <GameView key={`${gameId}-${player}`} id={BigInt(gameId)} player={player} />
            ) : path === "/create" ? (
              <CreateForm key={route} player={player} />
            ) : path === "/ranks" ? (
              <Ranks player={player} />
            ) : (
              <Home player={player} />
            )}
          </>
        )}
      </main>

      <footer>
        Playing on {chain.name}. Test tokens only, no real value.
        <br />
        <a href="https://github.com/SaeedPoureshghi/rpsgame" target="_blank" rel="noreferrer">
          Source code on GitHub
        </a>
      </footer>
      <Toasts />
    </>
  );
}
