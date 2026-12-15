require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const rawRpc = process.env.INFURA_PROJECT_ID || "";
const sepoliaUrl = rawRpc.startsWith("http") ? rawRpc : `https://sepolia.infura.io/v3/${rawRpc}`;

module.exports = {
  solidity: {
    compilers: [
      {
        version: "0.8.0"  // For EvidenceStorage.sol
      },
      {
        version: "0.8.28" // For Lock.sol
      }
    ]
  },
  networks: {
    sepolia: {
      url: sepoliaUrl,
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : []
    }
  }
};