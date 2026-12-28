import { useEffect, useState, type ChangeEvent } from "react";
import { formatEther, zeroAddress, type Address } from "viem";
import { useReadContract } from "wagmi";
import { signMessage, writeContract } from "wagmi/actions";
import { abi } from "../abi";
import { chain, contractAddress } from "../config";
import {
  amount,
  commitmentFor,
  downloadSecret,
  loadSecret,
  MOVES,
  prizeFor,
  same,
  saltFromSignature,
  saltMessage,
  saveSecret,
  short,
  State,
  type Game,
  type Secret,
} from "../game";
import { play } from "../sound";
import { useTx } from "../useTx";
import { Avatar } from "./Avatar";
import { Confetti } from "./Confetti";
import { FIGHTERS, Mascot, type Mood } from "./Mascot";
import { MovePicker } from "./MovePicker";
import { status } from "./status";
import { ConnectButton } from "./Wallet";

const SHOWDOWN_MS = 1800;

function useNow() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** True while the "rock, paper, scissors, shoot" shake plays before a result is shown. */
function useShowdown(settled: boolean) {
  const [done, setDone] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    if (!settled || done) return;
    const ticks = [0, 500, 1000].map((delay) => setTimeout(() => play("tick"), delay));
    const end = setTimeout(() => setDone(true), SHOWDOWN_MS);
    return () => [...ticks, end].forEach(clearTimeout);
  }, [settled, done]);
  return settled && !done;
}

const duration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function Corner({
  address,
  player,
  move,
  mood,
  shaking,
  role,
}: {
  address?: Address;
  player?: Address;
  move: number;
  mood: Mood;
  shaking: boolean;
  role: string;
}) {
  return (
    <div className={`corner ${mood}`} style={{ "--tint": FIGHTERS[move].color } as React.CSSProperties}>
      <div className={shaking ? "stage shake" : "stage"}>
        <Mascot move={shaking ? 1 : move} mood={mood} size={132} />
      </div>
      <strong>{shaking ? "…" : FIGHTERS[move].name}</strong>
      {address ? (
        <span className="chip">
          <Avatar address={address} size={20} />
          {same(address, player) ? "You" : short(address)}
        </span>
      ) : (
        <span className="chip">Waiting…</span>
      )}
      <span className="muted">{role}</span>
    </div>
  );
}

