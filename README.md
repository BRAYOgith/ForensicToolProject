# ChainForensix (ForensicToolProject)

**Official Website:** https://chainforensix.com  
**Founder:** Brian Njoki (Nairobi, Kenya)  
**Official Contact:** info@chainforensix.com | support@chainforensix.com | contact@chainforensix.com

ChainForensix is an independent social media digital forensics and legal-tech software platform designed to capture, analyze, and preserve volatile X (Twitter) posts as verifiable digital evidence. It combines X v2 API metadata preservation, Afro-XLMR defamation and NCIC Act 2008 hate speech classification, English and Swahili EasyOCR image extraction, SHA-256 hash-chained audit trails, court-ready PDF forensic dossiers, and cryptographic blockchain proof-of-existence anchoring.

## Official Identity & Anti-Impersonation Notice

ChainForensix (https://chainforensix.com) is strictly a social media evidence preservation software tool for X (Twitter) defamation, harassment, and hate speech documentation. **ChainForensix is NOT a cryptocurrency recovery service**, does not trace or recover stolen cryptocurrency, and is unrelated to third-party fraudsters using similar names such as "Chain Forensics" to target victims on Telegram or WhatsApp.

## Core Capabilities

- **Structured X Post Capture:** Captures full post text, UTC timestamps, author identifiers, engagement metrics, and attached media before deletion.
- **AI Defamation & Hate Speech Triage:** Fine-tuned Afro-XLMR transformer trained on ~48,000 Kenyan X posts with NCIC Act 2008 lexicon alignment.
- **English & Swahili OCR:** EasyOCR extraction for text embedded inside screenshots, flyers, and memes.
- **Tamper-Evident Chain of Custody:** AES encryption at rest, SHA-256 hash-chained audit logs, and Solidity smart contract anchoring (free Community Sandbox on Ethereum Sepolia; optional client-funded mainnet dossiers).
- **Court-Ready PDF Dossiers:** Downloadable forensic PDF reports with verification hashes, AI classification metrics, and investigator attribution.

## Setup

1. Clone the repository: `git clone https://github.com/BRAYOgith/ForensicToolProject.git`
2. Install frontend dependencies: `cd forensics-ui && npm install`
3. Set up Python environment: `python -m venv venv && venv\Scripts\activate && pip install -r requirements.txt`
4. Configure environment variables: create a `.env` file with `CONTRACT_ADDRESS`, RPC URL, and API keys.

## Usage

- Run the backend: `python api.py`
- Run the frontend: `cd forensics-ui && npm start`
- Build frontend with static SEO/GEO route snapshots: `cd forensics-ui && npm run build`
- Deploy smart contract: `truffle migrate --network sepolia`

## Project Structure

- `forensics-ui/`: React 18 + Tailwind CSS frontend, SEO/GEO metadata, and static route prerendering
- `api.py`: Python Flask backend for X v2 API capture, Afro-XLMR/OCR inference, payments, and audit logging
- `store_blockchain.py`: Blockchain hash anchoring module
- `contracts/`: Solidity smart contracts (`EvidenceStorage.sol`)
