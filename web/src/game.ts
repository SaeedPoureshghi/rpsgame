import { encodeAbiParameters, keccak256, toHex, type Address, type Hex } from "viem";
import { chain, contractAddress } from "./config";

export const Move = { None: 0, Rock: 1, Paper: 2, Scissors: 3 } as const;
export const MOVES = [Move.Rock, Move.Paper, Move.Scissors] as const;
export const MOVE_LABEL = ["—", "🪨 Rock", "📄 Paper", "✂️ Scissors"];
export const State = { None: 0, Open: 1, Joined: 2, Settled: 3, Cancelled: 4 } as const;

export type Game = {
  creator: Address;
  joiner: Address;
  invited: Address;
  winner: Address;
  stake: bigint;
  commitment: Hex;
  nonce: Hex;
  revealDeadline: bigint;
  creatorMove: number;
  joinerMove: number;
  state: number;
};

export type Secret = { chainId: number; contract: Address; nonce: Hex; move: number; salt: Hex };

/** Mirrors FEE_BPS in the contract: 5% of the pot, charged only when someone wins. */
export const prizeFor = (stake: bigint) => stake * 2n - (stake * 2n * 500n) / 10_000n;

export const randomNonce = (): Hex => toHex(crypto.getRandomValues(new Uint8Array(32)));

export function commitmentFor(creator: Address, move: number, salt: Hex): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: "uint256" }, { type: "address" }, { type: "address" }, { type: "uint8" }, { type: "bytes32" }],
      [BigInt(chain.id), contractAddress, creator, move, salt],
    ),
  );
}

/** The text the creator signs. The same wallet and nonce always give the same salt. */
export const saltMessage = (nonce: Hex) =>
  [
    "Rock Paper Scissors secret",
    "Only sign this on the game site. It can reveal your hidden move.",
    `Chain: ${chain.id}`,
    `Contract: ${contractAddress}`,
    `Game nonce: ${nonce}`,
  ].join("\n");

export const saltFromSignature = (signature: Hex): Hex => keccak256(signature);

const storageKey = (nonce: Hex) => `rps:${chain.id}:${contractAddress}:${nonce}`;

export function saveSecret(secret: Secret) {
  localStorage.setItem(storageKey(secret.nonce), JSON.stringify(secret));
}

export function loadSecret(nonce: Hex): Secret | undefined {
  const raw = localStorage.getItem(storageKey(nonce));
  return raw ? (JSON.parse(raw) as Secret) : undefined;
}

export function downloadSecret(secret: Secret) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(secret, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `rps-backup-${secret.nonce.slice(2, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export const short = (address: Address) => `${address.slice(0, 6)}…${address.slice(-4)}`;
export const same = (a?: Address, b?: Address) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** A short tBNB amount for display, e.g. 0.0123456 -> "0.0123". */
export function amount(wei: bigint): string {
  const value = Number(wei) / 1e18;
  if (value > 0 && value < 0.0001) return "<0.0001";
  return value.toLocaleString("en-US", { maximumFractionDigits: 4 });
}