export function GameView({ id, player }: { id: bigint; player?: Address }) {
  const { data, error } = useReadContract({
    abi,
    address: contractAddress,
    functionName: "getGame",
    args: [id],
    query: { refetchInterval: 2000 },
  });
  const tx = useTx();
  const now = useNow();
  const [move, setMove] = useState<number>();
  const [copied, setCopied] = useState(false);
  
  const revealWindow = useReadContract({ abi, address: contractAddress, functionName: "revealWindow" });
  const windowSeconds = Number(revealWindow.data ?? 0n);

  const game = data as Game | undefined;
  const settled = game?.state === State.Settled;
  const shaking = useShowdown(settled);
  const forfeit = settled && game.creatorMove === 0;
  const result = settled && !shaking ? (same(game.winner, player) ? "win" : game.winner === zeroAddress ? "draw" : "lose") : undefined;
  const isCreator = same(game?.creator, player);
  const isJoiner = same(game?.joiner, player);
  const played = isCreator || isJoiner;

  useEffect(() => {
    if (result && played) play(result);
  }, [result, played]);

  if (error) return <p className="panel error">Could not read the contract.</p>;
  if (!game) return <div className="panel skeleton tall" />;
  if (game.state === State.None) {
    return (
      <section className="panel empty">
        <Mascot move={0} />
        <p>Battle #{String(id)} does not exist.</p>
        <a className="btn" href="#/">
          See open battles
        </a>
      </section>
    );
  }

  const canJoin =
    !!player && !isCreator && game.state === State.Open && (game.invited === zeroAddress || same(game.invited, player));
  const remaining = Number(game.revealDeadline) - now;
  const call = { abi, address: contractAddress, args: [id] } as const;
  const secret = isCreator ? loadSecret(game.nonce) : undefined;
  // The creator sees their own sealed fighter; everyone else sees the mystery box.
  const creatorMove = settled ? game.creatorMove : (secret?.move ?? 0);
  const joinerMove = game.joinerMove || move || 0;

  const moodOf = (address: Address): Mood =>
    !result || game.winner === zeroAddress ? "idle" : same(game.winner, address) ? "win" : "lose";

  const banner = result
    ? game.winner === zeroAddress
      ? "It's a draw!"
      : played
        ? result === "win"
          ? "Victory!"
          : "Defeated!"
        : `${short(game.winner)} wins!`
    : shaking
      ? "Rock… Paper… Scissors…"
      : status(game, player, now).text;

  async function share() {
    await navigator.clipboard.writeText(location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="panel battle">
      {result === "win" && <Confetti />}
      <div className="spread">
        <a className="chip chip-button" href="#/">
          ← Arena
        </a>
        <span className="muted">Battle #{String(id)}</span>
        <span className="chip chip-coin">
          {game.state === State.Settled && game.winner === zeroAddress ? "Refunded" : "Winner gets"} 🪙{" "}
          {formatEther(
            game.state === State.Settled && game.winner === zeroAddress ? game.stake * 2n : prizeFor(game.stake),
          )}
        </span>
      </div>

      <h1 className={`banner ${result ?? ""}`} aria-live="polite">
        {banner}
      </h1>

      <div className="versus">
        <Corner
          address={game.creator}
          player={player}
          move={creatorMove}
          mood={moodOf(game.creator)}
          shaking={shaking}
          role={forfeit ? "Never revealed" : !settled && secret ? "Sealed, only you see it" : "Creator"}
        />
        <span className="vs">VS</span>
        <Corner
          address={game.joiner === zeroAddress ? undefined : game.joiner}
          player={player}
          move={joinerMove}
          mood={moodOf(game.joiner)}
          shaking={shaking}
          role="Challenger"
        />
      </div>

      {(game.state === State.Open || game.state === State.Joined) && (
        <p className="muted">
          Stake {formatEther(game.stake)} tBNB each. 5% of the pot is the fee, charged only if someone wins.
        </p>
      )}

      {canJoin && (
        <>
          <h2>Pick your fighter</h2>
          <MovePicker value={move} onChange={setMove} />
          <button
            className="btn btn-primary btn-big action"
            disabled={!move || tx.busy}
            onClick={() =>
              tx.run("You're in! Waiting for the reveal.", (config) =>
                writeContract(config, {
                  abi,
                  address: contractAddress,
                  functionName: "joinGame",
                  args: [id, move!],
                  value: game.stake,
                }),
              )
            }
          >
            {move ? `Stake ${amount(game.stake)} tBNB and fight ⚔️` : "Pick a fighter first"}
          </button>
        </>
      )}

      {game.state === State.Open && !player && <ConnectButton big label="Connect to accept" />}

      {game.state === State.Open && (
        <div className="row center">
          <button className="btn" onClick={share}>
            {copied ? "✅ Link copied" : "🔗 Copy invite link"}
          </button>
          {isCreator && (
            <button
              className="btn btn-ghost"
              disabled={tx.busy}
              onClick={() =>
                tx.run("Challenge cancelled. Collect your refund.", (config) =>
                  writeContract(config, { ...call, functionName: "cancelGame" }),
                )
              }
            >
              Cancel and refund
            </button>
          )}
        </div>
      )}

      {game.state === State.Joined && remaining > 0 && (
        <div className="timer" role="timer">
          <div className="timer-bar">
            <i style={{ width: `${windowSeconds ? Math.min(100, (remaining / windowSeconds) * 100) : 100}%` }} />
          </div>
          <span>⏳ {duration(remaining)} to reveal</span>
        </div>
      )}

      {isCreator && game.state === State.Joined && remaining > 0 && <Reveal id={id} game={game} tx={tx} />}

      {game.state === State.Joined && remaining <= 0 && player && (
        <button
          className="btn btn-primary btn-big action"
          disabled={tx.busy}
          onClick={() =>
            tx.run("Battle settled by timeout.", (config) =>
              writeContract(config, { ...call, functionName: "claimTimeout" }),
            )
          }
        >
          {isJoiner ? "Claim the pot 🏆" : "Settle as forfeit"}
        </button>
      )}

      {result && (
        <div className="row center">
          {played && (
            <a
              className="btn btn-primary btn-big"
              href={`#/create?vs=${isCreator ? game.joiner : game.creator}&stake=${formatEther(game.stake)}`}
            >
              🔁 Play again
            </a>
          )}
          <a className="btn btn-big" href="#/">
            🏠 Home
          </a>
        </div>
      )}

      {isCreator && (game.state === State.Open || game.state === State.Joined) && <Backup game={game} />}
    </section>
  );
}

function Reveal({ id, game, tx }: { id: bigint; game: Game; tx: ReturnType<typeof useTx> }) {
  return (
    <button
      className="btn btn-primary btn-big pulse action"
      disabled={tx.busy}
      onClick={() =>
        tx.run("Revealed!", async (config) => {
          const matches = (s: Secret) => commitmentFor(game.creator, s.move, s.salt) === game.commitment;
          let secret = loadSecret(game.nonce);
          if (!secret || !matches(secret)) {
            // Nothing stored here: sign again to rebuild the salt, then find which move it hides.
            const salt = saltFromSignature(await signMessage(config, { message: saltMessage(game.nonce) }));
            secret = MOVES.map((move) => ({
              chainId: chain.id,
              contract: contractAddress,
              nonce: game.nonce,
              move,
              salt,
            })).find(matches);
          }
          if (!secret) throw new Error("This wallet could not rebuild your move. Load your backup file below.");
          return writeContract(config, {
            abi,
            address: contractAddress,
            functionName: "reveal",
            args: [id, secret.move, secret.salt],
          });
        })
      }
    >
      Showdown! Reveal my move
    </button>
  );
}

function Backup({ game }: { game: Game }) {
  const [secret, setSecret] = useState(() => loadSecret(game.nonce));
  const [message, setMessage] = useState<string>();

  async function restore(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const loaded = JSON.parse(await file.text()) as Secret;
      if (commitmentFor(game.creator, loaded.move, loaded.salt) !== game.commitment) throw new Error();
      const restored = { ...loaded, nonce: game.nonce };
      saveSecret(restored);
      setSecret(restored);
      setMessage("Backup loaded.");
    } catch {
      setMessage("That file does not belong to this battle.");
    }
  }

  return (
    <details>
      <summary>🛟 Backup of your sealed move</summary>
      {secret ? (
        <>
          <p className="muted">Keep this file private: it shows your move.</p>
          <button className="btn" onClick={() => downloadSecret(secret)}>
            Download backup
          </button>
        </>
      ) : (
        <p className="muted">Not stored in this browser. Revealing will ask you to sign again.</p>
      )}
      <label>
        <span className="muted">Load a backup file</span>
        <input type="file" accept="application/json" onChange={restore} />
      </label>
      {message && <p>{message}</p>}
    </details>
  );
}
