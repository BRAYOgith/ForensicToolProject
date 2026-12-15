from web3 import Web3
from web3.exceptions import TimeExhausted
import json
from datetime import datetime, timezone
from dotenv import load_dotenv
import os
import re
import logging
import hashlib
import threading
from urllib3.util.retry import Retry
from requests.adapters import HTTPAdapter
import requests

logger = logging.getLogger(__name__)

load_dotenv()


def _resolve_rpc_url(raw_val):
    if not raw_val:
        return None
    val = raw_val.strip()
    if val.startswith("http://") or val.startswith("https://"):
        return val
    return f"https://sepolia.infura.io/v3/{val}"


def _mask_rpc_url(url):
    if not url:
        return "<unset>"
    # Redact API keys after /v3/ or query params
    masked = re.sub(r'(/v3/)[^/?#]+', r'\1***REDACTED***', str(url))
    masked = re.sub(r'([?&](?:key|apikey|api_key|token)=)[^&]+', r'\1***REDACTED***', masked, flags=re.IGNORECASE)
    return masked


def _build_http_session():
    sess = requests.Session()
    retries = Retry(
        total=3,
        backoff_factor=0.8,
        status_forcelist=[429, 500, 502, 503, 504],
        allowed_methods=frozenset(["GET", "POST"]),
    )
    adapter = HTTPAdapter(max_retries=retries, pool_connections=8, pool_maxsize=16)
    sess.mount('https://', adapter)
    sess.mount('http://', adapter)
    return sess


# ── Load ABI from Hardhat/Truffle build artifact or inline fallback ──
def _load_abi():
    """Load the contract ABI matching the deployed EvidenceStorage contract."""
    hardhat_artifact = os.path.join(os.path.dirname(__file__), 'artifacts', 'contracts', 'EvidenceStorage.sol', 'EvidenceStorage.json')
    if os.path.exists(hardhat_artifact):
        try:
            with open(hardhat_artifact, 'r', encoding='utf-8') as f:
                artifact = json.load(f)
                logger.info("ABI loaded from Hardhat build artifact")
                return artifact['abi']
        except Exception as e:
            logger.warning(f"Failed to load Hardhat artifact: {e}")

    logger.info("Using inline ABI matching deployed EvidenceStorage contract")
    return json.loads('''[{"anonymous": false, "inputs": [{"indexed": true, "internalType": "uint256", "name": "index", "type": "uint256"}, {"indexed": true, "internalType": "bytes32", "name": "txHash", "type": "bytes32"}, {"indexed": false, "internalType": "string", "name": "investigator", "type": "string"}], "name": "EvidenceStored", "type": "event"}, {"inputs": [{"internalType": "uint256", "name": "", "type": "uint256"}], "name": "evidenceArray", "outputs": [{"internalType": "bytes32", "name": "evidenceHash", "type": "bytes32"}, {"internalType": "string", "name": "timestamp", "type": "string"}, {"internalType": "string", "name": "investigator", "type": "string"}, {"internalType": "string", "name": "content", "type": "string"}, {"internalType": "string", "name": "authorUsername", "type": "string"}, {"internalType": "string", "name": "platform", "type": "string"}, {"internalType": "string", "name": "category", "type": "string"}, {"internalType": "string", "name": "engagementMetrics", "type": "string"}, {"internalType": "uint256", "name": "confidence", "type": "uint256"}, {"internalType": "string", "name": "justification", "type": "string"}], "stateMutability": "view", "type": "function"}, {"inputs": [], "name": "evidenceCount", "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}], "stateMutability": "view", "type": "function"}, {"inputs": [{"internalType": "uint256", "name": "_index", "type": "uint256"}], "name": "getEvidence", "outputs": [{"internalType": "bytes32", "name": "evidenceHash", "type": "bytes32"}, {"internalType": "string", "name": "timestamp", "type": "string"}, {"internalType": "string", "name": "investigator", "type": "string"}, {"internalType": "string", "name": "content", "type": "string"}, {"internalType": "string", "name": "authorUsername", "type": "string"}, {"internalType": "string", "name": "platform", "type": "string"}, {"internalType": "string", "name": "category", "type": "string"}, {"internalType": "string", "name": "engagementMetrics", "type": "string"}, {"internalType": "string[]", "name": "mediaUrls", "type": "string[]"}, {"internalType": "uint256", "name": "confidence", "type": "uint256"}, {"internalType": "string", "name": "justification", "type": "string"}], "stateMutability": "view", "type": "function"}, {"inputs": [{"internalType": "bytes32", "name": "txHash", "type": "bytes32"}], "name": "getEvidenceByTxHash", "outputs": [{"internalType": "uint256", "name": "index", "type": "uint256"}, {"internalType": "bytes32", "name": "evidenceHash", "type": "bytes32"}, {"internalType": "string", "name": "timestamp", "type": "string"}, {"internalType": "string", "name": "investigator", "type": "string"}, {"internalType": "string", "name": "content", "type": "string"}, {"internalType": "string", "name": "authorUsername", "type": "string"}, {"internalType": "string", "name": "platform", "type": "string"}, {"internalType": "string", "name": "category", "type": "string"}, {"internalType": "string", "name": "engagementMetrics", "type": "string"}, {"internalType": "string[]", "name": "mediaUrls", "type": "string[]"}, {"internalType": "uint256", "name": "confidence", "type": "uint256"}, {"internalType": "string", "name": "justification", "type": "string"}], "stateMutability": "view", "type": "function"}, {"inputs": [{"internalType": "bytes32", "name": "_evidenceHash", "type": "bytes32"}, {"internalType": "string", "name": "_timestamp", "type": "string"}, {"internalType": "string", "name": "_investigator", "type": "string"}, {"internalType": "string", "name": "_content", "type": "string"}, {"internalType": "string", "name": "_authorUsername", "type": "string"}, {"internalType": "string", "name": "_platform", "type": "string"}, {"internalType": "string", "name": "_category", "type": "string"}, {"internalType": "string", "name": "_engagementMetrics", "type": "string"}, {"internalType": "string[]", "name": "_mediaUrls", "type": "string[]"}, {"internalType": "uint256", "name": "_confidence", "type": "uint256"}, {"internalType": "string", "name": "_justification", "type": "string"}], "name": "storeEvidence", "outputs": [], "stateMutability": "nonpayable", "type": "function"}, {"inputs": [{"internalType": "bytes32", "name": "", "type": "bytes32"}], "name": "txHashToEvidenceId", "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}], "stateMutability": "view", "type": "function"}]''')


