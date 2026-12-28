import { useState, type FormEvent } from "react";
import { formatEther, isAddress, parseEther, parseEventLogs, zeroAddress, type Address } from "viem";
import { signMessage, writeContract } from "wagmi/actions";
import { abi } from "../abi";
import { chain, contractAddress } from "../config";
import { commitmentFor, prizeFor, randomNonce, same, saltFromSignature, saltMessage, saveSecret } from "../game";
import { useTx } from "../useTx";
import { MovePicker } from "./MovePicker";
import { ConnectButton } from "./Wallet";

const PRESETS = ["0.001", "0.01", "0.05", "0.1"];

function parseStake(text: string): bigint | undefined {
  if (!/^\d*\.?\d{0,18}$/.test(text) || text === "" || text === ".") return undefined;
  const wei = parseEther(text);
  return wei > 0n ? wei : undefined; // there are no free battles
}

/** `#/create?vs=0x…&stake=0.01` prefills a rematch. */
function prefill() {
  const params = new URLSearchParams(location.hash.split("?")[1]);
  return { stake: params.get("stake") ?? "0.01", invited: params.get("vs") ?? "" };
}

export function CreateForm({ player }: { player?: Address }) {
  const [move, setMove] = useState<number>();
  const [stakeText, setStakeText] = useState(() => prefill().stake);
  const [invited, setInvited] = useState(() => prefill().invited);
  const [step, setStep] = useState(0); // 0 idle, 1 signing, 2 sending
  const tx = useTx();

  const stake = parseStake(stakeText.trim());
  const opponent = invited.trim();
  const opponentError =
    opponent === ""
      ? undefined
      : !isAddress(opponent)
        ? "That is not a valid address."
        : same(opponent, player)
          ? "You cannot invite yourself."
          : undefined;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!player || !move || stake === undefined || opponentError) return;

    const receipt = await tx.run("Challenge is live! Share the link.", async (config) => {
      setStep(1);
      const nonce = randomNonce();
      const salt = saltFromSignature(await signMessage(config, { message: saltMessage(nonce) }));
      // Saved before sending, so the salt exists even if the page closes mid-transaction.
      saveSecret({ chainId: chain.id, contract: contractAddress, nonce, move, salt });
      setStep(2);
      return writeContract(config, {
        abi,
        address: contractAddress,
        functionName: "createGame",
        args: [commitmentFor(player, move, salt), nonce, (opponent || zeroAddress) as Address],
        value: stake,
      });
    });
    setStep(0);

    if (receipt) {
      const [created] = parseEventLogs({ abi, eventName: "GameCreated", logs: receipt.logs });
      if (created) location.hash = `#/game/${created.args.id}`;
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h1 className="title">New battle</h1>

      <h2>1. Pick your secret fighter</h2>
      <MovePicker value={move} onChange={setMove} />

      <h2>2. Set the stake</h2>
      <div className="row">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            className={stakeText === preset ? "chip chip-button active" : "chip chip-button"}
            onClick={() => setStakeText(preset)}
          >
            {preset} tBNB
          </button>
        ))}
      </div>
      <label>
        <span className="muted">Or type your own (tBNB)</span>
        <input inputMode="decimal" value={stakeText} onChange={(e) => setStakeText(e.target.value)} />
      </label>
      {stake === undefined ? (
        <p className="error">Enter an amount above zero, such as 0.02.</p>
      ) : (
        <p className="payout">
          <span>
            Winner takes <strong>{formatEther(prizeFor(stake))} tBNB</strong>
          </span>
          <span className="muted">5% fee on the pot. Draws and cancellations are free.</span>
        </p>
      )}

      <details open={!!invited}>
        <summary>🔒 Make it private</summary>
        <label>
          <span className="muted">Only this address can accept</span>
          <input placeholder="0x…" value={invited} onChange={(e) => setInvited(e.target.value)} />
        </label>
      </details>
      {opponentError && <p className="error">{opponentError}</p>}

      {player ? (
        <button
          type="submit"
          className="btn btn-primary btn-big action"
          disabled={!move || stake === undefined || !!opponentError || tx.busy}
        >
          {step === 1 ? "Sealing your move…" : step === 2 ? "Launching…" : !move ? "Pick a fighter first" : "Launch challenge ⚔️"}
        </button>
      ) : (
        <ConnectButton big label="Connect to play" />
      )}
      <ol className="steps">
        <li className={step === 1 ? "current" : ""}>Sign to seal your move (free)</li>
        <li className={step === 2 ? "current" : ""}>Confirm the transaction</li>
      </ol>
    </form>
  );
}
