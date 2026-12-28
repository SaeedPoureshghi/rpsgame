require("@nomicfoundation/hardhat-toolbox");
const fs = require("fs");

if (fs.existsSync(".env")) process.loadEnvFile(".env");

const { PRIVATE_KEY, BSC_TESTNET_RPC, ETHERSCAN_API_KEY } = process.env;

module.exports = {
  solidity: {
    version: "0.8.28",
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" },
  },
  networks: {
    bscTestnet: {
      url: BSC_TESTNET_RPC || "https://bsc-testnet-rpc.publicnode.com",
      chainId: 97,
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
    },
  },
  etherscan: { apiKey: ETHERSCAN_API_KEY || "" },
};
