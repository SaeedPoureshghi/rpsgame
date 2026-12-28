import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatEther, type Address } from "viem";
import {
  useBalance,
  useConnect,
  useConnection,
  useConnectors,
  useDisconnect,
  useReadContract,
  useSwitchChain,
} from "wagmi";
import { writeContract } from "wagmi/actions";
import { abi } from "../abi";
import { chain, contractAddress } from "../config";
import { amount, short } from "../game";
import { useTx } from "../useTx";
import { Avatar } from "./Avatar";

export function ConnectButton({ label = "Connect wallet", big = false }: { label?: string; big?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={big ? "btn btn-primary btn-big" : "btn btn-primary"} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && <ConnectModal onClose={() => setOpen(false)} />}
    </>
  );
}

function ConnectModal({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const connectors = useConnectors();
  const connect = useConnect();
  // The generic "injected" entry only helps when no wallet announced itself by name.
  const named = connectors.filter((c) => c.id !== "injected");
  const hasProvider = named.length > 0 || "ethereum" in window;
  const choices = named.length ? named : hasProvider ? connectors : [];

  useEffect(() => dialog.current?.showModal(), []);

  return createPortal(
    <dialog ref={dialog} className="modal" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <div className="modal-body">
        <div className="spread">
          <h2>Choose your wallet</h2>
          <button className="icon-button" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        {choices.map((connector) => (
          <button
            key={connector.uid}
            className="btn wallet-option"
            disabled={connect.isPending}
            onClick={() => connect.mutate({ connector, chainId: chain.id }, { onSuccess: onClose })}
          >
            {connector.icon ? <img src={connector.icon} alt="" width={28} height={28} /> : <span>👛</span>}
            {connector.id === "injected" ? "Browser wallet" : connector.name}
          </button>
        ))}
        {!hasProvider && (
          <p>
            No wallet found. Install{" "}
            <a href="https://metamask.io/download/" target="_blank" rel="noreferrer">
              MetaMask
            </a>{" "}
            or open this site in your wallet's built-in browser.
          </p>
        )}
        {connect.error && <p className="error">{connect.error.message.split("\n")[0]}</p>}
      </div>
    </dialog>,
    document.body,
  );
}

export function WalletArea() {
  const { address, chainId, isConnected } = useConnection();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();
  const balance = useBalance({ address, chainId: chain.id, query: { refetchInterval: 5000 } });

  if (!isConnected || !address) return <ConnectButton label="Connect" />;

  return (
    <div className="row">
      {chainId !== chain.id ? (
        <button className="btn btn-danger" onClick={() => switchChain.mutate({ chainId: chain.id })}>
          Switch network
        </button>
      ) : (
        balance.data && <span className="chip chip-coin">🪙 {amount(balance.data.value)}</span>
      )}
      <button className="chip chip-button" onClick={() => disconnect.mutate({})} title="Disconnect">
        <Avatar address={address} size={22} />
        <span className="address">{short(address)}</span>
        <span aria-hidden="true">⏻</span>
        <span className="sr-only">Disconnect</span>
      </button>
    </div>
  );
}

/** Winnings held by the contract, shown as a treasure chest until collected. */
export function Treasure({ player }: { player: Address }) {
  const tx = useTx();
  const { data } = useReadContract({
    abi,
    address: contractAddress,
    functionName: "balances",
    args: [player],
    query: { refetchInterval: 3000 },
  });

  if (!data) return null;
  return (
    <section className="treasure">
      <span className="treasure-icon">💰</span>
      <div>
        <strong>{formatEther(data)} tBNB</strong>
        <span className="muted">Loot waiting for you</span>
      </div>
      <button
        className="btn btn-primary"
        disabled={tx.busy}
        onClick={() =>
          tx.run("Loot collected!", (config) =>
            writeContract(config, { abi, address: contractAddress, functionName: "withdraw" }),
          )
        }
      >
        Collect
      </button>
    </section>
  );
}
