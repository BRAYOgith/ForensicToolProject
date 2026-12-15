const HDWalletProvider = require("@truffle/hdwallet-provider");
require('dotenv').config();

const rawRpc = process.env.INFURA_PROJECT_ID || "";
const resolvedRpc = rawRpc.startsWith("http") ? rawRpc : (rawRpc ? `https://sepolia.infura.io/v3/${rawRpc}` : "");

module.exports = {
  networks: {
    sepolia: {
      provider: () => {
        if (!process.env.PRIVATE_KEY || !resolvedRpc) {
          throw new Error("Missing PRIVATE_KEY or INFURA_PROJECT_ID in environment.");
        }
        return new HDWalletProvider({
          privateKeys: [process.env.PRIVATE_KEY],
          providerOrUrl: resolvedRpc,
          pollingInterval: 15000 // 15 seconds
        });
      },
      network_id: 11155111,
      gas: 6000000,
      gasPrice: 20000000000, // 20 Gwei
      networkCheckTimeout: 120000, // 120 seconds
      timeoutBlocks: 500,
      skipDryRun: true,
      confirmations: 2,
      disableConfirmationListener: true
    }
  },
  compilers: {
    solc: {
      version: "0.8.0",
      settings: {
        optimizer: {
          enabled: true,
          runs: 200
        }
      }
    }
  },
  contracts_build_directory: './build/contracts'
};