contract_abi = _load_abi()

# ── Global state (lazy-initialized & thread-safe) ──
_init_lock = threading.Lock()
_tx_lock = threading.Lock()
blockchain_available = False
web3 = None
contract = None
account = None
_next_nonce = None


def _reset_connection():
    global blockchain_available, web3, contract, account, _next_nonce
    blockchain_available = False
    web3 = None
    contract = None
    account = None
    _next_nonce = None


def init_blockchain():
    """Lazily initialize Web3 connection, contract, and account. Never crashes app import."""
    global web3, contract, account, blockchain_available

    if blockchain_available and web3 and contract and account:
        return True

    with _init_lock:
        if blockchain_available and web3 and contract and account:
            return True

        infura_project_id = os.getenv("INFURA_PROJECT_ID")
        fallback_rpc = os.getenv("FALLBACK_RPC_URL")
        private_key = os.getenv("PRIVATE_KEY")
        contract_address = os.getenv("CONTRACT_ADDRESS")
        wallet_address = os.getenv("WALLET_ADDRESS")

        missing_vars = [
            name for name, val in [
                ("INFURA_PROJECT_ID", infura_project_id),
                ("PRIVATE_KEY", private_key),
                ("CONTRACT_ADDRESS", contract_address),
                ("WALLET_ADDRESS", wallet_address),
            ] if not val
        ]
        if missing_vars:
            logger.error(f"Blockchain initialization skipped — missing env vars: {', '.join(missing_vars)}")
            return False

        rpc_candidates = [u for u in [_resolve_rpc_url(infura_project_id), _resolve_rpc_url(fallback_rpc)] if u]

        w3_connected = None
        for rpc_url in rpc_candidates:
            try:
                logger.info(f"Connecting to RPC: {_mask_rpc_url(rpc_url)}")
                sess = _build_http_session()
                candidate = Web3(Web3.HTTPProvider(rpc_url, session=sess, request_kwargs={'timeout': 12}))
                if candidate.is_connected():
                    w3_connected = candidate
                    break
            except Exception as conn_err:
                logger.warning(f"RPC connection failed ({_mask_rpc_url(rpc_url)}): {conn_err}")

        if w3_connected is None:
            logger.error("Failed to connect to any configured Ethereum RPC endpoint")
            return False

        try:
            chain_id = w3_connected.eth.chain_id
            expected_chain_id = int(os.getenv("CHAIN_ID", "11155111"))
            if chain_id != expected_chain_id:
                logger.error(f"Chain ID mismatch: connected to {chain_id}, expected {expected_chain_id}")
                return False

            if not w3_connected.is_address(contract_address):
                logger.error("Invalid CONTRACT_ADDRESS configured")
                return False

            checksum_addr = w3_connected.to_checksum_address(contract_address)
            code = w3_connected.eth.get_code(checksum_addr)
            if not code or len(code) == 0:
                logger.error(f"No contract bytecode found at {checksum_addr} on chain {chain_id}")
                return False

            acct = w3_connected.eth.account.from_key(private_key)
            if acct.address.lower() != wallet_address.strip().lower():
                logger.error("PRIVATE_KEY does not match WALLET_ADDRESS")
                return False

            w3_connected.eth.default_account = acct.address
            web3 = w3_connected
            contract = web3.eth.contract(address=checksum_addr, abi=contract_abi)
            account = acct
            blockchain_available = True
            logger.info(f"Blockchain service ACTIVE (chain_id={chain_id}, account={account.address})")
            return True
        except Exception as e:
            logger.error(f"Blockchain initialization failed: {e}")
            _reset_connection()
            return False


