# Rock Paper Scissors on BNB testnet

A two-player game that runs fully onchain (chain ID 97), with no backend.

## How a game works

1. The creator picks a move and stakes some tBNB (free games are not allowed). Only a hash of the move goes onchain.
2. A challenger picks a move in the clear and matches the stake.
3. The creator reveals. The winner is credited the pot minus a 5% protocol fee. A draw refunds both in full.
4. Players collect their funds with **Collect**. The fee recipient collects fees the same way.

If the creator does not reveal within the reveal window (1 hour by default), the challenger wins the pot (less the fee).
Cancelled games are refunded in full.
An open game can be cancelled, and can be limited to one invited address.

The salt that hides the move comes from a wallet signature, so the same wallet can rebuild it on another
device. A downloadable backup file is the fallback. Do not sign the "Rock Paper Scissors secret" message
on any other site: whoever has that signature can work out your move.

## Layout

- `contracts/`: Solidity contract, tests and deploy script (Hardhat)
- `web/`: React app (Vite, wagmi, viem)

## Setup

```powershell
pnpm --dir contracts install
```

```powershell
pnpm --dir web install
```

```powershell
pnpm --dir contracts test
```

## Play locally

Start a local chain and leave it running:

```powershell
pnpm --dir contracts node
```

In a second terminal, deploy to it:

```powershell
pnpm --dir contracts deploy:local
```

Then start the app and open http://localhost:5273:

```powershell
pnpm --dir web dev:local
```

Local mode offers two test wallets, Alice and Bob, so no wallet extension is needed.

## Deploy to BNB testnet

1. Create a throwaway wallet and get tBNB from the
   [BNB Chain faucet](https://www.bnbchain.org/en/testnet-faucet).
2. Copy `contracts/.env.example` to `contracts/.env` and set `PRIVATE_KEY`. Never commit this file.
3. Optionally set `FEE_RECIPIENT` (defaults to the deployer; it cannot be changed later).

   Deploy. The address is written to `web/src/deployments.json`.

```powershell
pnpm --dir contracts deploy:testnet
```

4. Start the app against testnet and connect a browser wallet such as MetaMask:

```powershell
pnpm --dir web dev
```

Optional, to publish the source on BscScan (needs `ETHERSCAN_API_KEY`; replace both addresses):

```powershell
pnpm --dir contracts exec hardhat verify --network bscTestnet CONTRACT_ADDRESS 3600 FEE_RECIPIENT_ADDRESS
```

## Deploy with Coolify

Use the Dockerfile build pack with base directory `/web` and port `80`. Set the build variable `VITE_SITE_URL`
to the site's public address, without a trailing slash.

## Sharing

Link previews use `web/public/og.png` and the address in `web/.env.production`. `promo/square.png` is a square
version for posts. To redraw both, edit `web/og/card.html` and run `bash web/og/render.sh` (needs Microsoft Edge).

## Limits

- The contract has not been audited. Do not use it with real money.
- The lobby and "My games" show the latest 200 games. Older ones still open by their link (`#/game/<id>`).
- Wallets: browser extensions, or a mobile wallet's built-in browser. There is no WalletConnect.
- The Ranks page is computed in the browser from the latest 200 games.

## Production build

`pnpm --dir web build` writes a static site to `web/dist`, ready for any static host. It targets BNB testnet.
Set `VITE_RPC_URL` to use your own RPC endpoint instead of the public one.
