import { useReadContract } from "wagmi";
import { abi } from "./abi";
import { contractAddress } from "./config";
import type { Game } from "./game";

const PAGE = 200n;

/** The latest games, newest first. */
export function useGames() {
  const count = useReadContract({
    abi,
    address: contractAddress,
    functionName: "gameCount",
    query: { refetchInterval: 3000 },
  });
  const total = count.data ?? 0n;
  const start = total > PAGE ? total - PAGE + 1n : 1n;
  const page = useReadContract({
    abi,
    address: contractAddress,
    functionName: "getGames",
    args: [start, PAGE],
    query: { enabled: total > 0n, refetchInterval: 3000, placeholderData: (previous) => previous },
  });

  const games = ((page.data ?? []) as readonly Game[]).map((game, i) => ({ id: start + BigInt(i), game })).reverse();
  return {
    games,
    total,
    loading: count.isLoading || (total > 0n && page.isLoading),
    failed: !!(count.error || page.error),
  };
}