def generate_evidence_hash(content, author_username, post_id, timestamp):
    """Generate SHA-256 hash of evidence fields (kept compatible with deployed records)."""
    try:
        if not all([content, author_username, str(post_id), timestamp]):
            logger.error("Missing fields for hash generation")
            raise ValueError("All fields required")
        data_string = f"{content}{author_username}{str(post_id)}{timestamp}"
        return hashlib.sha256(data_string.encode('utf-8')).hexdigest()
    except Exception as e:
        logger.error(f"Error generating hash: {str(e)}")
        return None


def _safe_json_loads(raw_str):
    if not raw_str:
        return {}
    try:
        return json.loads(raw_str)
    except Exception:
        return {}


def store_evidence(evidence_data):
    """Store evidence data on the blockchain with thread-safe nonce management and gas safety."""
    global _next_nonce
    if not init_blockchain():
        return {"receipt": None, "evidence_id": -1, "tx_hash": None, "eth_tx_hash": None, "error": "Blockchain service unavailable"}

    try:
        content = str(evidence_data.get("text") or "")
        author = str(evidence_data.get("author_username") or "")
        platform = str(evidence_data.get("platform") or "Twitter/X")
        timestamp = str(evidence_data.get("created_at") or datetime.now(timezone.utc).isoformat())

        defamation = evidence_data.get("defamation") if isinstance(evidence_data.get("defamation"), dict) else {}
        category = str(defamation.get("category") or "Safe")
        try:
            confidence_score = float(defamation.get("confidence", 0.0))
        except (TypeError, ValueError):
            confidence_score = 0.0
        confidence_score = max(0.0, min(1.0, confidence_score))
        justification = str(defamation.get("justification") or "No justification provided.")

        engagement = evidence_data.get("engagement") if isinstance(evidence_data.get("engagement"), dict) else {}
        engagement_json = json.dumps(engagement)

        scaled_confidence = int(round(confidence_score * 10000))
        media_urls = [str(u) for u in (evidence_data.get("media_urls") or []) if u][:10] if isinstance(evidence_data.get("media_urls"), list) else []

        post_id = str(evidence_data.get("post_id") or "0")
        raw_hash = generate_evidence_hash(content, author, post_id, timestamp)
        if not raw_hash:
            return {"receipt": None, "evidence_id": -1, "tx_hash": None, "eth_tx_hash": None, "error": "Missing required fields for cryptographic evidence hash"}
        evidence_hash_bytes = bytes.fromhex(raw_hash)

        content_preview = (content[:997] + "...") if len(content) > 1000 else content
        justification_preview = (justification[:997] + "...") if len(justification) > 1000 else justification

        logger.info(f"Preparing blockchain transaction for Hash: 0x{raw_hash[:12]}... (len={len(content)})")

        tx_fn = contract.functions.storeEvidence(
            evidence_hash_bytes,
            timestamp,
            str(evidence_data.get("investigator", "0")),
            content_preview,
            author,
            platform,
            category,
            engagement_json,
            media_urls,
            scaled_confidence,
            justification_preview
        )

        # Estimate gas BEFORE locking nonce — fail fast if contract call would revert!
        try:
            gas_estimate = tx_fn.estimate_gas({"from": account.address})
            final_gas = min(int(gas_estimate * 1.25), 5_000_000)
            logger.info(f"Estimated Gas: {gas_estimate}, Cap set to: {final_gas}")
        except Exception as ge:
            logger.error(f"Gas estimation reverted/failed — aborting broadcast to avoid wasting ETH: {ge}")
            return {"receipt": None, "evidence_id": -1, "tx_hash": None, "eth_tx_hash": None, "error": "Transaction simulation failed (check contract ABI or wallet balance)."}

        # Fee calculation with hard safety ceiling (EIP-1559 preferred, legacy fallback)
        max_gas_gwei = float(os.getenv("MAX_GAS_PRICE_GWEI", "100"))
        max_gas_wei = web3.to_wei(max_gas_gwei, 'gwei')
        fee_fields = {}
        try:
            latest_block = web3.eth.get_block('latest')
            base_fee = latest_block.get('baseFeePerGas')
            if base_fee is not None:
                priority_fee = web3.to_wei(1.5, 'gwei')
                max_fee = min(int(base_fee * 2 + priority_fee), max_gas_wei)
                if max_fee < base_fee:
                    return {"receipt": None, "evidence_id": -1, "tx_hash": None, "eth_tx_hash": None, "error": f"Network gas fee exceeds configured safety ceiling ({max_gas_gwei} gwei)."}
                fee_fields = {
                    "maxFeePerGas": max_fee,
                    "maxPriorityFeePerGas": min(priority_fee, max_fee),
                }
                est_cost = final_gas * max_fee
            else:
                gp = min(web3.eth.gas_price, max_gas_wei)
                fee_fields = {"gasPrice": gp}
                est_cost = final_gas * gp
        except Exception:
            gp = min(web3.eth.gas_price, max_gas_wei)
            fee_fields = {"gasPrice": gp}
            est_cost = final_gas * gp

        # Pre-check wallet balance
        balance = web3.eth.get_balance(account.address)
        if balance < est_cost:
            logger.error(f"Insufficient wallet balance: {balance} wei < estimated {est_cost} wei")
            return {"receipt": None, "evidence_id": -1, "tx_hash": None, "eth_tx_hash": None, "error": "Insufficient hot-wallet ETH balance for gas fees."}

        private_key = os.getenv("PRIVATE_KEY")
        if not private_key:
            return {"receipt": None, "evidence_id": -1, "tx_hash": None, "eth_tx_hash": None, "error": "Private key missing"}

        # Serialize nonce allocation, signing, and broadcast across Gunicorn threads
        with _tx_lock:
            chain_pending_nonce = web3.eth.get_transaction_count(account.address, 'pending')
            nonce = max(chain_pending_nonce, _next_nonce) if _next_nonce is not None else chain_pending_nonce

            tx_params = {
                "from": account.address,
                "nonce": nonce,
                "gas": final_gas,
                "chainId": web3.eth.chain_id,
                **fee_fields
            }
            tx = tx_fn.build_transaction(tx_params)
            signed_tx = web3.eth.account.sign_transaction(tx, private_key)
            try:
                eth_tx_hash = web3.eth.send_raw_transaction(signed_tx.raw_transaction)
                _next_nonce = nonce + 1
            except Exception as send_err:
                _next_nonce = None  # Force resync with chain on next attempt
                raise send_err

        eth_tx_hash_hex = f"0x{eth_tx_hash.hex()}" if not eth_tx_hash.hex().startswith("0x") else eth_tx_hash.hex()
        logger.info(f"Transaction sent: {eth_tx_hash_hex} (nonce={nonce})")

        receipt = None
        try:
            receipt = web3.eth.wait_for_transaction_receipt(eth_tx_hash, timeout=30)
            logger.info(f"Transaction mined. Status: {receipt.status}, Gas used: {receipt.gasUsed}")
        except TimeExhausted:
            logger.info(f"Transaction broadcasted and awaiting inclusion: {eth_tx_hash_hex}")
            return {
                "receipt": None,
                "evidence_id": "pending",
                "tx_hash": eth_tx_hash_hex,
                "eth_tx_hash": eth_tx_hash_hex,
                "status": "pending"
            }

        if receipt.status == 0:
            return {"receipt": receipt, "evidence_id": -1, "tx_hash": None, "eth_tx_hash": eth_tx_hash_hex, "error": "Transaction reverted (status=0)"}

        evidence_id = -1
        event_tx_hash = None

        try:
            events = contract.events.EvidenceStored().process_receipt(receipt)
            if events:
                evidence_id = events[0]["args"]["index"]
                raw_ev_hash = events[0]["args"]["txHash"].hex()
                event_tx_hash = f"0x{raw_ev_hash}" if not raw_ev_hash.startswith("0x") else raw_ev_hash
                logger.info(f"Event parsed: evidence_id={evidence_id}, txHash={event_tx_hash}")
        except Exception as e:
            logger.warning(f"Event parsing failed: {e}")

        if evidence_id == -1:
            logger.error(f"Transaction {eth_tx_hash_hex} mined without parseable EvidenceStored event (possible ABI mismatch)")
            return {
                "receipt": receipt,
                "evidence_id": "pending",
                "tx_hash": eth_tx_hash_hex,
                "eth_tx_hash": eth_tx_hash_hex,
                "status": "unverified_event"
            }

        return {
            "receipt": receipt,
            "evidence_id": evidence_id,
            "tx_hash": event_tx_hash or eth_tx_hash_hex,
            "eth_tx_hash": eth_tx_hash_hex,
            "status": "confirmed"
        }

    except Exception as e:
        logger.error(f"store_evidence error: {str(e)}")
        if "Connection" in str(e) or "Max retries" in str(e):
            _reset_connection()
        return {"receipt": None, "evidence_id": -1, "tx_hash": None, "eth_tx_hash": None, "error": "Blockchain transaction failed."}


