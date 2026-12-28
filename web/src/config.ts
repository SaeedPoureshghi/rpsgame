import type { Address } from "viem";
import { createConfig, http, type CreateConnectorFn } from "wagmi";
import { bscTestnet, hardhat } from "wagmi/chains";
import { injected, mock } from "wagmi/connectors";
import deployments from "./deployments.json";

const isLocal = import.meta.env.DEV && import.meta.env.MODE === "localchain";

export const chain = isLocal ? hardhat : bscTestnet;
export const contractAddress = (deployments as Record<string, Address>)[String(chain.id)];

/** Unlocked accounts of `hardhat node`. Only offered by `pnpm dev:local`. */
function testWallet(name: string, address: Address): CreateConnectorFn {
  const base = mock({ accounts: [address], features: { reconnect: true } });
  return (config) => ({ ...base(config), id: `test-${name}`, name: `Test wallet: ${name}` });
}

const connectors: CreateConnectorFn[] = isLocal
  ? [
      testWallet("Alice", "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"),
      testWallet("Bob", "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"),
    ]
  : [injected()];

export const config = createConfig({
  chains: [chain],
  connectors,
  transports: {
    // VITE_RPC_URL overrides the public testnet endpoint, which is rate limited.
    [bscTestnet.id]: http(import.meta.env.VITE_RPC_URL || "https://bsc-testnet-rpc.publicnode.com"),
    [hardhat.id]: http(),
  },
});
