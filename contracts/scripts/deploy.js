const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const revealWindow = BigInt(process.env.REVEAL_WINDOW || 3600);
  const [deployer] = await hre.ethers.getSigners();
  if (!deployer) throw new Error("No deployer account. Set PRIVATE_KEY in contracts/.env");

  const { chainId } = await hre.ethers.provider.getNetwork();
  console.log(`Deploying to chain ${chainId} from ${deployer.address}`);

  // The 5% protocol fee goes here; it cannot be changed after deployment.
  const feeRecipient = process.env.FEE_RECIPIENT || deployer.address;
  const game = await hre.ethers.deployContract("RockPaperScissors", [revealWindow, feeRecipient]);
  await game.waitForDeployment();
  const address = await game.getAddress();

  const file = path.join(__dirname, "../../web/src/deployments.json");
  const deployments = JSON.parse(fs.readFileSync(file, "utf8"));
  deployments[chainId.toString()] = address;
  fs.writeFileSync(file, JSON.stringify(deployments, null, 2) + "\n");

  console.log(`RockPaperScissors: ${address} (reveal window ${revealWindow}s, fees to ${feeRecipient})`);
  console.log("Saved to web/src/deployments.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