def get_evidence(index):
    """Retrieve evidence from blockchain by index."""
    if not init_blockchain():
        return None
    try:
        res = contract.functions.getEvidence(index).call()
        if res and res[0]:
            return {
                "hash": f"0x{res[0].hex()}" if isinstance(res[0], bytes) else res[0],
                "timestamp": res[1],
                "investigator": res[2],
                "content": res[3],
                "author_username": res[4],
                "platform": res[5],
                "category": res[6],
                "engagement": _safe_json_loads(res[7]),
                "mediaUrls": res[8],
                "confidence": res[9] / 10000.0,
                "justification": res[10] if len(res) > 10 else ""
            }
        return None
    except Exception as e:
        logger.error(f"get_evidence error: {str(e)}")
        return None


def get_evidence_by_tx_hash(tx_hash):
    """Retrieve evidence from blockchain by contract transaction hash."""
    if not init_blockchain():
        return None
    try:
        if not tx_hash or not tx_hash.startswith('0x') or len(tx_hash) != 66:
            return None
        tx_hash_bytes = bytes.fromhex(tx_hash[2:])
        res = contract.functions.getEvidenceByTxHash(tx_hash_bytes).call()
        if res and res[1]:
            return {
                "evidence_id": res[0],
                "hash": f"0x{res[1].hex()}" if isinstance(res[1], bytes) else res[1],
                "timestamp": res[2],
                "investigator": res[3],
                "content": res[4],
                "author_username": res[5],
                "platform": res[6],
                "category": res[7],
                "engagement": _safe_json_loads(res[8]),
                "mediaUrls": res[9],
                "confidence": res[10] / 10000.0,
                "justification": res[11] if len(res) > 11 else ""
            }
        return None
    except Exception as e:
        logger.error(f"get_evidence_by_tx_hash error: {str(e)}")
        return None
