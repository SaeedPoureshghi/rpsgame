import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";
import type { Config } from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { config } from "./config";
import { play } from "./sound";
import { dismiss, toast } from "./toasts";

const REASONS: Record<string, string> = {
  WrongState: "Too late: this game has already moved on.",
  NotCreator: "Only the creator can do that.",
  NotInvited: "This is a private challenge for someone else.",
  OwnGame: "You cannot play against yourself.",
  WrongStake: "The stake does not match this game.",
  ZeroStake: "A battle needs a stake above zero.",
  BadReveal: "That move does not match the hidden one.",
  DeadlinePassed: "The reveal deadline has passed.",
  DeadlineNotPassed: "The reveal deadline has not passed yet.",
  NothingToWithdraw: "There is nothing to withdraw.",
  TransferFailed: "Your wallet could not receive the funds.",
};

function describe(error: unknown): string {
  if (error instanceof BaseError) {
    if (error.walk((e) => e instanceof UserRejectedRequestError)) return "You cancelled it in your wallet.";
    const revert = error.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError && revert.data) {
      return REASONS[revert.data.errorName] ?? `The contract refused: ${revert.data.errorName}`;
    }
    if (/insufficient funds/i.test(error.message)) return "Not enough tBNB for the stake and gas.";
    return error.shortMessage;
  }
  return error instanceof Error ? error.message : String(error);
}

/** Runs a wallet action, waits for it to be mined, then refreshes what is on screen. */
export function useTx() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function run(success: string, action: (config: Config) => Promise<`0x${string}`>) {
    setBusy(true);
    const id = toast({ kind: "pending", text: "Confirm in your wallet…" });
    try {
      const hash = await action(config);
      toast({ kind: "pending", text: "Waiting for the block…", hash }, id);
      play("send");
      const receipt = await waitForTransactionReceipt(config, { hash });
      if (receipt.status !== "success") throw new Error("The transaction failed onchain.");
      await queryClient.invalidateQueries();
      toast({ kind: "success", text: success, hash }, id);
      return receipt;
    } catch (e) {
      dismiss(id);
      toast({ kind: "error", text: describe(e) });
    } finally {
      setBusy(false);
    }
  }

  return { run, busy };
}
