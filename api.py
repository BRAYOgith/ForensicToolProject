import logging
from logging.handlers import RotatingFileHandler
from functools import wraps
import html as html_lib
import os
import sys
import threading
import json
import re
import sqlite3
import jwt
from datetime import datetime, timedelta, timezone
import requests
from flask import Flask, request, jsonify, make_response
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from werkzeug.middleware.proxy_fix import ProxyFix
from dotenv import load_dotenv
from bcrypt import hashpw, checkpw, gensalt
import pdfkit
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
import secrets
import string
import io
import base64
import uuid
from urllib.parse import urlparse
from webauthn import (
    generate_registration_options,
    verify_registration_response,
    generate_authentication_options,
    verify_authentication_response,
    options_to_json,
    base64url_to_bytes,
)
from webauthn.helpers import bytes_to_base64url
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    UserVerificationRequirement,
    ResidentKeyRequirement,
    AuthenticatorAttachment,
)
from webauthn.helpers.exceptions import InvalidRegistrationResponse, InvalidAuthenticationResponse

def _safe_weasyprint_url_fetcher(url, *args, **kwargs):
    """Restrict WeasyPrint URL fetching to inline base64 data:image URIs only (blocks SSRF & file:// LFI)."""
    if isinstance(url, str) and url.startswith('data:image/'):
        from weasyprint import default_url_fetcher
        return default_url_fetcher(url, *args, **kwargs)
    raise ValueError(f"Blocked external or local URL fetch in PDF renderer: {str(url)[:64]}")

def _safe_base64_image(raw_val):
    """Validate that a chart payload is strictly base64 image data (prevents HTML/attribute injection)."""
    if not raw_val or not isinstance(raw_val, str):
        return ''
    cleaned = raw_val.strip()
    if cleaned.startswith('data:image/png;base64,'):
        cleaned = cleaned.split(',', 1)[1]
    if len(cleaned) > 5 * 1024 * 1024:
        return ''
    if not re.fullmatch(r'[A-Za-z0-9+/=\s]+', cleaned):
        return ''
    return cleaned.replace('\n', '').replace('\r', '').replace(' ', '')

def generate_pdf(html_content, options=None):
    """Generate PDF using WeasyPrint (preferred, headless, sandboxed fetcher) or hardened pdfkit."""
    try:
        from weasyprint import HTML
        return HTML(string=html_content, url_fetcher=_safe_weasyprint_url_fetcher).write_pdf()
    except Exception as wp_err:
        logger.warning(f"WeasyPrint PDF generation failed or not installed: {wp_err}")

    try:
        import pdfkit
        safe_options = dict(options or {})
        safe_options.pop('enable-local-file-access', None)
        safe_options['disable-javascript'] = None
        safe_options['disable-external-links'] = None
        safe_options['load-error-handling'] = 'ignore'
        safe_options['load-media-error-handling'] = 'ignore'
        return pdfkit.from_string(html_content, False, options=safe_options)
    except OSError as e:
        if 'wkhtmltopdf' in str(e).lower():
            logger.error("wkhtmltopdf not installed on server.")
        raise Exception("PDF generation failed: No suitable PDF renderer (WeasyPrint / wkhtmltopdf) available.")
    except Exception as e:
        logger.error(f"PDF generation failed: {e}")
        raise

def _get_blockchain_network_info():
    chain_id = str(os.getenv('CHAIN_ID', '11155111')).strip()
    network_map = {
        '1': 'Ethereum Mainnet',
        '137': 'Polygon PoS Mainnet',
        '8453': 'Base Mainnet',
        '11155111': 'Ethereum Sepolia Testnet',
    }
    network_name = os.getenv('BLOCKCHAIN_NETWORK_NAME', '').strip() or network_map.get(chain_id, f'EVM Chain {chain_id}')
    contract_address = (os.getenv('CONTRACT_ADDRESS') or '').strip() or 'Configured on deployment'
    return network_name, chain_id, contract_address


def _format_x_post_url(author, post_id):
    clean_post_id = str(post_id or '').strip()
    clean_author = str(author or '').strip().lstrip('@')
    if not clean_post_id:
        return 'N/A'
    if clean_author:
        return f'https://x.com/{clean_author}/status/{clean_post_id}'
    return f'https://x.com/i/web/status/{clean_post_id}'


def _build_section_106b_appendix_html(esc, report_subject, operator_name, generated_at_str, fetched_records, stored_records, is_admin_report=False):
    network_name, chain_id, contract_address = _get_blockchain_network_info()

    fetched_rows_html = []
    for idx, r in enumerate(fetched_records, 1):
        if is_admin_report:
            post_id, author, captured_at, status_text = r[0], r[2], r[3], r[4] or 'Captured'
        else:
            post_id, author, captured_at = r[0], r[2], r[5]
            status_text = 'Hash Verified' if r[6] == 1 else 'Hash Mismatch Alert' if r[6] == 0 else 'Pending Anchor'
        source_url = _format_x_post_url(author, post_id)
        fetched_rows_html.append(
            f"<tr>"
            f"<td>{idx}</td>"
            f"<td><code>{esc(post_id)}</code></td>"
            f"<td style='word-break:break-all;'>{esc(source_url)}</td>"
            f"<td>{esc(captured_at)}</td>"
            f"<td>{esc(status_text)}</td>"
            f"</tr>"
        )

    fetched_table_html = (
        f"<table class='cert-table'>"
        f"<thead><tr><th>#</th><th>Post ID</th><th>Source X URL</th><th>Captured (UTC)</th><th>Status</th></tr></thead>"
        f"<tbody>{''.join(fetched_rows_html)}</tbody>"
        f"</table>"
        if fetched_rows_html else "<p>No captured X post records included in this filtered period.</p>"
    )

    stored_rows_html = []
    for idx, r in enumerate(stored_records, 1):
        evidence_uid, internal_hash, eth_tx, anchored_at = r[0], r[1], r[2], r[3]
        stored_rows_html.append(
            f"<tr>"
            f"<td>{idx}</td>"
            f"<td><code>{esc(evidence_uid)}</code></td>"
            f"<td style='word-break:break-all;'><code>{esc(internal_hash)}</code></td>"
            f"<td style='word-break:break-all;'><code>{esc(eth_tx)}</code></td>"
            f"<td>{esc(anchored_at)}</td>"
            f"</tr>"
        )

    stored_table_html = (
        f"<table class='cert-table'>"
        f"<thead><tr><th>#</th><th>Vault UID</th><th>SHA-256 Storage Hash</th><th>On-Chain Tx Hash</th><th>Anchored (UTC)</th></tr></thead>"
        f"<tbody>{''.join(stored_rows_html)}</tbody>"
        f"</table>"
        if stored_rows_html else "<p>No on-chain anchored records included in this filtered period.</p>"
    )

    return f"""
        <div class="cert-appendix">
            <div class="header">
                <h1>Appendix A: Draft Certificate of Electronic Evidence</h1>
                <p>Section 106B(4) of the Evidence Act (Cap 80, Laws of Kenya)</p>
                <div class="metadata">
                    Dossier Reference: {esc(report_subject)} | Generated (UTC): {esc(generated_at_str)}
                </div>
            </div>

            <div class="cert-notice">
                <strong>Important Legal Notice:</strong> This draft certificate is automatically populated with technical particulars from ChainForensix to assist complainants, investigators, and advocates preparing civil defamation pleadings, Computer Misuse and Cybercrimes Act (2018) filings, or DCI cybercrime complaints. Software alone cannot execute a statutory certificate; a responsible human operator, forensic examiner, or advocate must review, verify, complete, and sign this document before filing.
            </div>

            <h2>1. Identification of Electronic Records and Manner of Production</h2>
            <div class="evidence">
                <p><strong>Platform &amp; Official Domain:</strong> ChainForensix (https://chainforensix.com)</p>
                <p><strong>Workspace Account / Subject:</strong> {esc(operator_name)} ({esc(report_subject)})</p>
                <p><strong>Manner of Production:</strong> Public X (Twitter) post payloads, metadata, and media URLs were retrieved programmatically via the X v2 API, processed for text and image OCR extraction (English and Swahili via EasyOCR) and Afro-XLMR risk triage, encrypted at rest using AES, logged in a SHA-256 hash-chained audit trail, and rendered directly into this PDF dossier.</p>
                <p><strong>Captured Post Schedule ({len(fetched_rows_html)} records):</strong></p>
                {fetched_table_html}
            </div>

            <h2>2. Particulars of System and Cryptographic Integrity Controls</h2>
            <div class="evidence">
                <p><strong>Forensic Software Stack:</strong> ChainForensix Web Platform (Python Flask API, React 18 UI, Afro-XLMR + NCIC Act 2008 lexicon triage, EasyOCR)</p>
                <p><strong>Cryptographic Hashing Standard:</strong> SHA-256 record digests and hash-chained investigator audit logs</p>
                <p><strong>Blockchain Anchor Network:</strong> {esc(network_name)} (Chain ID: {esc(chain_id)})</p>
                <p><strong>Smart Contract Address:</strong> <code style="word-break:break-all;">{esc(contract_address)}</code></p>
                <p><strong>Official Verification Channels:</strong> support@chainforensix.com | contact@chainforensix.com</p>
                <p><strong>On-Chain Anchor Schedule ({len(stored_rows_html)} records):</strong></p>
                {stored_table_html}
            </div>

            <h2>3. Statutory Declaration (Section 106B(4) Evidence Act)</h2>
            <div class="evidence">
                <p>I, ______________________________________________________________, of National ID / Passport / Practice No. __________________________, holding the responsible position of ______________________________________________ in relation to the operation of the computer device and ChainForensix workspace account used to produce this electronic record, hereby certify as follows:</p>
                <ol class="cert-list">
                    <li>The electronic records and printouts contained in this Forensic Evidence Dossier were produced through the computer system and ChainForensix software described in Section 2 above from public X (Twitter) posts accessible at the recorded UTC timestamps.</li>
                    <li>During the material period when the electronic records were captured, stored, analyzed, and exported, the computer system and ChainForensix platform were operating properly and reliably, or any temporary interruption did not affect the electronic records or the accuracy of their contents.</li>
                    <li>The extracted text, metadata, SHA-256 cryptographic hashes, and blockchain transaction references (where anchored) reproduce the captured electronic records without alteration.</li>
                    <li>I confirm that the particulars stated in this certificate are true to the best of my knowledge, information, and belief.</li>
                </ol>
            </div>

            <h2>4. Verification and Signature</h2>
            <div class="evidence">
                <div class="sig-grid">
                    <div class="sig-field"><span class="sig-label">Full Name of Signatory:</span><div class="sig-line"></div></div>
                    <div class="sig-field"><span class="sig-label">Designation / Capacity:</span><div class="sig-line"></div></div>
                    <div class="sig-field"><span class="sig-label">Organization / Law Firm:</span><div class="sig-line"></div></div>
                    <div class="sig-field"><span class="sig-label">Place of Signing (City, Country):</span><div class="sig-line"></div></div>
                    <div class="sig-field"><span class="sig-label">Date of Signing:</span><div class="sig-line"></div></div>
                    <div class="sig-field"><span class="sig-label">Signature (and Official Stamp if applicable):</span><div class="sig-line"></div></div>
                </div>
            </div>
        </div>
    """


def _generate_pdf_safe(html_content, options=None):
    return generate_pdf(html_content, options)

# Initialize Logging (stdout for container dashboards + bounded rotating file)
_log_formatter = logging.Formatter('%(asctime)s - %(levelname)s - %(message)s')
_root_logger = logging.getLogger()
_root_logger.setLevel(logging.INFO)
if not _root_logger.handlers:
    _stream_handler = logging.StreamHandler(sys.stdout)
    _stream_handler.setFormatter(_log_formatter)
    _root_logger.addHandler(_stream_handler)
    try:
        _file_handler = RotatingFileHandler('forensic.log', maxBytes=5 * 1024 * 1024, backupCount=3, encoding='utf-8')
        _file_handler.setFormatter(_log_formatter)
        _root_logger.addHandler(_file_handler)
    except Exception:
        pass
logger = logging.getLogger(__name__)

load_dotenv()

from store_blockchain import (
    store_evidence, get_evidence, get_evidence_by_tx_hash, generate_evidence_hash
)

import hashlib
import time
from crypto_utils import encrypt_field, decrypt_field

_USE_HF_ONLY = os.getenv("FLASK_ENV") == "production" or os.getenv("USE_HF_API", "").lower() == "true"

# Heavy dependencies - skip eager loading in HF/production mode to avoid boot timeouts & OOM
tokenizer = None
model = None
torch = None
emoji = None
HAS_LOCAL_AI = False
ocr_reader = None
device = None

try:
    import emoji as _emoji_mod
    emoji = _emoji_mod
except ImportError:
    emoji = None

if not _USE_HF_ONLY:
    try:
        from transformers import AutoTokenizer, AutoModelForSequenceClassification
        import torch as _torch_mod
        torch = _torch_mod
        HAS_LOCAL_AI = True
    except ImportError:
        HAS_LOCAL_AI = False

    try:
        import easyocr
        logger.info("Initializing EasyOCR reader (en, sw) on CPU...")
        ocr_reader = easyocr.Reader(['en', 'sw'], gpu=False)
        logger.info("EasyOCR initialized successfully")
    except Exception as e:
        logger.warning(f"Local EasyOCR unavailable (falling back gracefully): {e}")
        ocr_reader = None

    if HAS_LOCAL_AI:
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        try:
            MODEL_PATH = "models/afro_xlmr_forensics"
            if os.path.exists(MODEL_PATH):
                tokenizer = AutoTokenizer.from_pretrained(MODEL_PATH)
                model = AutoModelForSequenceClassification.from_pretrained(MODEL_PATH).to(device)
                model.eval()
                logger.info("Forensic model loaded successfully")
            else:
                logger.warning(f"Model path {MODEL_PATH} not found. Local inference disabled.")
                model = None
        except Exception as e:
            logger.error(f"Local model loading failed: {e}")
            model = None

app = Flask(__name__)
# Trust single reverse proxy hop (Render/Vercel/Nginx) so rate limiting & audit logs use real client IPs
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB request cap to prevent OOM

allowed_origins = [
    "https://chainforensix.com",
    "https://www.chainforensix.com",
    "https://forensic-tool-project.vercel.app",
    "https://forensictoolproject.onrender.com"
]
# In development, allow both localhost and 127.0.0.1 on common ports
if os.getenv("FLASK_ENV") == "development" or (not os.getenv("FLASK_ENV") and not os.getenv("RENDER")):
    allowed_origins.extend([
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5000",
        "http://127.0.0.1:5000"
    ])
CORS(app, resources={r"/*": {"origins": allowed_origins}}, supports_credentials=True)

@app.after_request
def set_security_headers(response):
    csp = (
        "default-src 'self'; "
        "script-src 'self'; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com; "
        "img-src 'self' data: https: blob:; "
        "connect-src 'self' https://forensictoolproject.onrender.com https://sepolia.etherscan.io"
    )
    
    # Allow local API connections in dev mode
    if os.getenv("FLASK_ENV") == "development" or (not os.getenv("FLASK_ENV") and not os.getenv("RENDER")):
        csp += " http://localhost:5000 http://127.0.0.1:5000"
        
    csp += "; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    response.headers['Content-Security-Policy'] = csp
    response.headers['X-Frame-Options'] = 'DENY'
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    response.headers['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=()'
    if request.is_secure or os.getenv("FLASK_ENV") == "production" or os.getenv("RENDER"):
        response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
    return response

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        "status": "healthy",
        "service": "ChainForensix API"
    }), 200


raw_secret = os.getenv('SECRET_KEY')
if not raw_secret:
    if os.getenv('FLASK_ENV') == 'production' or os.getenv('RENDER'):
        logger.critical("SECRET_KEY not set in production! Generating ephemeral key — set SECRET_KEY in environment.")
        raw_secret = secrets.token_hex(32)
    else:
        raw_secret = 'dev-secret-key-local-only'
app.config['SECRET_KEY'] = raw_secret

SESSION_TIMEOUT_HOURS = int(os.getenv('SESSION_TIMEOUT_HOURS', 24))
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15
PASSWORD_HISTORY_SIZE = 5
FORCE_PASSWORD_CHANGE_DAYS = 90

# Simple CAPTCHA generator with TTL eviction (prevents unbounded memory growth)
CAPTCHA_CODE = {}
CAPTCHA_TTL_SECONDS = 600
CAPTCHA_MAX_ENTRIES = 500
_captcha_lock = threading.Lock()

def _prune_captchas():
    now_ts = time.time()
    expired = [k for k, v in CAPTCHA_CODE.items() if now_ts - v[1] > CAPTCHA_TTL_SECONDS]
    for k in expired:
        CAPTCHA_CODE.pop(k, None)
    while len(CAPTCHA_CODE) >= CAPTCHA_MAX_ENTRIES:
        oldest_key = next(iter(CAPTCHA_CODE))
        CAPTCHA_CODE.pop(oldest_key, None)

def generate_captcha():
    num1 = secrets.randbelow(10) + 1
    num2 = secrets.randbelow(10) + 1
    op = secrets.choice(['+', '-', '*'])
    if op == '+':
        answer = num1 + num2
    elif op == '-':
        answer = num1 - num2
    else:
        answer = num1 * num2
    code = f"{num1} {op} {num2}"
    captcha_id = secrets.token_hex(8)
    with _captcha_lock:
        _prune_captchas()
        CAPTCHA_CODE[captcha_id] = (answer, time.time())
    return captcha_id, code

def verify_captcha(captcha_id, user_answer):
    with _captcha_lock:
        _prune_captchas()
        entry = CAPTCHA_CODE.get(captcha_id)
        if not entry:
            return False
        try:
            correct = str(entry[0]) == str(user_answer).strip()
            if correct:
                CAPTCHA_CODE.pop(captcha_id, None)
            return correct
        except Exception:
            return False

limiter = Limiter(
    app=app,
    key_func=get_remote_address,
    default_limits=["200 per day", "50 per hour"]
)

# Forensic Lexicons for Personalization (deduplicated; matched with word boundaries)
NCIC_LEXICON = [
    "Hatupangwingwi", "Mende", "Chunga Kura", "Kama noma noma",
    "Kwekwe", "Madoa doa", "Operation Linda Kura", "Watu wa kurusha mawe",
    "Watajua hawajui", "Wabara waende kwao", "Wakuja", "Fumigation"
]

DEFAMATORY_MARKERS = [
    "thief", "corrupt", "cartel", "mafia", "scammer", "conman", "mwizi",
    "fake", "fraud", "liar", "muongo", "character assassination", "poison",
    "jinxed", "betrayed", "stole", "wezi", "wafisadi"
]

SECURITY_THREATS = [
    "kill", "kuua", "wauaji", "bomb", "attack", "al-shabaab", "terror", "violence",
    "mapinduzi", "revolution", "overthrow", "planning an attack", "planning violence"
]

SAFE_SIGNIFIERS = [
    "think", "opinion", "debate", "agree", "disagree", "policy", "news",
    "discussion", "report", "fact", "together", "peace"
]

def _compile_lexicon(words):
    return [(w, re.compile(r'(?<!\w)' + re.escape(w) + r'(?!\w)', re.IGNORECASE)) for w in words]

_NCIC_PATTERNS = _compile_lexicon(NCIC_LEXICON)
_DEFAM_PATTERNS = _compile_lexicon(DEFAMATORY_MARKERS)
_SECURITY_PATTERNS = _compile_lexicon(SECURITY_THREATS)
_SAFE_PATTERNS = _compile_lexicon(SAFE_SIGNIFIERS)

def extract_forensic_markers(text):
    text_str = str(text or "")
    found_ncic = [word for word, pat in _NCIC_PATTERNS if pat.search(text_str)]
    found_defam = [word for word, pat in _DEFAM_PATTERNS if pat.search(text_str)]
    found_security = [word for word, pat in _SECURITY_PATTERNS if pat.search(text_str)]
    found_safe = [word for word, pat in _SAFE_PATTERNS if pat.search(text_str)]
    
    # Capture handles
    found_entities = re.findall(r'@\w+', text_str)
    
    # Capture potential Proper Names (Sequences of Title Case words, excluding common sentence starters)
    _STOP_NAMES = {"The", "This", "That", "These", "Those", "Today", "Tomorrow", "Yesterday", "When", "Where", "What", "Why", "How", "Here", "There", "Just", "Breaking", "Update", "Sasa", "Habari"}
    names = [n for n in re.findall(r'\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b', text_str) if n not in _STOP_NAMES]
    unique_names = list(set(names))
    
    # Capture Hashtags
    hashtags = re.findall(r'#\w+', text_str)
    
    return {
        "ncic": list(set(found_ncic)),
        "defamatory": list(set(found_defam)),
        "security": list(set(found_security)),
        "safe": list(set(found_safe)),
        "entities": list(set(found_entities)),
        "names": unique_names,
        "hashtags": hashtags
    }

def clean_for_ai(text):
    text = str(text or "")
    if emoji:
        text = emoji.demojize(text)
    text = re.sub(r'@\w+', '@user', text)
    text = re.sub(r'http\S+|www\S+|https\S+', '', text, flags=re.MULTILINE)
    return text.strip()

_VIDEO_URL_PATTERN = re.compile(r'(\.mp4|\.m3u8|\.mov|\.webm|/ext_tw_video/|/amplify_video/|video\.twimg\.com)', re.IGNORECASE)
_MAX_OCR_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB per image cap

def _is_video_url(url):
    return bool(_VIDEO_URL_PATTERN.search(str(url or '')))

def process_visual_content(media_urls):
    if not media_urls:
        return {"text": "", "found": False, "status": "no_media"}
        
    image_urls = [u for u in media_urls if u and not _is_video_url(u)]
    if not image_urls:
        return {"text": "", "found": False, "status": "video_only_skipped"}

    if ocr_reader is None:
        logger.warning("OCR process requested but reader is not initialized")
        return {"text": "", "found": False, "status": "service_unavailable"}
    
    extracted_text = []
    found_any_text = False
    
    for url in image_urls[:5]:
        try:
            with requests.get(url, timeout=10, stream=True) as resp:
                if resp.status_code != 200:
                    continue
                content_type = (resp.headers.get('Content-Type') or '').lower()
                if content_type and not content_type.startswith('image/'):
                    logger.info(f"Skipping non-image media URL ({content_type})")
                    continue
                chunks = []
                total_bytes = 0
                for chunk in resp.iter_content(chunk_size=65536):
                    total_bytes += len(chunk)
                    if total_bytes > _MAX_OCR_IMAGE_BYTES:
                        logger.warning(f"Skipping oversized image (>10MB) during OCR: {url[:80]}")
                        chunks = None
                        break
                    chunks.append(chunk)
                if not chunks:
                    continue
                image_bytes = b"".join(chunks)
                results = ocr_reader.readtext(image_bytes)
                text = " ".join([res[1] for res in results])
                if text.strip():
                    extracted_text.append(text.strip())
                    found_any_text = True
        except Exception as e:
            logger.error(f"OCR failed for {url[:80]}: {e}")
            
    return {
        "text": " | ".join(extracted_text) if extracted_text else "",
        "found": found_any_text,
        "status": "extracted" if found_any_text else "no_text_detected"
    }

def _parse_hf_label_index(label):
    label_str = str(label or '').strip()
    if '_' in label_str and label_str.split('_')[-1].isdigit():
        return int(label_str.split('_')[-1])
    lower = label_str.lower()
    if 'hate' in lower:
        return 2
    if 'defam' in lower or 'offens' in lower or 'toxic' in lower:
        return 1
    if 'safe' in lower or 'normal' in lower or 'neither' in lower:
        return 0
    return None

def predict_defamatory(text):
    # Determine if we should use HF API (Always in Prod if local libs missing or explicitly requested)
    is_prod = os.getenv("FLASK_ENV") == "production"
    use_hf = is_prod or not HAS_LOCAL_AI or os.getenv("USE_HF_API", "").lower() == "true" or model is None

    confidences = [0.0, 0.0, 0.0]
    hf_success = False

    if use_hf:
        logger.info("Running inference via Hugging Face API...")
        hf_token = os.getenv('HF_TOKEN') or os.getenv('HUGGINGFACE_TOKEN')
        hf_headers = {"Authorization": f"Bearer {hf_token}"} if hf_token else {}
        payload = {"inputs": str(text or "")[:1500], "options": {"wait_for_model": True}}

        endpoints = [
            "https://router.huggingface.co/hf-inference/models/Brayo44/afro_xlmr_forensics",
        ]

        for api_url in endpoints:
            try:
                response = requests.post(api_url, headers=hf_headers, json=payload, timeout=20)
                
                # If model is cold/loading (503), perform a short bounded wait and retry once
                if response.status_code == 503:
                    wait_time = response.json().get('estimated_time', 6) if response.headers.get('content-type', '').startswith('application/json') else 6
                    wait_seconds = min(max(int(wait_time), 2), 8)
                    logger.info(f"Model is loading on HF. Waiting {wait_seconds}s before retry...")
                    time.sleep(wait_seconds)
                    response = requests.post(api_url, headers=hf_headers, json=payload, timeout=20)

                if response.status_code == 200:
                    output = response.json()
                    inner = output[0] if isinstance(output, list) and output and isinstance(output[0], list) else output
                    if isinstance(inner, list) and inner:
                        parsed_any = False
                        for item in inner:
                            label_idx = _parse_hf_label_index(item.get('label'))
                            if label_idx is not None and 0 <= label_idx < 3:
                                confidences[label_idx] = float(item['score'])
                                parsed_any = True
                        if parsed_any:
                            hf_success = True
                            break
                    else:
                        logger.warning(f"Unexpected HF output format from {api_url}: {str(output)[:200]}")
                else:
                    logger.warning(f"HF API {api_url} returned status {response.status_code}: {response.text[:200]}")
            except Exception as e:
                logger.warning(f"HF API endpoint {api_url} failed: {e}")

    if not use_hf:
        # Local Inference
        try:
            cleaned_text = clean_for_ai(text)
            inputs = tokenizer(cleaned_text, return_tensors="pt", truncation=True, padding=True, max_length=256).to(device)
            with torch.no_grad():
                outputs = model(**inputs)
                prob = torch.nn.functional.softmax(outputs.logits, dim=-1)
                confidences = prob[0].tolist()
                hf_success = True
        except Exception as e:
            logger.error(f"Local Inference Failed: {e}")

    # Common Logic for Verdict and Justification
    categories = ["Safe", "Defamatory", "Hate Speech"]
    HATE_THRESHOLD = 0.45
    DEFAM_THRESHOLD = 0.25
    markers = extract_forensic_markers(text)

    # Fallback heuristic ONLY if neural inference is unavailable — explicitly flagged via degraded_mode=True
    if not hf_success:
        logger.warning("Neural inference unavailable; executing degraded Lexicon Forensic Fallback classifier.")
        ncic_count = len(markers.get('ncic', []))
        sec_count = len(markers.get('security', []))
        defam_count = len(markers.get('defamatory', []))
        safe_count = len(markers.get('safe', []))

        hate_score = min(ncic_count * 0.4 + sec_count * 0.45, 0.95)
        defam_score = min(defam_count * 0.35, 0.90)
        safe_score = max(0.85 - (hate_score + defam_score), 0.10) if (hate_score > 0 or defam_score > 0) else min(0.65 + safe_count * 0.15, 0.98)

        total = hate_score + defam_score + safe_score
        confidences = [safe_score / total, defam_score / total, hate_score / total]

    if confidences[2] > HATE_THRESHOLD:
        top_class = 2
    elif confidences[1] > DEFAM_THRESHOLD:
        top_class = 1
    else:
        top_class = 0
        
    result_category = categories[top_class]
    flag = top_class > 0
    
    def generate_granular_justification(cat, score):
        cat_lower = cat.lower().replace(" ", "_")
        subjects = f" targeting {', '.join(markers['entities'] + markers['names'])}" if (markers['entities'] or markers['names']) else ""
        
        if cat_lower == "hate_speech":
            if score > HATE_THRESHOLD:
                specifics = f" Critical markers: {', '.join(markers['ncic'] + markers['security'])}." if (markers['ncic'] or markers['security']) else ""
                return f"Elevated probability of incitement or prohibited speech patterns.{specifics}{subjects}"
            return "Low-level discourse markers, below threshold."
        elif cat_lower == "defamatory":
            if score > DEFAM_THRESHOLD:
                specifics = f" Markers: {', '.join(markers['defamatory'])}." if markers['defamatory'] else ""
                return f"Elevated offensive or potentially reputation-harming indicators.{specifics}{subjects}"
            return "Suggestive sentiment, below threshold."
        if cat_lower == "safe":
            specifics = f" Found neutral markers: {', '.join(markers['safe'])}." if markers['safe'] else ""
            mentions = f" Discussing {', '.join(markers['hashtags'] + markers['entities'] + markers['names'])}." if (markers['entities'] or markers['names'] or markers['hashtags']) else ""
            return f"Standard social discourse or objective reporting.{specifics}{mentions}".strip()

    all_justifications = {
        "safe": generate_granular_justification("Safe", confidences[0]),
        "defamatory": generate_granular_justification("Defamatory", confidences[1]),
        "hate_speech": generate_granular_justification("Hate Speech", confidences[2])
    }

    engine_name = 'HF-Cloud' if (use_hf and hf_success) else ('Lexicon-Fallback' if not hf_success else 'Local-AfroXLMR')
    justification_text = all_justifications[result_category.lower().replace(" ", "_")]
    if not hf_success:
        justification_text = f"[Degraded Mode — Lexicon Fallback; Hugging Face model unreachable] {justification_text}"

    return {
        "is_defamatory": flag,
        "category": result_category,
        "confidence": confidences[top_class],
        "degraded_mode": not hf_success,
        "inference_engine": engine_name,
        "justification": justification_text,
        "all_scores": {"safe": confidences[0], "defamatory": confidences[1], "hate_speech": confidences[2]},
        "all_justifications": all_justifications,
        "technical_justification": f"{engine_name} analyzed {len(str(text or ''))} chars. Markers: {sum(len(v) for v in markers.values())}."
    }

def _get_x_headers():
    token = os.getenv("X_BEARER_TOKEN")
    if not token:
        return None
    return {"Authorization": f"Bearer {token}"}

bearer_token = os.getenv("X_BEARER_TOKEN")
if not bearer_token:
    logger.warning("X_BEARER_TOKEN not set in environment; X fetch/search endpoints will return 503 until configured.")
headers = {"Authorization": f"Bearer {bearer_token}"} if bearer_token else {}

BREVO_API_KEY = os.getenv("BREVO_API_KEY")

def send_forensic_email(email, token, email_type="activation"):
    frontend_url = os.getenv("FRONTEND_URL", "https://chainforensix.com").rstrip('/')
    endpoint = 'activate' if email_type == 'activation' else 'reset-password'
    link = f"{frontend_url}/{endpoint}?token={token}"

    if not BREVO_API_KEY:
        if os.getenv("FLASK_ENV") == "development" or not os.getenv("RENDER"):
            logger.warning(f"BREVO_API_KEY not set — email delivery skipped in local mode for {email_type}")
        else:
            logger.error(f"BREVO_API_KEY not set in production — cannot send {email_type} email")
        return
    
    subject = "Activate Your ChainForensix Account" if email_type == "activation" else "Reset Your ChainForensix Password"
    title = "Account Activation" if email_type == "activation" else "Password Reset"
    button_text = "Activate My Account" if email_type == "activation" else "Reset My Password"
    footer_text = "If you didn't request this, please ignore this email."

    url = "https://api.brevo.com/v3/smtp/email"
    sender_email = os.getenv("SENDER_EMAIL", "briannjoki619@gmail.com")
    payload = {
        "sender": {"name": "ChainForensix Support", "email": sender_email},
        "to": [{"email": email}],
        "subject": subject,
        "htmlContent": f"""
        <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8fafc;">
            <div style="background: white; padding: 40px; border-radius: 16px; border: 1px solid #e2e8f0; text-align: center;">
                <h1 style="color: #06b6d4; font-size: 24px; font-weight: 800; tracking-tighter: -0.05em;">ChainForensix</h1>
                <h2 style="color: #0f172a; margin: 30px 0;">{title}</h2>
                <p style="font-size: 16px; color: #475569; line-height: 1.6;">
                    Please click the button below to proceed with your {email_type}.
                </p>
                <a href="{html_lib.escape(link, quote=True)}" 
                   style="display: inline-block; margin: 30px 0; padding: 16px 32px; background: #06b6d4; color: white; text-decoration: none; font-weight: bold; font-size: 16px; border-radius: 8px;">
                    {button_text}
                </a>
                <p style="color: #94a3b8; font-size: 12px; margin-top: 40px;">
                    This link expires in 1 hour.<br>
                    {footer_text}
                </p>
            </div>
        </body>
        </html>
        """
    }

    brevo_headers = {"accept": "application/json", "api-key": BREVO_API_KEY, "content-type": "application/json"}
    try:
        response = requests.post(url, json=payload, headers=brevo_headers, timeout=15)
        if response.status_code in [200, 201]:
            logger.info(f"{email_type} email successfully sent to {email}")
        else:
            logger.error(f"Brevo error {response.status_code}: {response.text[:200]}")
    except Exception as e:
        logger.error(f"Failed to send {email_type} email: {e}")

DATABASE_URL = os.getenv('DATABASE_URL')
SQLITE_DB_PATH = os.getenv('SQLITE_DB_PATH', 'forensic.db')

try:
    import psycopg2
    HAS_PSYCOPG2 = True
except ImportError:
    psycopg2 = None
    HAS_PSYCOPG2 = False

def _is_integrity_error(exc):
    if isinstance(exc, sqlite3.IntegrityError):
        return True
    if HAS_PSYCOPG2 and psycopg2 is not None and isinstance(exc, psycopg2.IntegrityError):
        return True
    return False

class PostgresCursorWrapper:
    def __init__(self, cursor):
        self.cursor = cursor
        self._lastrowid = None

    def _format_query(self, query):
        # Escape literal % (e.g. LIKE 'login_%') before converting ? placeholders to %s
        return query.replace('%', '%%').replace('?', '%s')

    def execute(self, query, params=None):
        formatted_query = self._format_query(query)
        clean_q = formatted_query.strip()
        if clean_q.upper().startswith('INSERT INTO') and 'RETURNING' not in clean_q.upper():
            q_returning = clean_q.rstrip(';') + ' RETURNING id'
            try:
                self.cursor.execute('SAVEPOINT sp_insert_returning')
                if params is None:
                    res = self.cursor.execute(q_returning)
                else:
                    p = tuple(params) if isinstance(params, list) else params
                    res = self.cursor.execute(q_returning, p)
                try:
                    row = self.cursor.fetchone()
                    if row:
                        self._lastrowid = row[0]
                except Exception:
                    self._lastrowid = None
                self.cursor.execute('RELEASE SAVEPOINT sp_insert_returning')
                return res
            except Exception:
                # Roll back ONLY the savepoint so PostgreSQL does not abort the outer transaction
                try:
                    self.cursor.execute('ROLLBACK TO SAVEPOINT sp_insert_returning')
                    self.cursor.execute('RELEASE SAVEPOINT sp_insert_returning')
                except Exception:
                    pass

        if params is None:
            return self.cursor.execute(formatted_query)
        if isinstance(params, list):
            params = tuple(params)
        return self.cursor.execute(formatted_query, params)

    def executemany(self, query, seq_of_params):
        formatted_query = self._format_query(query)
        return self.cursor.executemany(formatted_query, seq_of_params)

    def fetchone(self):
        return self.cursor.fetchone()

    def fetchall(self):
        return self.cursor.fetchall()

    def fetchmany(self, size=None):
        return self.cursor.fetchmany(size) if size else self.cursor.fetchmany()

    @property
    def rowcount(self):
        return self.cursor.rowcount

    @property
    def lastrowid(self):
        if self._lastrowid is not None:
            return self._lastrowid
        return getattr(self.cursor, 'lastrowid', None)

    def close(self):
        self.cursor.close()

    def __iter__(self):
        return iter(self.cursor)

class PostgresConnectionWrapper:
    def __init__(self, conn):
        self.conn = conn

    def cursor(self):
        return PostgresCursorWrapper(self.conn.cursor())

    def commit(self):
        self.conn.commit()

    def rollback(self):
        self.conn.rollback()

    def close(self):
        self.conn.close()

_orig_sqlite_connect = sqlite3.connect

def get_db(db_path=None):
    if DATABASE_URL and HAS_PSYCOPG2:
        pg_url = DATABASE_URL
        if pg_url.startswith('postgres://'):
            pg_url = pg_url.replace('postgres://', 'postgresql://', 1)
        raw_conn = psycopg2.connect(pg_url, connect_timeout=10)
        return PostgresConnectionWrapper(raw_conn)
    target = db_path if (db_path and db_path != 'forensic.db') else SQLITE_DB_PATH
    conn = _orig_sqlite_connect(target, timeout=15.0)
    try:
        conn.execute('PRAGMA busy_timeout = 15000')
        conn.execute('PRAGMA journal_mode = WAL')
        conn.execute('PRAGMA foreign_keys = ON')
    except Exception:
        pass
    return conn

sqlite3.connect = get_db

def init_db():
    if DATABASE_URL and HAS_PSYCOPG2:
        pg_url = DATABASE_URL
        if pg_url.startswith('postgres://'):
            pg_url = pg_url.replace('postgres://', 'postgresql://', 1)
        raw_conn = psycopg2.connect(pg_url)
        cur = raw_conn.cursor()
        cur.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            username VARCHAR(255) UNIQUE NOT NULL,
            password TEXT NOT NULL,
            email TEXT,
            is_active INTEGER DEFAULT 0,
            is_admin INTEGER DEFAULT 0,
            account_status VARCHAR(50) DEFAULT 'active',
            failed_attempts INTEGER DEFAULT 0,
            lockout_until TEXT,
            password_history TEXT,
            last_password_change TEXT,
            last_login TEXT,
            last_login_ip TEXT,
            force_password_change INTEGER DEFAULT 0,
            recovery_key_hash TEXT DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS webauthn_credentials (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id),
            credential_id TEXT UNIQUE NOT NULL,
            public_key TEXT NOT NULL,
            sign_count INTEGER DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS webauthn_challenges (
            challenge_id TEXT PRIMARY KEY,
            challenge TEXT NOT NULL,
            user_id INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS fetched_evidence (
            id SERIAL PRIMARY KEY,
            user_id INTEGER,
            post_id TEXT,
            content TEXT,
            author_username TEXT,
            created_at TEXT,
            media_urls TEXT,
            timestamp TEXT,
            verified INTEGER,
            is_defamatory INTEGER DEFAULT 0,
            category TEXT,
            confidence DOUBLE PRECISION,
            engagement TEXT
        );
        CREATE TABLE IF NOT EXISTS audit_logs (
            id SERIAL PRIMARY KEY,
            user_id INTEGER,
            action TEXT,
            details TEXT,
            ip_address TEXT,
            timestamp TEXT,
            prev_hash TEXT,
            entry_hash TEXT
        );
        CREATE TABLE IF NOT EXISTS stored_evidence (
            id SERIAL PRIMARY KEY,
            user_id INTEGER REFERENCES users(id),
            evidence_id TEXT,
            tx_hash TEXT,
            eth_tx_hash TEXT,
            post_id TEXT,
            timestamp TEXT
        );
        CREATE TABLE IF NOT EXISTS requests_log (
            id SERIAL PRIMARY KEY,
            user_id INTEGER REFERENCES users(id),
            request_type TEXT,
            timestamp TEXT
        );
        CREATE TABLE IF NOT EXISTS chatbot_conversations (
            id SERIAL PRIMARY KEY,
            session_id TEXT NOT NULL,
            role TEXT NOT NULL,
            message TEXT NOT NULL,
            page_context TEXT,
            escalated INTEGER DEFAULT 0,
            timestamp TEXT
        );
        CREATE TABLE IF NOT EXISTS expert_appointments (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            phone TEXT,
            topic TEXT,
            preferred_date TEXT,
            preferred_time TEXT,
            message TEXT,
            status TEXT DEFAULT 'pending',
            created_at TEXT
        );
        CREATE TABLE IF NOT EXISTS payment_transactions (
            id SERIAL PRIMARY KEY,
            reference TEXT UNIQUE,
            checkout_request_id TEXT,
            merchant_request_id TEXT,
            provider TEXT NOT NULL,
            phone TEXT,
            email TEXT,
            donor_name TEXT,
            amount INTEGER NOT NULL,
            currency TEXT DEFAULT 'KES',
            purpose TEXT,
            status TEXT DEFAULT 'pending',
            receipt_number TEXT,
            result_desc TEXT,
            created_at TEXT,
            updated_at TEXT
        );
        CREATE TABLE IF NOT EXISTS revoked_tokens (
            jti TEXT PRIMARY KEY,
            revoked_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS user_reviews (
            id SERIAL PRIMARY KEY,
            reviewer_name TEXT NOT NULL,
            reviewer_role TEXT,
            reviewer_email TEXT,
            rating INTEGER NOT NULL,
            comment TEXT NOT NULL,
            is_verified_user INTEGER DEFAULT 0,
            is_published INTEGER DEFAULT 1,
            created_at TEXT NOT NULL
        );
        ''')
        raw_conn.commit()
        cur.close()
        raw_conn.close()
        return

    conn = _orig_sqlite_connect(SQLITE_DB_PATH, timeout=15.0)
    try:
        conn.execute('PRAGMA journal_mode = WAL')
        conn.execute('PRAGMA busy_timeout = 15000')
    except Exception:
        pass
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        email TEXT,
        is_active INTEGER DEFAULT 0,
        is_admin INTEGER DEFAULT 0,
        account_status TEXT DEFAULT 'active',
        failed_attempts INTEGER DEFAULT 0,
        lockout_until TEXT,
        password_history TEXT,
        last_password_change TEXT,
        last_login TEXT,
        last_login_ip TEXT,
        force_password_change INTEGER DEFAULT 0,
        recovery_key_hash TEXT DEFAULT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')
    
    columns = [row[1] for row in c.execute('PRAGMA table_info(users)').fetchall()]
    if 'is_admin' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0')
    if 'account_status' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN account_status TEXT DEFAULT "active"')
    if 'failed_attempts' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN failed_attempts INTEGER DEFAULT 0')
    if 'lockout_until' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN lockout_until TEXT')
    if 'password_history' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN password_history TEXT')
    if 'last_password_change' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN last_password_change TEXT')
    if 'last_login' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN last_login TEXT')
    if 'last_login_ip' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN last_login_ip TEXT')
    if 'force_password_change' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN force_password_change INTEGER DEFAULT 0')
    if 'recovery_key_hash' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN recovery_key_hash TEXT DEFAULT NULL')
        
    c.execute('''CREATE TABLE IF NOT EXISTS webauthn_credentials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        credential_id TEXT UNIQUE NOT NULL,
        public_key TEXT NOT NULL,
        sign_count INTEGER DEFAULT 0,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )''')
    
    c.execute('''CREATE TABLE IF NOT EXISTS webauthn_challenges (
        challenge_id TEXT PRIMARY KEY,
        challenge TEXT NOT NULL,
        user_id INTEGER,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')
    
    c.execute('''CREATE TABLE IF NOT EXISTS fetched_evidence (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        post_id TEXT,
        content TEXT,
        author_username TEXT,
        created_at TEXT,
        media_urls TEXT,
        timestamp TEXT,
        verified INTEGER,
        is_defamatory INTEGER DEFAULT 0,
        category TEXT,
        confidence REAL,
        engagement TEXT
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        action TEXT,
        details TEXT,
        ip_address TEXT,
        timestamp TEXT,
        prev_hash TEXT,
        entry_hash TEXT
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS stored_evidence (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        evidence_id TEXT,
        tx_hash TEXT,
        eth_tx_hash TEXT,
        timestamp TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id)
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS requests_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        request_type TEXT,
        timestamp TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id)
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS chatbot_conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        role TEXT NOT NULL,
        message TEXT NOT NULL,
        page_context TEXT,
        escalated INTEGER DEFAULT 0,
        timestamp TEXT
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS expert_appointments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT,
        topic TEXT,
        preferred_date TEXT,
        preferred_time TEXT,
        message TEXT,
        status TEXT DEFAULT 'pending',
        created_at TEXT
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS payment_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reference TEXT UNIQUE,
        checkout_request_id TEXT,
        merchant_request_id TEXT,
        provider TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        donor_name TEXT,
        amount INTEGER NOT NULL,
        currency TEXT DEFAULT 'KES',
        purpose TEXT,
        status TEXT DEFAULT 'pending',
        receipt_number TEXT,
        result_desc TEXT,
        created_at TEXT,
        updated_at TEXT
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS revoked_tokens (
        jti TEXT PRIMARY KEY,
        revoked_at TEXT NOT NULL
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS user_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reviewer_name TEXT NOT NULL,
        reviewer_role TEXT,
        reviewer_email TEXT,
        rating INTEGER NOT NULL,
        comment TEXT NOT NULL,
        is_verified_user INTEGER DEFAULT 0,
        is_published INTEGER DEFAULT 1,
        created_at TEXT NOT NULL
    )''')
    c.execute('PRAGMA table_info(users)')
    columns = [row[1] for row in c.fetchall()]
    if 'is_active' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN is_active INTEGER DEFAULT 0')
    if 'email' not in columns:
        c.execute('ALTER TABLE users ADD COLUMN email TEXT')
    columns = [row[1] for row in c.execute('PRAGMA table_info(fetched_evidence)').fetchall()]
    if 'verified' not in columns:
        c.execute('ALTER TABLE fetched_evidence ADD COLUMN verified INTEGER')
    if 'is_defamatory' not in columns:
        c.execute('ALTER TABLE fetched_evidence ADD COLUMN is_defamatory INTEGER DEFAULT 0')
    if 'category' not in columns:
        c.execute('ALTER TABLE fetched_evidence ADD COLUMN category TEXT')
    if 'confidence' not in columns:
        c.execute('ALTER TABLE fetched_evidence ADD COLUMN confidence REAL')
    if 'engagement' not in columns:
        c.execute('ALTER TABLE fetched_evidence ADD COLUMN engagement TEXT')

    columns = [row[1] for row in c.execute('PRAGMA table_info(stored_evidence)').fetchall()]
    if 'eth_tx_hash' not in columns:
        c.execute('ALTER TABLE stored_evidence ADD COLUMN eth_tx_hash TEXT')
    if 'post_id' not in columns:
        c.execute('ALTER TABLE stored_evidence ADD COLUMN post_id TEXT')
    
    c.execute('UPDATE fetched_evidence SET is_defamatory = 0 WHERE is_defamatory IS NULL')
    
    c.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='audit_logs'")
    if not c.fetchone():
        c.execute('''CREATE TABLE audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            action TEXT,
            details TEXT,
            ip_address TEXT,
            timestamp TEXT,
            prev_hash TEXT,
            entry_hash TEXT
        )''')
    
    try:
        columns = [row[1] for row in c.execute('PRAGMA table_info(users)').fetchall()]
        if 'failed_attempts' not in columns:
            c.execute('ALTER TABLE users ADD COLUMN failed_attempts INTEGER DEFAULT 0')
        if 'lockout_until' not in columns:
            c.execute('ALTER TABLE users ADD COLUMN lockout_until TEXT')
        if 'password_history' not in columns:
            c.execute('ALTER TABLE users ADD COLUMN password_history TEXT')
        if 'last_password_change' not in columns:
            c.execute('ALTER TABLE users ADD COLUMN last_password_change TEXT')
        if 'last_login' not in columns:
            c.execute('ALTER TABLE users ADD COLUMN last_login TEXT')
        if 'last_login_ip' not in columns:
            c.execute('ALTER TABLE users ADD COLUMN last_login_ip TEXT')
        conn.commit()
    except Exception as e:
        logger.warning(f"Could not add security columns: {e}")
    
    conn.commit()
    conn.close()

_audit_lock = threading.Lock()

def log_audit(user_id, action, details):
    """
    Log a user action with tamper-evident hash chaining (serialized across threads).
    """
    conn = None
    try:
        timestamp = datetime.now(timezone.utc).isoformat()
        ip_address = request.remote_addr if request else "unknown"
        
        with _audit_lock:
            conn = sqlite3.connect('forensic.db')
            c = conn.cursor()
            
            # Get the hash of the last entry to chain
            c.execute('SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1')
            row = c.fetchone()
            prev_hash = row[0] if row else "GENESIS_BLOCK"
            
            # Canonical JSON preimage prevents delimiter-collision ambiguity
            entry_data = json.dumps(
                [prev_hash, str(user_id), str(action), str(details), timestamp, str(ip_address)],
                separators=(',', ':')
            )
            entry_hash = hashlib.sha256(entry_data.encode('utf-8')).hexdigest()
            
            c.execute(
                'INSERT INTO audit_logs (user_id, action, details, ip_address, timestamp, prev_hash, entry_hash) '
                'VALUES (?, ?, ?, ?, ?, ?, ?)',
                (user_id, action, details, ip_address, timestamp, prev_hash, entry_hash)
            )
            conn.commit()
            conn.close()
            conn = None
        logger.info(f"Audit Log: User {user_id} - {action}")
    except Exception as e:
        logger.error(f"Audit Logging Failed: {e}")
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass

def _is_token_revoked(jti):
    if not jti:
        return False
    conn = None
    try:
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute('SELECT 1 FROM revoked_tokens WHERE jti = ?', (jti,))
        found = c.fetchone() is not None
        conn.close()
        return found
    except Exception:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
        return False

def _revoke_token_jti(jti):
    if not jti:
        return
    conn = None
    try:
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute('SELECT 1 FROM revoked_tokens WHERE jti = ?', (jti,))
        if not c.fetchone():
            c.execute(
                'INSERT INTO revoked_tokens (jti, revoked_at) VALUES (?, ?)',
                (jti, datetime.now(timezone.utc).isoformat())
            )
            conn.commit()
        conn.close()
    except Exception as e:
        logger.warning(f"Failed to revoke token JTI: {e}")
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass

def _extract_request_token():
    if 'token' in request.cookies:
        return request.cookies.get('token')
    auth_header = request.headers.get('Authorization', '')
    if auth_header.startswith('Bearer '):
        return auth_header.split(' ', 1)[1].strip()
    return None

def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = _extract_request_token()
        if not token:
            return jsonify({'error': 'Token is missing or invalid'}), 401
        conn = None
        try:
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            # Reject single-purpose tokens (activation / password_reset) on authenticated routes
            token_action = data.get('action')
            if token_action and token_action != 'session':
                return jsonify({'error': 'Invalid token purpose'}), 401
            if _is_token_revoked(data.get('jti')):
                return jsonify({'error': 'Token has been revoked. Please log in again.'}), 401

            current_user = data['user_id']
            conn = sqlite3.connect('forensic.db')
            c = conn.cursor()
            c.execute('SELECT is_active, account_status, force_password_change, is_admin FROM users WHERE id = ?', (current_user,))
            result = c.fetchone()
            conn.close()
            conn = None

            if not result or result[0] == 0:
                return jsonify({'error': 'Account not activated. Please check your email for activation link.'}), 403
            account_status = result[1] or 'active'
            if account_status == 'suspended':
                return jsonify({'error': 'Your account has been suspended. Contact admin for assistance.'}), 403
            if account_status == 'pending':
                return jsonify({'error': 'Your account is pending approval.'}), 403
            force_pw_change = result[2] or 0
            if force_pw_change == 1 and request.path not in ('/admin/change-password-force', '/logout'):
                return jsonify({'error': 'Password change required before accessing this resource.', 'force_password_change': True}), 403
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Token has expired'}), 401
        except Exception:
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    pass
            return jsonify({'error': 'Invalid token'}), 401
        return f(current_user, *args, **kwargs)
    return decorated

def admin_required(f):
    """Strict admin RBAC guard: validates JWT session AND verifies is_admin == 1 in DB."""
    @wraps(f)
    @token_required
    def decorated(current_user, *args, **kwargs):
        conn = None
        try:
            conn = sqlite3.connect('forensic.db')
            c = conn.cursor()
            c.execute('SELECT is_admin FROM users WHERE id = ?', (current_user,))
            row = c.fetchone()
            conn.close()
            conn = None
            if not row or row[0] != 1:
                log_audit(current_user, "unauthorized_admin_access", f"Path: {request.path}")
                return jsonify({'error': 'Administrator privileges required'}), 403
        except Exception:
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    pass
            return jsonify({'error': 'Authorization check failed'}), 500
        return f(current_user, *args, **kwargs)
    return decorated


def expand_urls(text, urls):
    if not urls:
        return text
    for url_obj in urls:
        if 'url' in url_obj and 'expanded_url' in url_obj:
            text = text.replace(url_obj['url'], url_obj['expanded_url'])
    return text

def validate_auth_input(username=None, password=None, email=None):
    if username is not None:
        if len(username) < 3 or len(username) > 64:
            return "Username must be between 3 and 64 characters long."
        if not re.match(r'^[a-zA-Z0-9_]+$', username):
            return "Username can only contain letters, numbers, and underscores."
    
    if password is not None:
        if len(password.encode('utf-8')) > 72:
            return "Password must be 72 bytes or fewer."
        if (
            len(password) < 8
            or not re.search(r'[a-z]', password)
            or not re.search(r'[A-Z]', password)
            or not re.search(r'\d', password)
            or not re.search(r'[^A-Za-z0-9\s]', password)
        ):
            return "Password must be at least 8 characters long and include uppercase, lowercase, a number, and a special character."
    
    if email is not None:
        if len(email) > 254 or not re.match(r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$', email):
            return "Please provide a valid email address."
            
    return None

@app.route('/register', methods=['POST'])
@limiter.limit("3 per minute")
def register():
    data = request.get_json(silent=True) or {}
    username = str(data.get('username') or '').strip()
    password = str(data.get('password') or '')
    email = str(data.get('email') or '').strip()

    if not username or not password or not email:
        return jsonify({'error': 'All fields are required.'}), 400

    validation_error = validate_auth_input(username=username, password=password, email=email)
    if validation_error:
        return jsonify({'error': validation_error}), 400

    hashed = hashpw(password.encode('utf-8'), gensalt()).decode('utf-8')
    password_history_json = json.dumps([hashed])
    
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    try:
        c.execute('INSERT INTO users (username, password, email, is_active, account_status, password_history, last_password_change, failed_attempts) VALUES (?, ?, ?, 0, ?, ?, ?, 0)', 
                  (username, hashed, email, 'active', password_history_json, datetime.now(timezone.utc).isoformat()))
        user_id = c.lastrowid
        if not user_id:
            c.execute('SELECT id FROM users WHERE username = ?', (username,))
            row = c.fetchone()
            if row:
                user_id = row[0]
        conn.commit()
        conn.close()
        activation_token = jwt.encode({
            'user_id': user_id,
            'email': email,
            'action': 'activation',
            'exp': datetime.now(timezone.utc) + timedelta(hours=1)
        }, app.config['SECRET_KEY'], algorithm='HS256')
        send_forensic_email(email, activation_token, email_type="activation")
        log_audit(user_id or 0, "user_registered", f"Username: {username}")
        return jsonify({'message': 'Registration successful. Check your email to activate your account and start immediately.'}), 201
    except Exception as e:
        conn.close()
        if _is_integrity_error(e):
            return jsonify({'error': 'Registration could not be completed. Please try a different username or email.'}), 400
        logger.error(f"Registration failed: {e}")
        return jsonify({'error': 'Registration failed. Please try again.'}), 500

@app.route('/captcha', methods=['GET'])
def get_captcha():
    captcha_id, code = generate_captcha()
    return jsonify({'captcha_id': captcha_id, 'question': code}), 200

@app.route('/activate', methods=['GET'])
def activate():
    token = request.args.get('token')
    if not token:
        return "<h2 style='color:red;'>Invalid activation link -- missing token</h2>", 400

    conn = None
    try:
        data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
        # Require explicit activation purpose (or legacy activation token carrying email without another action)
        token_action = data.get('action')
        if token_action and token_action != 'activation':
            return "<h2 style='color:red;'>Invalid activation token</h2>", 400
        user_id = data.get('user_id')
        email = data.get('email')

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        result = None
        if user_id and user_id != 0:
            c.execute('SELECT is_active, id FROM users WHERE id = ?', (user_id,))
            result = c.fetchone()
        elif email:
            c.execute('SELECT is_active, id FROM users WHERE email = ?', (email,))
            result = c.fetchone()
            if result:
                user_id = result[1]

        if not result:
            conn.close()
            logger.warning("Activation failed: account not found for token.")
            return "<h2 style='color:red;'>Invalid activation link. Please re-register or request a new link.</h2>", 400

        frontend_url = html_lib.escape(os.getenv('FRONTEND_URL', 'https://chainforensix.com').rstrip('/'), quote=True)
        if result[0] == 1:
            conn.close()
            return f"""
            <div style="text-align:center; padding:50px; font-family:Arial;">
                <h1 style="color:green;">Account Already Activated!</h1>
                <p>You can now log in.</p>
                <a href="{frontend_url}/login" style="color:#1a73e8;">Go to Login -></a>
            </div>
            """, 200

        c.execute('UPDATE users SET is_active = 1, account_status = ? WHERE id = ?', ('active', user_id))
        conn.commit()
        conn.close()
        conn = None
        log_audit(user_id, "account_activated", "Email activation completed")
        logger.info(f"User ID {user_id} activated successfully")

        return f"""
        <div style="text-align:center; padding:50px; font-family:Arial;">
            <h1 style="color:green;">Account Activated Successfully!</h1>
            <p>Your email has been verified. You can now log in and start using ChainForensix.</p>
            <a href="{frontend_url}/login" style="color:#1a73e8; font-size:18px;">Go to Login -></a>
        </div>
        """, 200

    except jwt.ExpiredSignatureError:
        return "<h2 style='color:red;'>Activation link expired. Please request a new one from login page.</h2>", 400
    except Exception as e:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
        logger.error(f"Activation failed: {e}")
        return "<h2 style='color:red;'>Activation failed. Please try again.</h2>", 400

@app.route('/resend-activation', methods=['POST'])
@limiter.limit("3 per minute")
def resend_activation():
    data = request.get_json(silent=True) or {}
    email = str(data.get('email') or '').strip()

    if not email:
        return jsonify({'error': 'Email is required'}), 400

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('SELECT id FROM users WHERE email = ? AND is_active = 0', (email,))
    user = c.fetchone()
    conn.close()

    if user:
        token = jwt.encode({
            'user_id': user[0],
            'email': email,
            'action': 'activation',
            'exp': datetime.now(timezone.utc) + timedelta(hours=1)
        }, app.config['SECRET_KEY'], algorithm='HS256')
        send_forensic_email(email, token, email_type="activation")

    return jsonify({'message': 'If an inactive account exists for that email, a new activation link has been sent.'}), 200

@app.route('/forgot-password', methods=['POST'])
@limiter.limit("3 per minute")
def forgot_password():
    data = request.get_json(silent=True) or {}
    username = data.get('username')
    admin_recovery_key = data.get('admin_recovery_key')
    email = data.get('email')

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()

    # Admin Recovery Flow (username + recovery key)
    if username and admin_recovery_key:
        c.execute('SELECT id, is_admin, recovery_key_hash, failed_attempts, lockout_until FROM users WHERE username = ?', (username,))
        user = c.fetchone()
        
        if not user:
            conn.close()
            return jsonify({'error': 'Invalid username or recovery key.'}), 401
            
        user_id, is_admin, recovery_key_hash, failed_attempts, lockout_until = user[0], user[1], user[2], (user[3] or 0), user[4]
        
        if is_admin != 1:
            conn.close()
            return jsonify({'error': 'Standard accounts must reset via email link.'}), 403

        if lockout_until:
            try:
                lockout_dt = datetime.fromisoformat(lockout_until)
                now_cmp = datetime.now(timezone.utc) if lockout_dt.tzinfo else datetime.now()
                if lockout_dt > now_cmp:
                    conn.close()
                    return jsonify({'error': 'Account temporarily locked due to too many failed attempts.'}), 403
            except Exception:
                pass
            
        if not recovery_key_hash:
            conn.close()
            return jsonify({'error': 'Recovery key has not been set. Please contact system support.'}), 400
            
        hashed_recovery = recovery_key_hash.encode('utf-8') if isinstance(recovery_key_hash, str) else recovery_key_hash
            
        if not checkpw(str(admin_recovery_key).encode('utf-8'), hashed_recovery):
            new_fails = failed_attempts + 1
            if new_fails >= MAX_FAILED_ATTEMPTS:
                lock_until = (datetime.now(timezone.utc) + timedelta(minutes=LOCKOUT_MINUTES)).isoformat()
                c.execute('UPDATE users SET failed_attempts = ?, lockout_until = ? WHERE id = ?', (new_fails, lock_until, user_id))
            else:
                c.execute('UPDATE users SET failed_attempts = ? WHERE id = ?', (new_fails, user_id))
            conn.commit()
            conn.close()
            log_audit(user_id, "admin_recovery_failed", "Invalid recovery key submitted")
            return jsonify({'error': 'Invalid username or recovery key.'}), 401
            
        # Generate a cryptographically random one-time temporary password (never reset to static 'admin123')
        alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
        temp_password = (
            secrets.choice(string.ascii_uppercase)
            + secrets.choice(string.ascii_lowercase)
            + secrets.choice(string.digits)
            + secrets.choice("!@#$%^&*")
            + ''.join(secrets.choice(alphabet) for _ in range(12))
        )
        hashed_password = hashpw(temp_password.encode('utf-8'), gensalt()).decode('utf-8')
        
        # Clear recovery key hash and enforce immediate password change
        c.execute('''
            UPDATE users 
            SET password = ?, 
                recovery_key_hash = NULL, 
                force_password_change = 1,
                failed_attempts = 0,
                lockout_until = NULL
            WHERE id = ?
        ''', (hashed_password, user_id))
        
        conn.commit()
        conn.close()
        
        log_audit(user_id, "admin_recovery_success", "One-time temporary password issued; forced change enabled")
        
        return jsonify({
            'message': f'Administrator recovery verified. Sign in once with temporary password: {temp_password} (you will be forced to set a new password immediately).'
        }), 200

    # Standard User Flow (email-based)
    if not email:
        conn.close()
        return jsonify({'error': 'Email is required'}), 400

    c.execute('SELECT id, is_admin FROM users WHERE email = ?', (email,))
    user = c.fetchone()
    conn.close()
    
    if user and user[1] != 1:
        reset_token = jwt.encode({
            'user_id': user[0],
            'action': 'password_reset',
            'jti': str(uuid.uuid4()),
            'exp': datetime.now(timezone.utc) + timedelta(hours=1)
        }, app.config['SECRET_KEY'], algorithm='HS256')
        send_forensic_email(email, reset_token, email_type="reset")
        log_audit(user[0], "password_reset_requested", "Reset link emailed")

    return jsonify({'message': 'If a standard account exists with this email, a reset link has been sent.'}), 200

@app.route('/reset-password', methods=['POST'])
@limiter.limit("5 per minute")
def reset_password():
    data = request.get_json(silent=True) or {}
    token = data.get('token')
    new_password = data.get('password')

    if not token or not new_password:
        return jsonify({'error': 'Token and new password are required'}), 400

    validation_error = validate_auth_input(password=new_password)
    if validation_error:
        return jsonify({'error': validation_error}), 400

    conn = None
    try:
        decoded = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
        if decoded.get('action') != 'password_reset':
            return jsonify({'error': 'Invalid reset token'}), 400
        jti = decoded.get('jti')
        if jti and _is_token_revoked(jti):
            return jsonify({'error': 'This reset link has already been used'}), 400
        
        user_id = decoded['user_id']
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute('SELECT password, password_history, account_status FROM users WHERE id = ?', (user_id,))
        row = c.fetchone()
        
        if not row:
            conn.close()
            return jsonify({'error': 'User not found'}), 404

        old_password_hash, password_history, account_status = row[0], row[1], (row[2] or 'active')
        if account_status == 'suspended':
            conn.close()
            return jsonify({'error': 'Account is suspended. Contact administrator.'}), 403
        
        if password_history:
            try:
                history_list = json.loads(password_history)
                for old_hash in history_list:
                    if isinstance(old_hash, str):
                        old_hash = old_hash.encode('utf-8')
                    if checkpw(new_password.encode('utf-8'), old_hash):
                        conn.close()
                        return jsonify({'error': 'New password cannot be any of your last 5 passwords.'}), 400
            except Exception:
                pass

        new_hash_str = hashpw(new_password.encode('utf-8'), gensalt()).decode('utf-8')
        
        try:
            history_list = json.loads(password_history) if password_history else []
        except Exception:
            history_list = []
        history_list.append(new_hash_str)
        history_list = history_list[-PASSWORD_HISTORY_SIZE:]
        new_history_json = json.dumps(history_list)
        
        c.execute(
            'UPDATE users SET password = ?, password_history = ?, last_password_change = ?, failed_attempts = 0, lockout_until = NULL WHERE id = ?', 
            (new_hash_str, new_history_json, datetime.now(timezone.utc).isoformat(), user_id)
        )
        conn.commit()
        conn.close()
        conn = None
        if jti:
            _revoke_token_jti(jti)
        log_audit(user_id, "password_reset_completed", "Password updated via reset token")
        
        return jsonify({'message': 'Password reset successful. You can now log in.'}), 200

    except jwt.ExpiredSignatureError:
        return jsonify({'error': 'Reset link expired'}), 400
    except Exception:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
        return jsonify({'error': 'Invalid reset link'}), 400

@app.route('/login', methods=['POST'])
@limiter.limit("5 per minute")
def login():
    data = request.get_json(silent=True) or {}
    username = data.get('username', '')
    password = data.get('password', '')
    client_ip = request.remote_addr

    if not isinstance(username, str) or not isinstance(password, str):
        return jsonify({'error': 'Invalid input format'}), 400

    if not username or not password:
        log_audit(0, "login_failed", "Empty credentials")
        return jsonify({'error': 'Username and password required'}), 400

    if len(password.encode('utf-8')) > 72:
        return jsonify({'error': 'Invalid username or password'}), 401

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('SELECT id, password, is_active, is_admin, account_status, failed_attempts, lockout_until, force_password_change FROM users WHERE username = ?', (username,))
    user = c.fetchone()

    if not user:
        conn.close()
        return jsonify({'error': 'Invalid username or password'}), 401

    user_id = user[0]
    stored_hash = user[1]
    is_active = user[2] if user[2] is not None else 0
    is_admin = user[3] if user[3] is not None else 0
    account_status = user[4] if user[4] and len(user) > 4 else 'active'
    failed_attempts = user[5] if len(user) > 5 and user[5] is not None else 0
    lockout_until = user[6] if len(user) > 6 and user[6] else None
    force_password_change = user[7] if len(user) > 7 and user[7] is not None else 0

    # Check if account is locked due to too many failed attempts
    if lockout_until:
        try:
            lockout_time = datetime.fromisoformat(lockout_until)
            now_cmp = datetime.now(timezone.utc) if lockout_time.tzinfo else datetime.now()
            if lockout_time > now_cmp:
                remaining_seconds = int((lockout_time - now_cmp).total_seconds())
                conn.close()
                log_audit(user_id, "login_blocked", f"Account locked, {remaining_seconds}s remaining")
                return jsonify({'error': f'Too many failed attempts. Try again in {remaining_seconds} seconds.'}), 403
            else:
                c.execute('UPDATE users SET failed_attempts = 0, lockout_until = NULL WHERE id = ?', (user_id,))
                conn.commit()
        except Exception:
            pass

    hashed_pw = stored_hash.encode('utf-8') if isinstance(stored_hash, str) else stored_hash

    if not checkpw(password.encode('utf-8'), hashed_pw):
        new_failed_attempts = (failed_attempts or 0) + 1
        
        if new_failed_attempts >= MAX_FAILED_ATTEMPTS:
            lockout_until = (datetime.now(timezone.utc) + timedelta(minutes=LOCKOUT_MINUTES)).isoformat()
            c.execute('UPDATE users SET failed_attempts = ?, lockout_until = ? WHERE id = ?', 
                     (new_failed_attempts, lockout_until, user_id))
            conn.commit()
            conn.close()
            log_audit(user_id, "login_failed", f"Account locked after {new_failed_attempts} attempts")
            return jsonify({'error': 'Too many failed attempts. Account locked for 15 minutes.'}), 403
        else:
            c.execute('UPDATE users SET failed_attempts = ? WHERE id = ?', (new_failed_attempts, user_id))
            conn.commit()
            conn.close()
            log_audit(user_id, "login_failed", f"Incorrect password, attempt {new_failed_attempts}/{MAX_FAILED_ATTEMPTS}")
        return jsonify({'error': 'Invalid username or password'}), 401

    c.execute('UPDATE users SET failed_attempts = 0, lockout_until = NULL, last_login = ?, last_login_ip = ? WHERE id = ?', 
              (datetime.now(timezone.utc).isoformat(), client_ip, user_id))
    conn.commit()
    conn.close()

    if is_active == 0:
        log_audit(user_id, "login_failed", "Account not activated")
        return jsonify({'error': 'Account not activated. Please check your email for activation link.'}), 403

    if account_status == 'pending':
        log_audit(user_id, "login_failed", "Account pending admin approval")
        return jsonify({'error': 'Your account is pending approval. Please wait for admin to approve your registration.'}), 403
    elif account_status == 'suspended':
        log_audit(user_id, "login_failed", "Account suspended")
        return jsonify({'error': 'Your account has been suspended. Contact admin for assistance.'}), 403

    token_expiry = datetime.now(timezone.utc) + timedelta(hours=SESSION_TIMEOUT_HOURS)
    token = jwt.encode({
        'user_id': user_id,
        'username': username,
        'is_admin': is_admin,
        'action': 'session',
        'jti': str(uuid.uuid4()),
        'exp': token_expiry
    }, app.config['SECRET_KEY'], algorithm='HS256')

    log_audit(user_id, "login_success", f"IP: {client_ip}")

    return jsonify({
        'token': token,
        'user_id': user_id,
        'username': username,
        'is_admin': is_admin,
        'force_password_change': True if force_password_change == 1 else False,
        'expires_in': SESSION_TIMEOUT_HOURS * 3600
    }), 200

def _generate_unique_username(cursor, base_name):
    cleaned = re.sub(r'[^a-zA-Z0-9_]', '_', str(base_name or 'user')).strip('_')[:40] or 'user'
    candidate = cleaned
    for _ in range(10):
        cursor.execute('SELECT 1 FROM users WHERE username = ?', (candidate,))
        if not cursor.fetchone():
            return candidate
        candidate = f"{cleaned[:32]}_{secrets.token_hex(3)}"
    return f"user_{secrets.token_hex(6)}"

@app.route('/google-login', methods=['POST'])
@limiter.limit("5 per minute")
def google_login():
    data = request.get_json(silent=True) or {}
    token = data.get('token')
    if not token:
        return jsonify({'error': 'Token is required'}), 400

    conn = None
    try:
        client_id = os.getenv('Client_ID') or os.getenv('GOOGLE_CLIENT_ID')
        try:
            idinfo = id_token.verify_oauth2_token(token, google_requests.Request(), client_id)
            if not idinfo.get('email_verified', False):
                raise ValueError("Google email not verified")
        except ValueError:
            # Access-token flow from @react-oauth/google: verify tokeninfo audience first when Client_ID is set
            if client_id:
                ti_resp = requests.get(
                    "https://oauth2.googleapis.com/tokeninfo",
                    params={"access_token": token},
                    timeout=10
                )
                if ti_resp.status_code != 200:
                    raise ValueError("Invalid Google access token")
                ti_data = ti_resp.json()
                if ti_data.get('aud') != client_id and ti_data.get('azp') != client_id:
                    raise ValueError("Google token audience mismatch")
            resp = requests.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {token}"},
                timeout=10
            )
            if resp.status_code != 200:
                raise ValueError("Invalid Google token")
            idinfo = resp.json()
            if idinfo.get('email_verified') is False:
                raise ValueError("Google email not verified")

        email = idinfo.get('email')
        if not email:
            return jsonify({'error': 'Google account did not provide an email address'}), 400
        preferred_name = idinfo.get('name') or email.split('@')[0]

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute('SELECT id, username, is_active, is_admin, account_status, force_password_change FROM users WHERE email = ?', (email,))
        user = c.fetchone()

        if not user:
            username = _generate_unique_username(c, preferred_name)
            random_password = ''.join(secrets.choice(string.ascii_letters + string.digits) for _ in range(20))
            hashed = hashpw(random_password.encode('utf-8'), gensalt()).decode('utf-8')
            password_history_json = json.dumps([hashed])
            now_iso = datetime.now(timezone.utc).isoformat()
            
            c.execute('INSERT INTO users (username, password, email, is_active, account_status, password_history, last_password_change, last_login, last_login_ip, failed_attempts) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, 0)', 
                      (username, hashed, email, 'active', password_history_json, now_iso, now_iso, request.remote_addr))
            user_id = c.lastrowid
            if not user_id:
                c.execute('SELECT id FROM users WHERE email = ?', (email,))
                row = c.fetchone()
                if row:
                    user_id = row[0]
            conn.commit()
            is_admin = 0
            force_password_change = 0
        else:
            user_id = user[0]
            username = user[1]
            is_active = user[2] if user[2] is not None else 0
            is_admin = user[3] if user[3] is not None else 0
            account_status = user[4] if user[4] else 'active'
            force_password_change = user[5] if user[5] is not None else 0

            if is_admin == 1:
                conn.close()
                return jsonify({'error': 'Administrator accounts must sign in with password credentials.'}), 403

            if account_status != 'active' or is_active == 0:
                conn.close()
                return jsonify({'error': 'Account is inactive or pending approval'}), 403

            c.execute('UPDATE users SET last_login = ?, last_login_ip = ? WHERE id = ?',
                      (datetime.now(timezone.utc).isoformat(), request.remote_addr, user_id))
            conn.commit()

        conn.close()
        conn = None

        token_payload = {
            'user_id': user_id,
            'username': username,
            'is_admin': bool(is_admin),
            'action': 'session',
            'jti': str(uuid.uuid4()),
            'exp': datetime.now(timezone.utc) + timedelta(hours=SESSION_TIMEOUT_HOURS)
        }
        jwt_token = jwt.encode(token_payload, app.config['SECRET_KEY'], algorithm='HS256')
        log_audit(user_id, "google_login_success", f"IP: {request.remote_addr}")
        
        return jsonify({
            'message': 'Login successful',
            'token': jwt_token,
            'user_id': user_id,
            'username': username,
            'is_admin': bool(is_admin),
            'force_password_change': bool(force_password_change),
            'expires_in': SESSION_TIMEOUT_HOURS * 3600
        }), 200

    except ValueError:
        if conn is not None:
            conn.close()
        return jsonify({'error': 'Invalid Google token'}), 401
    except Exception as e:
        if conn is not None:
            conn.close()
        logger.error(f"Google login error: {e}")
        return jsonify({'error': 'Google login failed. Please try again.'}), 500

@app.route('/facebook-login', methods=['POST'])
@limiter.limit("5 per minute")
def facebook_login():
    data = request.get_json(silent=True) or {}
    token = data.get('accessToken')
    if not token:
        return jsonify({'error': 'Token is required'}), 400

    conn = None
    try:
        fb_app_id = os.getenv('FACEBOOK_APP_ID')
        fb_app_secret = os.getenv('FACEBOOK_APP_SECRET')
        if fb_app_id and fb_app_secret:
            dbg = requests.get(
                "https://graph.facebook.com/debug_token",
                params={"input_token": token, "access_token": f"{fb_app_id}|{fb_app_secret}"},
                timeout=10
            )
            dbg_data = dbg.json().get('data', {}) if dbg.status_code == 200 else {}
            if not dbg_data.get('is_valid') or str(dbg_data.get('app_id')) != str(fb_app_id):
                return jsonify({'error': 'Invalid Facebook token'}), 401

        resp = requests.get(
            "https://graph.facebook.com/me",
            params={"fields": "id,name,email"},
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if resp.status_code != 200:
            return jsonify({'error': 'Invalid Facebook token'}), 401
        
        fb_user = resp.json()
        email = fb_user.get('email')
        fb_id = fb_user.get('id')
        preferred_name = fb_user.get('name') or (email.split('@')[0] if email else f"facebook_{fb_id}")

        if not email:
            email = f"{fb_id}@facebook.local"

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute('SELECT id, username, is_active, is_admin, account_status, force_password_change FROM users WHERE email = ?', (email,))
        user = c.fetchone()

        if not user:
            username = _generate_unique_username(c, preferred_name)
            random_password = ''.join(secrets.choice(string.ascii_letters + string.digits) for _ in range(20))
            hashed = hashpw(random_password.encode('utf-8'), gensalt()).decode('utf-8')
            password_history_json = json.dumps([hashed])
            now_iso = datetime.now(timezone.utc).isoformat()
            
            c.execute('INSERT INTO users (username, password, email, is_active, account_status, password_history, last_password_change, last_login, last_login_ip, failed_attempts) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, 0)', 
                      (username, hashed, email, 'active', password_history_json, now_iso, now_iso, request.remote_addr))
            user_id = c.lastrowid
            if not user_id:
                c.execute('SELECT id FROM users WHERE email = ?', (email,))
                row = c.fetchone()
                if row:
                    user_id = row[0]
            conn.commit()
            is_admin = 0
            force_password_change = 0
        else:
            user_id = user[0]
            username = user[1]
            is_active = user[2] if user[2] is not None else 0
            is_admin = user[3] if user[3] is not None else 0
            account_status = user[4] if user[4] else 'active'
            force_password_change = user[5] if user[5] is not None else 0

            if is_admin == 1:
                conn.close()
                return jsonify({'error': 'Administrator accounts must sign in with password credentials.'}), 403

            if account_status != 'active' or is_active == 0:
                conn.close()
                return jsonify({'error': 'Account is inactive or pending approval'}), 403

            c.execute('UPDATE users SET last_login = ?, last_login_ip = ? WHERE id = ?',
                      (datetime.now(timezone.utc).isoformat(), request.remote_addr, user_id))
            conn.commit()

        conn.close()
        conn = None

        token_payload = {
            'user_id': user_id,
            'username': username,
            'is_admin': bool(is_admin),
            'action': 'session',
            'jti': str(uuid.uuid4()),
            'exp': datetime.now(timezone.utc) + timedelta(hours=SESSION_TIMEOUT_HOURS)
        }
        jwt_token = jwt.encode(token_payload, app.config['SECRET_KEY'], algorithm='HS256')
        log_audit(user_id, "facebook_login_success", f"IP: {request.remote_addr}")
        
        return jsonify({
            'token': jwt_token,
            'user_id': user_id,
            'username': username,
            'is_admin': bool(is_admin),
            'force_password_change': bool(force_password_change),
            'expires_in': SESSION_TIMEOUT_HOURS * 3600
        }), 200

    except Exception as e:
        if conn is not None:
            conn.close()
        logger.error(f"Facebook login error: {e}")
        return jsonify({'error': 'Facebook login failed. Please try again.'}), 500

# --- WebAuthn / Passkey Endpoints ---

def get_allowed_webauthn_origins(rp_origin=None):
    origins = [
        "https://chainforensix.com",
        "https://www.chainforensix.com",
        "https://forensic-tool-project.vercel.app",
    ]
    configured_frontend = (os.getenv('FRONTEND_URL') or '').rstrip('/')
    if configured_frontend:
        origins.append(configured_frontend)
    if os.getenv("FLASK_ENV") == "development" or (not os.getenv("FLASK_ENV") and not os.getenv("RENDER")):
        origins.extend(["http://localhost:3000", "http://127.0.0.1:3000"])
    return list(set([o.rstrip('/') for o in origins if o]))

def get_rp_info():
    allowed = get_allowed_webauthn_origins()
    req_origin = (request.headers.get('Origin') or '').rstrip('/')
    if not req_origin and request.referrer:
        parsed = urlparse(request.referrer)
        req_origin = f"{parsed.scheme}://{parsed.netloc}".rstrip('/')
    if req_origin in allowed:
        rp_origin = req_origin
    else:
        rp_origin = os.getenv('FRONTEND_URL', 'https://chainforensix.com').rstrip('/')
    rp_id = urlparse(rp_origin).hostname or 'chainforensix.com'
    return rp_id, rp_origin

@app.route('/passkey/register/start', methods=['POST'])
@token_required
def passkey_register_start(current_user):
    try:
        user_id = current_user if isinstance(current_user, int) else current_user.get('id')
        
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute('SELECT username FROM users WHERE id = ?', (user_id,))
        u_row = c.fetchone()
        if not u_row:
            conn.close()
            return jsonify({'error': 'User not found'}), 404
        username = u_row[0]

        c.execute('SELECT credential_id FROM webauthn_credentials WHERE user_id = ?', (user_id,))
        existing_credentials = []
        for row in c.fetchall():
            if row[0]:
                try:
                    existing_credentials.append({'id': base64url_to_bytes(row[0]), 'type': 'public-key'})
                except Exception:
                    pass
        conn.close()

        rp_id, rp_origin = get_rp_info()

        options = generate_registration_options(
            rp_id=rp_id,
            rp_name="ChainForensix",
            user_id=str(user_id).encode('utf-8'),
            user_name=username,
            user_display_name=username,
            exclude_credentials=existing_credentials,
            authenticator_selection=AuthenticatorSelectionCriteria(
                resident_key=ResidentKeyRequirement.PREFERRED,
                user_verification=UserVerificationRequirement.PREFERRED,
            ),
        )

        challenge_id = str(uuid.uuid4())
        options_dict = json.loads(options_to_json(options))
        challenge_str = options_dict['challenge']

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute('INSERT INTO webauthn_challenges (challenge_id, challenge, user_id) VALUES (?, ?, ?)', (challenge_id, challenge_str, user_id))
        conn.commit()
        conn.close()

        return jsonify({"options": options_dict, "challenge_id": challenge_id}), 200
    except Exception as e:
        logger.error(f"Error in passkey_register_start: {e}")
        return jsonify({'error': f'Failed to start passkey registration: {str(e)}'}), 500


@app.route('/passkey/register/finish', methods=['POST'])
@token_required
def passkey_register_finish(current_user):
    user_id_current = current_user if isinstance(current_user, int) else current_user.get('id')
    data = request.get_json() or {}
    challenge_id = data.get('challenge_id')
    response_data = data.get('response')

    if not challenge_id or not response_data:
        return jsonify({'error': 'Missing challenge or response'}), 400

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('SELECT challenge, user_id, created_at FROM webauthn_challenges WHERE challenge_id = ?', (challenge_id,))
    row = c.fetchone()
    
    if not row:
        conn.close()
        return jsonify({'error': 'Challenge not found or expired'}), 400
        
    expected_challenge, user_id, created_at_val = row
    
    if user_id != user_id_current:
        conn.close()
        return jsonify({'error': 'Challenge user mismatch'}), 403

    c.execute('DELETE FROM webauthn_challenges WHERE challenge_id = ?', (challenge_id,))
    conn.commit()

    if created_at_val:
        try:
            created_dt = created_at_val if isinstance(created_at_val, datetime) else datetime.fromisoformat(str(created_at_val).replace(' ', 'T'))
            now_cmp = datetime.now(timezone.utc) if created_dt.tzinfo else datetime.now()
            if (now_cmp - created_dt).total_seconds() > 600:
                conn.close()
                return jsonify({'error': 'Passkey challenge expired. Please try again.'}), 400
        except Exception:
            pass

    rp_id, rp_origin = get_rp_info()
    allowed_origins = get_allowed_webauthn_origins(rp_origin)

    try:
        raw_expected_challenge = base64url_to_bytes(expected_challenge) if isinstance(expected_challenge, str) else expected_challenge
        verification = verify_registration_response(
            credential=response_data,
            expected_challenge=raw_expected_challenge,
            expected_origin=allowed_origins,
            expected_rp_id=rp_id,
            require_user_verification=False,
        )
        
        cred_id_str = bytes_to_base64url(verification.credential_id)
        pub_key_str = bytes_to_base64url(verification.credential_public_key)

        c.execute('INSERT INTO webauthn_credentials (user_id, credential_id, public_key, sign_count) VALUES (?, ?, ?, ?)', 
                  (user_id, cred_id_str, pub_key_str, verification.sign_count))
        conn.commit()
        conn.close()
        log_audit(user_id, "passkey_registered", "New passkey enrolled")
        
        return jsonify({'message': 'Passkey registered successfully'}), 200
    except InvalidRegistrationResponse as e:
        conn.close()
        logger.error(f"Passkey registration invalid: {e}")
        return jsonify({'error': 'Passkey registration verification failed.'}), 400
    except Exception as e:
        conn.close()
        logger.error(f"Passkey registration error: {e}")
        return jsonify({'error': 'Passkey registration failed.'}), 500


@app.route('/passkey/login/start', methods=['POST'])
@limiter.limit("5 per minute")
def passkey_login_start():
    try:
        rp_id, rp_origin = get_rp_info()
        
        options = generate_authentication_options(
            rp_id=rp_id,
            user_verification=UserVerificationRequirement.PREFERRED,
        )

        challenge_id = str(uuid.uuid4())
        options_dict = json.loads(options_to_json(options))
        challenge_str = options_dict['challenge']

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute('INSERT INTO webauthn_challenges (challenge_id, challenge) VALUES (?, ?)', (challenge_id, challenge_str))
        conn.commit()
        conn.close()

        return jsonify({"options": options_dict, "challenge_id": challenge_id}), 200
    except Exception as e:
        logger.error(f"Error in passkey_login_start: {e}")
        return jsonify({'error': 'Failed to start passkey login.'}), 500


@app.route('/passkey/login/finish', methods=['POST'])
@limiter.limit("5 per minute")
def passkey_login_finish():
    data = request.get_json(silent=True) or {}
    challenge_id = data.get('challenge_id')
    response_data = data.get('response')

    if not challenge_id or not response_data:
        return jsonify({'error': 'Missing challenge or response'}), 400

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('SELECT challenge, created_at FROM webauthn_challenges WHERE challenge_id = ?', (challenge_id,))
    row = c.fetchone()
    
    if not row:
        conn.close()
        return jsonify({'error': 'Challenge not found or expired'}), 400
        
    expected_challenge, created_at_val = row[0], row[1]
    c.execute('DELETE FROM webauthn_challenges WHERE challenge_id = ?', (challenge_id,))
    conn.commit()

    if created_at_val:
        try:
            created_dt = created_at_val if isinstance(created_at_val, datetime) else datetime.fromisoformat(str(created_at_val).replace(' ', 'T'))
            now_cmp = datetime.now(timezone.utc) if created_dt.tzinfo else datetime.now()
            if (now_cmp - created_dt).total_seconds() > 600:
                conn.close()
                return jsonify({'error': 'Passkey challenge expired. Please try again.'}), 400
        except Exception:
            pass

    credential_id = response_data.get('id')
    if not credential_id:
        conn.close()
        return jsonify({'error': 'Missing credential id'}), 400

    c.execute('SELECT id, user_id, public_key, sign_count FROM webauthn_credentials WHERE credential_id = ?', (credential_id,))
    cred_row = c.fetchone()

    if not cred_row:
        conn.close()
        return jsonify({'error': 'Unregistered passkey'}), 401

    db_cred_id, user_id, public_key, sign_count = cred_row
    
    rp_id, rp_origin = get_rp_info()
    allowed_origins = get_allowed_webauthn_origins(rp_origin)

    try:
        try:
            raw_pub_key = base64url_to_bytes(public_key)
        except Exception:
            raw_pub_key = public_key.encode('utf-8') if isinstance(public_key, str) else public_key

        raw_expected_challenge = base64url_to_bytes(expected_challenge) if isinstance(expected_challenge, str) else expected_challenge
        verification = verify_authentication_response(
            credential=response_data,
            expected_challenge=raw_expected_challenge,
            expected_origin=allowed_origins,
            expected_rp_id=rp_id,
            credential_public_key=raw_pub_key,
            credential_current_sign_count=sign_count,
            require_user_verification=False,
        )

        c.execute('UPDATE webauthn_credentials SET sign_count = ? WHERE id = ?', (verification.new_sign_count, db_cred_id))
        
        c.execute('SELECT id, username, is_active, is_admin, account_status, force_password_change, lockout_until FROM users WHERE id = ?', (user_id,))
        user = c.fetchone()
        
        if not user:
            conn.close()
            return jsonify({'error': 'User not found'}), 401
            
        uid, uname, is_active, is_admin, account_status, force_password_change, lockout_until = user

        if lockout_until:
            try:
                lockout_dt = datetime.fromisoformat(lockout_until)
                now_cmp = datetime.now(timezone.utc) if lockout_dt.tzinfo else datetime.now()
                if lockout_dt > now_cmp:
                    conn.close()
                    return jsonify({'error': 'Account temporarily locked. Please try again later.'}), 403
            except Exception:
                pass
        
        if account_status != 'active' or is_active == 0:
            conn.close()
            return jsonify({'error': 'Account is inactive or pending approval'}), 403

        c.execute('UPDATE users SET last_login = ?, last_login_ip = ? WHERE id = ?',
                  (datetime.now(timezone.utc).isoformat(), request.remote_addr, uid))
        conn.commit()
        conn.close()
        
        token_payload = {
            'user_id': uid,
            'username': uname,
            'is_admin': bool(is_admin),
            'action': 'session',
            'jti': str(uuid.uuid4()),
            'exp': datetime.now(timezone.utc) + timedelta(hours=SESSION_TIMEOUT_HOURS)
        }
        jwt_token = jwt.encode(token_payload, app.config['SECRET_KEY'], algorithm='HS256')
        log_audit(uid, "passkey_login_success", f"IP: {request.remote_addr}")
        
        return jsonify({
            'message': 'Passkey login successful',
            'token': jwt_token,
            'user_id': uid,
            'username': uname,
            'is_admin': bool(is_admin),
            'force_password_change': bool(force_password_change),
            'expires_in': SESSION_TIMEOUT_HOURS * 3600
        }), 200

    except InvalidAuthenticationResponse as e:
        conn.close()
        logger.error(f"Passkey auth invalid: {e}")
        return jsonify({'error': 'Passkey authentication failed.'}), 401
    except Exception as e:
        conn.close()
        logger.error(f"Passkey auth error: {e}")
        return jsonify({'error': 'Passkey authentication failed.'}), 500

@app.route('/search-x-posts', methods=['POST'])
@token_required
@limiter.limit("20 per hour")
def search_x_posts(current_user):
    x_headers = _get_x_headers()
    if not x_headers:
        return jsonify({"error": "X API integration is not configured on the server."}), 503

    data = request.get_json(silent=True) or {}
    query = data.get('query')
    exact_match = data.get('exact_match', False)

    if not query or not isinstance(query, str):
        return jsonify({"error": "Search query is required"}), 400

    cleaned = query.strip()
    cleaned = re.sub(r'https?://\S+', '', cleaned)
    cleaned = re.sub(r'[&|!(){}[\]"\\]', ' ', cleaned)
    cleaned = re.sub(r'\s+', ' ', cleaned).strip()

    if not cleaned:
        return jsonify({"error": "Search query is empty after cleaning"}), 400

    if exact_match:
        words = cleaned.split()
        search_terms = ' '.join(words[:5])
        safe_query = search_terms
        max_results = 100
    else:
        words = cleaned.split()
        if len(words) > 8:
            safe_query = ' '.join(words[:8])
        else:
            safe_query = cleaned
        max_results = 10

    logger.info(f"X search - original: '{query[:80]}' | cleaned: '{safe_query[:80]}' | exact_match: {exact_match}")

    search_url = (
        f"https://api.x.com/2/tweets/search/recent?"
        f"query={requests.utils.quote(safe_query)}"
        f"&tweet.fields=created_at,author_id,text,note_tweet,conversation_id,entities,public_metrics"
        f"&expansions=author_id"
        f"&user.fields=username"
        f"&max_results={max_results}"
    )

    try:
        response = requests.get(search_url, headers=x_headers, timeout=15)
    except requests.RequestException as req_err:
        logger.error(f"X search network error: {req_err}")
        return jsonify({"error": "X API request timed out or failed. Please try again."}), 502

    if response.status_code != 200:
        logger.error(f"X search failed: {response.status_code} - {response.text[:300]}")
        if response.status_code == 403:
            return jsonify({"error": "X API access denied. Your API plan may not include search. Check your X Developer Portal."}), 403
        elif response.status_code == 429:
            return jsonify({"error": "X API rate limit reached. Please wait a few minutes before searching again."}), 429
        return jsonify({"error": "X search failed. Please try again later."}), response.status_code

    results = response.json()
    logger.info(f"X search response: result_count={results.get('meta', {}).get('result_count', 0)}")

    # If exact_match is True, filter results to find the exact content
    if exact_match and 'data' in results:
        exact_posts = []
        for tweet in results['data']:
            note = tweet.get('note_tweet', {})
            raw_text = note.get('text') if (note and note.get('text')) else tweet.get('text', '')
            if raw_text == query or tweet.get('text', '') == query:
                exact_posts.append(tweet)

        if exact_posts:
            results['data'] = exact_posts
            results['meta']['result_count'] = len(exact_posts)
            logger.info(f"Found {len(exact_posts)} exact matches out of {len(results.get('data', []))} total")
        else:
            logger.warning(f"No exact match found for: {query[:80]}")
            results['data'] = []
            results['meta']['result_count'] = 0

    posts = []
    if 'data' in results:
        users = {u['id']: u['username'] for u in results.get('includes', {}).get('users', [])}
        for tweet in results['data']:
            metrics = tweet.get('public_metrics', {})
            note = tweet.get('note_tweet', {})
            full_text = note.get('text') if (note and note.get('text')) else tweet.get('text', '')
            entities = note.get('entities') if (note and note.get('entities')) else tweet.get('entities', {})
            urls = entities.get('urls', []) if entities else []
            expanded_text = expand_urls(full_text, urls)
            posts.append({
                "post_id": tweet['id'],
                "text": expanded_text,
                "author_username": users.get(tweet['author_id'], 'unknown'),
                "created_at": tweet['created_at'],
                "engagement": {
                    "retweets": metrics.get('retweet_count', 0),
                    "replies": metrics.get('reply_count', 0),
                    "likes": metrics.get('like_count', 0),
                    "quotes": metrics.get('quote_count', 0),
                    "views": metrics.get('impression_count', 0)
                }
            })

    log_audit(current_user, "search_x_posts", f"Query: {query}")
    return jsonify({"posts": posts})

@app.route('/fetch-x-post', methods=['POST'])
@token_required
@limiter.limit("20 per hour")
def fetch_x_post(current_user):
    post_id = 'unknown'
    conn = None
    try:
        x_headers = _get_x_headers()
        if not x_headers:
            return jsonify({"error": "X API integration is not configured on the server."}), 503

        data = request.get_json(silent=True) or {}
        raw_post_id = str(data.get('post_id') or '').strip()
        if not raw_post_id:
            return jsonify({"error": "X Post URL or numeric Post ID required"}), 400

        url_match = re.search(r'(?:x\.com|twitter\.com)/(?:[^/]+/)?status(?:es)?/(\d+)', raw_post_id, re.IGNORECASE)
        if url_match:
            post_id = url_match.group(1)
        elif raw_post_id.isdigit():
            post_id = raw_post_id
        else:
            return jsonify({"error": "Invalid X Post URL or ID. Paste a full X status link or numeric Post ID."}), 400

        url = (
            f"https://api.x.com/2/tweets/{post_id}?"
            f"expansions=author_id,attachments.media_keys,in_reply_to_user_id,referenced_tweets.id"
            f"&tweet.fields=created_at,conversation_id,text,note_tweet,entities,attachments,public_metrics"
            f"&user.fields=username"
            f"&media.fields=media_key,type,url,preview_image_url,variants"
        )
        response = requests.get(url, headers=x_headers, timeout=15)
        if response.status_code != 200:
            logger.error(f"X API fetch error {response.status_code} for post {post_id}: {response.text[:300]}")
            if response.status_code == 429:
                return jsonify({"error": "X API rate limit reached. Please wait before trying again."}), 429
            return jsonify({"error": f"Failed to fetch post (HTTP {response.status_code}). Verify the post exists and is public."}), response.status_code

        response_data = response.json()
        tweet_data = response_data.get('data', {})

        # Extract full post text:
        # X API v2 truncates posts > 280 characters in 'text' and puts full content in 'note_tweet.text'
        note_tweet = tweet_data.get('note_tweet', {})
        if note_tweet and note_tweet.get('text'):
            tweet_text = note_tweet['text']
            note_entities = note_tweet.get('entities', {})
            urls = (note_entities.get('urls', []) or []) + (tweet_data.get('entities', {}).get('urls', []) or [])
        else:
            tweet_text = tweet_data.get('text', '')
            entities = tweet_data.get('entities', {})
            urls = entities.get('urls', []) or []

        # If post is a Retweet, the text in data.text is truncated to 140 chars.
        # Check referenced_tweets expansion to retrieve the full original tweet text.
        for ref in tweet_data.get('referenced_tweets', []):
            if ref.get('type') == 'retweeted':
                ref_id = ref.get('id')
                inc_tweets = response_data.get('includes', {}).get('tweets', [])
                ref_tweet = next((t for t in inc_tweets if t.get('id') == ref_id), None)
                if ref_tweet:
                    ref_note = ref_tweet.get('note_tweet', {})
                    ref_text = ref_note.get('text') if (ref_note and ref_note.get('text')) else ref_tweet.get('text', '')
                    if ref_text:
                        tweet_text = ref_text
                        ref_entities = ref_note.get('entities', {}) if ref_note else ref_tweet.get('entities', {})
                        ref_urls = ref_entities.get('urls', []) or []
                        if ref_urls:
                            urls = ref_urls

        # Get full thread if this is part of a conversation
        if 'conversation_id' in tweet_data and tweet_data['conversation_id'] != post_id:
            # Optional: fetch full thread (advanced, add if needed)
            pass

        created_at = tweet_data.get('created_at', '')
        author_id = tweet_data.get('author_id', '')
        expanded_text = expand_urls(tweet_text, urls)

        users = response_data.get('includes', {}).get('users', [])
        author_username = next((user['username'] for user in users if user['id'] == author_id), '')

        media_urls = []
        media = response_data.get('includes', {}).get('media', [])
        for media_item in media:
            if media_item.get('type') == 'photo' and media_item.get('url'):
                media_urls.append(media_item['url'])
            elif media_item.get('type') == 'video' and media_item.get('variants'):
                # Get highest bitrate video URL
                variants = media_item['variants']
                max_bitrate = max(variants, key=lambda v: v.get('bit_rate', 0))
                media_urls.append(max_bitrate['url'])

        # --- OCR Visual Analysis ---
        visual_data = process_visual_content(media_urls)
        visual_text = visual_data["text"]
        
        # Require visual confirmation only when OCR is available and images were checked
        has_images = any(not _is_video_url(u) for u in media_urls)
        requires_confirmation = has_images and visual_data["status"] != "service_unavailable"
        
        defamation_result = {"is_defamatory": False, "category": "Pending", "confidence": 0.0, "justification": "Awaiting human verification of media."}
        if not requires_confirmation:
            defamation_result = predict_defamatory(expanded_text)
        
        logger.info(f"Defamation scan for post {post_id}: category={defamation_result.get('category')}, degraded={defamation_result.get('degraded_mode', False)}")

        metrics = tweet_data.get('public_metrics', {})
        post_data = {
            "id": post_id,
            "text": expanded_text,
            "visual_text": visual_text,
            "visual_status": visual_data["status"],
            "requires_confirmation": requires_confirmation,
            "author_username": author_username,
            "created_at": created_at,
            "author_id": author_id,
            "media_urls": media_urls,
            "engagement": {
                "retweets": metrics.get('retweet_count', 0),
                "replies": metrics.get('reply_count', 0),
                "likes": metrics.get('like_count', 0),
                "quotes": metrics.get('quote_count', 0),
                "views": metrics.get('impression_count', 0)
            },
            "defamation": defamation_result
        }

        post_data['forensic_disclaimer'] = 'Investigative decision-support indicator. Not a substitute for formal judicial review.'
        enc_content = encrypt_field(expanded_text)
        enc_author = encrypt_field(author_username)
        enc_media = encrypt_field(json.dumps(media_urls))
        engagement_json = json.dumps(post_data['engagement'])
        enc_engagement = encrypt_field(engagement_json)

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute(
            'INSERT INTO fetched_evidence (user_id, post_id, content, author_username, created_at, media_urls, timestamp, verified, engagement, is_defamatory, category, confidence) '
            'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            (current_user, post_id, enc_content, enc_author, created_at, enc_media, datetime.now(timezone.utc).isoformat(), None, enc_engagement, 1 if defamation_result.get('is_defamatory') else 0, defamation_result.get('category', 'Safe'), defamation_result.get('confidence', 0.0))
        )
        conn.commit()
        conn.close()
        conn = None

        log_audit(current_user, "fetch_x_post", f"Post ID: {post_id}")
        return jsonify(post_data), 200
    except Exception as e:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
        logger.error(f"Error in fetch_x_post (post_id={post_id}): {str(e)}")
        log_audit(current_user, "fetch_x_post_failed", f"Post ID: {post_id}")
        return jsonify({"error": "Failed to fetch post. Please check the URL/ID and try again."}), 500

@app.route('/analyze-content', methods=['POST'])
@token_required
def analyze_content(current_user):
    conn = None
    try:
        data = request.get_json(silent=True) or {}
        tweet_text = str(data.get('tweet_text') or '')
        visual_text = str(data.get('visual_text') or '')
        post_id = str(data.get('post_id') or '').strip()
        
        if not tweet_text and not visual_text:
            return jsonify({"error": "No content provided for analysis"}), 400
        
        full_content = (tweet_text + "\n" + visual_text).strip()
        result = predict_defamatory(full_content)
        
        tweet_markers = extract_forensic_markers(tweet_text)
        visual_markers = extract_forensic_markers(visual_text)
        
        source = "Combined"
        if result['is_defamatory']:
            tweet_score = len(tweet_markers['ncic']) + len(tweet_markers['defamatory'])
            visual_score = len(visual_markers['ncic']) + len(visual_markers['defamatory'])
            
            if visual_score > tweet_score:
                source = "Media Attachment"
                result['justification'] = f"Primary evidence found inside Media: {result['justification']}"
            elif tweet_score > visual_score:
                source = "Tweet Text"
                result['justification'] = f"Primary evidence found in Tweet Text: {result['justification']}"
            else:
                source = "Both (Tweet & Media)"
        
        result['evidence_source'] = source
        
        # Persist the verified classification back to fetched_evidence when post_id is provided
        if post_id:
            try:
                conn = sqlite3.connect('forensic.db')
                c = conn.cursor()
                c.execute(
                    'SELECT id FROM fetched_evidence WHERE user_id = ? AND post_id = ? ORDER BY id DESC LIMIT 1',
                    (current_user, post_id)
                )
                row = c.fetchone()
                if row:
                    c.execute(
                        'UPDATE fetched_evidence SET is_defamatory = ?, category = ?, confidence = ? WHERE id = ?',
                        (1 if result['is_defamatory'] else 0, result.get('category', 'Safe'), float(result.get('confidence', 0.0)), row[0])
                    )
                    conn.commit()
                conn.close()
                conn = None
            except Exception as db_e:
                logger.error(f"Failed to update defamation flag: {db_e}")
                if conn is not None:
                    try:
                        conn.close()
                    except Exception:
                        pass
                    conn = None

        log_audit(current_user, "analyze_content", f"Source: {source}, Post: {post_id or 'inline'}")
        return jsonify(result), 200
    except Exception as e:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
        logger.error(f"Analysis error: {e}")
        return jsonify({"error": "Content analysis failed. Please try again."}), 500

def _normalize_hex_hash(h):
    if not h or not isinstance(h, str):
        return ''
    cleaned = h.strip().lower()
    return cleaned[2:] if cleaned.startswith('0x') else cleaned

@app.route('/store-evidence', methods=['POST'])
@token_required
@limiter.limit("20 per hour")
def store_evidence_endpoint(current_user):
    conn = None
    try:
        data = request.get_json(silent=True) or {}
        evidence_data = data.get('evidence')
        if not evidence_data:
            return jsonify({"error": "Evidence data is required"}), 400

        if isinstance(evidence_data, str):
            try:
                evidence_data = json.loads(evidence_data)
            except Exception:
                return jsonify({"error": "Invalid evidence JSON payload"}), 400

        if not isinstance(evidence_data, dict):
            return jsonify({"error": "Invalid evidence format"}), 400

        post_id = str(evidence_data.get("id") or "").strip()
        if not post_id:
            return jsonify({"error": "Post ID is required to anchor evidence"}), 400

        # Server-side integrity guard: require a server-fetched record owned by current_user
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute(
            'SELECT content, author_username, created_at, media_urls, engagement, category, confidence, is_defamatory '
            'FROM fetched_evidence WHERE user_id = ? AND post_id = ? ORDER BY id DESC LIMIT 1',
            (current_user, post_id)
        )
        fetched_row = c.fetchone()

        # Prevent duplicate anchoring of the same post by the same user
        c.execute(
            'SELECT evidence_id, tx_hash, eth_tx_hash FROM stored_evidence WHERE user_id = ? AND post_id = ? ORDER BY id DESC LIMIT 1',
            (current_user, post_id)
        )
        existing_stored = c.fetchone()
        conn.close()
        conn = None

        if existing_stored:
            existing_eth = existing_stored[2]
            return jsonify({
                "evidence_id": existing_stored[0],
                "tx_hash": existing_stored[1],
                "eth_tx_hash": existing_eth,
                "etherscan_url": f"https://sepolia.etherscan.io/tx/{existing_eth}" if existing_eth else "",
                "status": "already_stored"
            }), 200

        if not fetched_row:
            log_audit(current_user, "store_evidence_rejected", f"Unfetched post_id: {post_id}")
            return jsonify({"error": "Evidence must be fetched via ChainForensix before anchoring to the blockchain."}), 400

        # Use server-verified canonical tweet fields (prevents client-side evidence fabrication)
        server_content = decrypt_field(fetched_row[0]) or ""
        server_author = decrypt_field(fetched_row[1]) or ""
        server_created_at = fetched_row[2] or datetime.now(timezone.utc).isoformat()
        try:
            server_media_urls = json.loads(decrypt_field(fetched_row[3])) if fetched_row[3] else []
        except Exception:
            server_media_urls = []
        try:
            server_engagement = json.loads(decrypt_field(fetched_row[4])) if fetched_row[4] else {}
        except Exception:
            server_engagement = {}

        # Preserve optional human-verified visual OCR addendum without allowing alteration of primary tweet text
        client_text = str(evidence_data.get("content") or "")
        final_content = server_content
        if "\n[Visual Content]:" in client_text:
            visual_part = client_text.split("\n[Visual Content]:", 1)[1].strip()[:2000]
            if visual_part:
                final_content = f"{server_content}\n[Visual Content]: {visual_part}"

        defamation = evidence_data.get("defamation") if isinstance(evidence_data.get("defamation"), dict) else {}
        valid_categories = ["Safe", "Defamatory", "Hate Speech"]
        server_cat = fetched_row[5] if fetched_row[5] in valid_categories else None
        defamation_category = server_cat or defamation.get("category", "Safe")
        if defamation_category not in valid_categories:
            defamation_category = "Safe"

        try:
            confidence_val = float(fetched_row[6] if server_cat else defamation.get("confidence", 0.0))
        except (TypeError, ValueError):
            confidence_val = 0.0
        confidence_val = max(0.0, min(1.0, confidence_val))

        sanitized_defamation = {
            "is_defamatory": defamation_category != "Safe",
            "category": defamation_category,
            "confidence": confidence_val,
            "justification": str(defamation.get("justification") or "Forensic classification recorded.")[:1000]
        }

        evidence_for_blockchain = {
            "post_id": post_id,
            "created_at": server_created_at,
            "investigator": str(current_user),
            "text": final_content,
            "author_username": server_author,
            "platform": "Twitter/X",
            "media_urls": server_media_urls,
            "engagement": server_engagement,
            "defamation": sanitized_defamation
        }
        logger.info(f"Anchoring verified post_id={post_id} for user={current_user} (len={len(final_content)})")

        result = store_evidence(evidence_for_blockchain)
        if not result or result.get('evidence_id') == -1:
            err_msg = result.get('error', 'Unknown failure') if result else 'Blockchain service unavailable'
            logger.error(f"Failed to store evidence for post {post_id}: {err_msg}")
            log_audit(current_user, "store_evidence_failed", f"Post: {post_id}")
            return jsonify({"error": f"Blockchain storage failed: {err_msg}"}), 503 if "unavailable" in err_msg.lower() else 500

        tx_hash = result['tx_hash']
        eth_tx_hash = result['eth_tx_hash']
        evidence_id = result['evidence_id']

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute(
            'INSERT INTO stored_evidence (user_id, evidence_id, tx_hash, eth_tx_hash, post_id, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
            (current_user, str(evidence_id), tx_hash, eth_tx_hash, post_id, datetime.now(timezone.utc).isoformat())
        )
        # Update fetched_evidence stored text if visual OCR addendum was confirmed so hash verification matches full content
        if final_content != server_content:
            c.execute(
                'UPDATE fetched_evidence SET content = ?, category = ?, confidence = ?, is_defamatory = ? WHERE user_id = ? AND post_id = ?',
                (encrypt_field(final_content), defamation_category, confidence_val, 1 if defamation_category != 'Safe' else 0, current_user, post_id)
            )
        conn.commit()
        conn.close()
        conn = None

        log_audit(current_user, "store_evidence_success", f"ID: {evidence_id}, TX: {tx_hash}")
        etherscan_url = f"https://sepolia.etherscan.io/tx/{eth_tx_hash}"
        return jsonify({
            "evidence_id": evidence_id,
            "tx_hash": tx_hash,
            "eth_tx_hash": eth_tx_hash,
            "etherscan_url": etherscan_url,
            "status": result.get("status", "confirmed")
        }), 200
    except Exception as e:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
        logger.error(f"Error storing evidence: {str(e)}")
        return jsonify({"error": "Failed to store evidence on blockchain."}), 500

@app.route('/get-evidence', methods=['POST'])
@token_required
def get_evidence_endpoint(current_user):
    conn = None
    try:
        data = request.get_json(silent=True) or {}
        evidence_id = data.get('evidence_id')
        if evidence_id is None or not str(evidence_id).isdigit():
            return jsonify({"error": "Valid evidence ID is required"}), 400

        evidence = get_evidence(int(evidence_id))
        if not evidence:
            return jsonify({"error": "Evidence not found"}), 404

        # Privacy Authorization Check
        is_authorized = False
        on_chain_investigator = str(evidence.get('investigator', ''))
        if on_chain_investigator == str(current_user):
            is_authorized = True
        else:
            try:
                conn = sqlite3.connect('forensic.db')
                c = conn.cursor()
                c.execute('SELECT user_id FROM stored_evidence WHERE evidence_id = ? LIMIT 1', (str(evidence_id),))
                row = c.fetchone()
                if row and str(row[0]) == str(current_user):
                    is_authorized = True
                conn.close()
                conn = None
            except Exception as e:
                logger.error(f"Fallback auth check failed: {e}")
                if conn is not None:
                    conn.close()
                    conn = None

        if not is_authorized:
            log_audit(current_user, "unauthorized_retrieval_attempt", f"Evidence ID: {evidence_id}")
            return jsonify({"error": "Unauthorized: You do not have permission to view this evidence."}), 403

        on_chain_hash = evidence.get('hash', '')
        content = evidence.get('content', '')
        author = evidence.get('author_username', '')
        timestamp = evidence.get('timestamp', '')
        
        is_verified = False
        calculated_hash = None
        verification_status = "skipped"
        engagement_data = {}

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        
        c.execute('SELECT post_id FROM stored_evidence WHERE evidence_id = ? AND user_id = ? LIMIT 1', (str(evidence_id), current_user))
        stored_row = c.fetchone()
        if not stored_row:
            c.execute('SELECT post_id FROM stored_evidence WHERE evidence_id = ? LIMIT 1', (str(evidence_id),))
            stored_row = c.fetchone()
        
        if stored_row and stored_row[0]:
            post_id = stored_row[0]
            c.execute('SELECT content, engagement FROM fetched_evidence WHERE post_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1', (post_id, current_user))
            fetch_row = c.fetchone()
            local_full_content = None
            if fetch_row:
                if fetch_row[0]:
                    local_full_content = decrypt_field(fetch_row[0])
                if fetch_row[1]:
                    try:
                        engagement_data = json.loads(decrypt_field(fetch_row[1]))
                    except Exception:
                        engagement_data = {}

            # Verify against full local content first (handles >1000-char on-chain truncation), then fallback to on-chain content
            norm_on_chain = _normalize_hex_hash(on_chain_hash)
            candidates = [c_txt for c_txt in (local_full_content, content) if c_txt]
            matched_hash = None
            for cand_text in candidates:
                h_val = generate_evidence_hash(cand_text, author, post_id, timestamp)
                if h_val and _normalize_hex_hash(h_val) == norm_on_chain:
                    matched_hash = f"0x{_normalize_hex_hash(h_val)}"
                    break
                if calculated_hash is None and h_val:
                    calculated_hash = f"0x{_normalize_hex_hash(h_val)}"

            if matched_hash:
                calculated_hash = matched_hash
                is_verified = True
                verification_status = "verified"
                c.execute('UPDATE fetched_evidence SET verified = 1 WHERE post_id = ? AND user_id = ?', (post_id, current_user))
            else:
                verification_status = "tampered"
                c.execute('UPDATE fetched_evidence SET verified = 0 WHERE post_id = ? AND user_id = ?', (post_id, current_user))

        c.execute(
            'INSERT INTO requests_log (user_id, request_type, timestamp) VALUES (?, ?, ?)',
            (current_user, 'retrieval', datetime.now(timezone.utc).isoformat())
        )
        conn.commit()
        conn.close()
        conn = None

        defamation_data = {
            "is_defamatory": evidence.get('category') != 'Safe',
            "category": evidence.get('category', 'Safe'),
            "confidence": evidence.get('confidence', 0.0),
            "justification": evidence.get('justification', "Retrieved from blockchain record.")
        }

        evidence_data = {
            "evidence_id": evidence_id,
            "id": on_chain_hash,
            "text": content,
            "author_username": author,
            "investigator": evidence.get('investigator', ''),
            "created_at": timestamp,
            "media_urls": evidence.get('mediaUrls', []),
            "engagement": evidence.get('engagement') or engagement_data,
            "defamation": defamation_data,
            "verification": {
                "is_verified": is_verified,
                "status": verification_status,
                "calculated_hash": calculated_hash,
                "on_chain_hash": on_chain_hash
            }
        }

        log_audit(current_user, "retrieve_evidence_by_id", f"Evidence ID: {evidence_id}")
        return jsonify({"evidence_id": evidence_id, "data": evidence_data}), 200
    except Exception as e:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
        logger.error(f"Failed to retrieve evidence: {str(e)}")
        return jsonify({"error": "Failed to retrieve evidence."}), 500

@app.route('/retrieve-evidence', methods=['POST'])
@token_required
def retrieve_evidence(current_user):
    conn = None
    try:
        data = request.get_json(silent=True) or {}
        tx_hash = data.get('transaction_hash')
        if not tx_hash or not isinstance(tx_hash, str):
            return jsonify({"error": "Transaction hash is required"}), 400

        normalized_tx_hash = tx_hash.strip()
        if not normalized_tx_hash.startswith('0x'):
            normalized_tx_hash = f'0x{normalized_tx_hash}'
        if len(normalized_tx_hash) != 66 or not re.match(r'^0x[0-9a-fA-F]{64}$', normalized_tx_hash):
            return jsonify({"error": "Invalid transaction hash format"}), 400

        # Resolve local mapping (eth_tx_hash -> contract tx_hash, and local stored_evidence row)
        lookup_hash = normalized_tx_hash
        local_stored_row = None
        try:
            conn = sqlite3.connect('forensic.db')
            c = conn.cursor()
            c.execute(
                'SELECT user_id, evidence_id, tx_hash, eth_tx_hash, post_id FROM stored_evidence WHERE eth_tx_hash = ? OR tx_hash = ? LIMIT 1',
                (normalized_tx_hash, normalized_tx_hash)
            )
            local_stored_row = c.fetchone()
            if local_stored_row and local_stored_row[2]:
                lookup_hash = local_stored_row[2]
            conn.close()
            conn = None
        except Exception as db_err:
            logger.warning(f"Database lookup failed during hash normalization: {str(db_err)}")
            if conn is not None:
                conn.close()
                conn = None

        evidence = get_evidence_by_tx_hash(lookup_hash)
        if not evidence:
            return jsonify({"error": "Evidence not found for transaction hash"}), 404

        # Guard against deployed Solidity default-0 mapping bug (unknown txHash returning evidenceArray[0])
        evidence_id = evidence.get('evidence_id', '')
        if str(evidence_id) == '0':
            if local_stored_row is None:
                # No DB record matches this hash — verify whether DB has a DIFFERENT hash recorded for ID 0
                conn = sqlite3.connect('forensic.db')
                c = conn.cursor()
                c.execute('SELECT tx_hash, eth_tx_hash FROM stored_evidence WHERE evidence_id = ? LIMIT 1', ('0',))
                zero_row = c.fetchone()
                conn.close()
                conn = None
                if zero_row and normalized_tx_hash.lower() not in (str(zero_row[0] or '').lower(), str(zero_row[1] or '').lower()):
                    return jsonify({"error": "Evidence not found for transaction hash"}), 404

        on_chain_hash = evidence.get('hash', '')
        content = evidence.get('content', '')
        author = evidence.get('author_username', '')
        timestamp = evidence.get('timestamp', '')

        # Privacy Authorization Check
        is_authorized = False
        on_chain_investigator = str(evidence.get('investigator', ''))
        if on_chain_investigator == str(current_user):
            is_authorized = True
        elif local_stored_row and str(local_stored_row[0]) == str(current_user):
            is_authorized = True
        else:
            try:
                conn = sqlite3.connect('forensic.db')
                c = conn.cursor()
                c.execute(
                    'SELECT user_id FROM stored_evidence WHERE tx_hash = ? OR eth_tx_hash = ? OR evidence_id = ? LIMIT 1',
                    (lookup_hash, normalized_tx_hash, str(evidence_id))
                )
                row = c.fetchone()
                if row and str(row[0]) == str(current_user):
                    is_authorized = True
                conn.close()
                conn = None
            except Exception as e:
                logger.error(f"Fallback TX auth check failed: {e}")
                if conn is not None:
                    conn.close()
                    conn = None

        if not is_authorized:
            log_audit(current_user, "unauthorized_retrieval_attempt", f"TX: {normalized_tx_hash}")
            return jsonify({"error": "Unauthorized: You do not have permission to view this evidence."}), 403

        is_verified = False
        calculated_hash = None
        verification_status = "skipped"
        engagement_data = {}

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        post_id = local_stored_row[4] if (local_stored_row and local_stored_row[4]) else None
        if not post_id:
            c.execute(
                'SELECT post_id FROM stored_evidence WHERE tx_hash = ? OR eth_tx_hash = ? OR evidence_id = ? LIMIT 1',
                (lookup_hash, normalized_tx_hash, str(evidence_id))
            )
            stored_row = c.fetchone()
            if stored_row:
                post_id = stored_row[0]
        
        if post_id:
            c.execute('SELECT content, engagement FROM fetched_evidence WHERE post_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1', (post_id, current_user))
            fetch_row = c.fetchone()
            local_full_content = None
            if fetch_row:
                if fetch_row[0]:
                    local_full_content = decrypt_field(fetch_row[0])
                if fetch_row[1]:
                    try:
                        engagement_data = json.loads(decrypt_field(fetch_row[1]))
                    except Exception:
                        engagement_data = {}

            norm_on_chain = _normalize_hex_hash(on_chain_hash)
            candidates = [c_txt for c_txt in (local_full_content, content) if c_txt]
            matched_hash = None
            for cand_text in candidates:
                h_val = generate_evidence_hash(cand_text, author, post_id, timestamp)
                if h_val and _normalize_hex_hash(h_val) == norm_on_chain:
                    matched_hash = f"0x{_normalize_hex_hash(h_val)}"
                    break
                if calculated_hash is None and h_val:
                    calculated_hash = f"0x{_normalize_hex_hash(h_val)}"

            if matched_hash:
                calculated_hash = matched_hash
                is_verified = True
                verification_status = "verified"
                c.execute('UPDATE fetched_evidence SET verified = 1 WHERE post_id = ? AND user_id = ?', (post_id, current_user))
            else:
                verification_status = "tampered"
                c.execute('UPDATE fetched_evidence SET verified = 0 WHERE post_id = ? AND user_id = ?', (post_id, current_user))

        c.execute(
            'INSERT INTO requests_log (user_id, request_type, timestamp) VALUES (?, ?, ?)',
            (current_user, 'retrieval', datetime.now(timezone.utc).isoformat())
        )
        conn.commit()
        conn.close()
        conn = None

        defamation_data = {
            "is_defamatory": evidence.get('category') != 'Safe',
            "category": evidence.get('category', 'Safe'),
            "confidence": evidence.get('confidence', 0.0),
            "justification": evidence.get('justification', "Retrieved from blockchain record.")
        }

        evidence_data = {
            "evidence_id": evidence_id,
            "eth_tx_hash": local_stored_row[3] if local_stored_row else "",
            "id": on_chain_hash,
            "text": content,
            "author_username": author,
            "investigator": evidence.get('investigator', ''),
            "created_at": timestamp,
            "media_urls": evidence.get('mediaUrls', []),
            "engagement": evidence.get('engagement') or engagement_data,
            "defamation": defamation_data,
            "verification": {
                "is_verified": is_verified,
                "status": verification_status,
                "calculated_hash": calculated_hash,
                "on_chain_hash": on_chain_hash
            }
        }

        log_audit(current_user, "retrieve_evidence_by_hash", f"TX: {normalized_tx_hash}")
        return jsonify(evidence_data), 200
    except Exception as e:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
        logger.error(f"Failed to retrieve evidence by tx hash: {str(e)}")
        return jsonify({"error": "Failed to retrieve evidence."}), 500

@app.route('/get-tx-hash', methods=['POST'])
@token_required
def get_tx_hash(current_user):
    conn = None
    try:
        data = request.get_json(silent=True) or {}
        evidence_id = data.get('evidence_id')
        if evidence_id is None or not str(evidence_id).isdigit():
            return jsonify({"error": "Valid evidence ID is required"}), 400

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute(
            'SELECT tx_hash, eth_tx_hash FROM stored_evidence WHERE evidence_id = ? AND user_id = ?',
            (str(evidence_id), current_user)
        )
        result = c.fetchone()
        conn.close()
        conn = None

        if not result:
            return jsonify({"error": "No transaction hash found for evidence ID"}), 404

        return jsonify({
            "evidence_id": evidence_id,
            "tx_hash": result[0],
            "eth_tx_hash": result[1]
        }), 200
    except Exception as e:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
        logger.error(f"Failed to retrieve transaction hash: {str(e)}")
        return jsonify({"error": "Failed to retrieve transaction hash."}), 500

def _normalize_date_str(date_val):
    if not date_val or not isinstance(date_val, str):
        return None
    s = date_val.strip()
    if '/' in s:
        parts = s.split('/')
        if len(parts) == 3 and all(p.isdigit() for p in parts):
            year = ('20' + parts[2]) if len(parts[2]) == 2 else parts[2]
            return f"{year}-{parts[1].zfill(2)}-{parts[0].zfill(2)}"
        return None
    return s[:10] if re.match(r'^\d{4}-\d{2}-\d{2}', s) else None

def sanitize_report_dates(start_date, end_date):
    # Use EAT (UTC+3) awareness / allow +1 day tolerance so EAT midnight users aren't rejected
    today = (datetime.now(timezone.utc) + timedelta(hours=3)).date()
    today_str = today.isoformat()
    start_date = _normalize_date_str(start_date)
    end_date = _normalize_date_str(end_date)
    if start_date:
        try:
            parsed_start = datetime.strptime(start_date[:10], '%Y-%m-%d').date()
            if parsed_start > today:
                start_date = today_str
        except Exception:
            start_date = None
    if end_date:
        try:
            parsed_end = datetime.strptime(end_date[:10], '%Y-%m-%d').date()
            if parsed_end > today:
                end_date = today_str
        except Exception:
            end_date = None
    if start_date and end_date and start_date > end_date:
        start_date = end_date
    return start_date, end_date

@app.route('/report/<user_id>', methods=['GET'])
@token_required
def report(current_user, user_id):
    if str(current_user) != str(user_id):
        return jsonify({'error': 'Unauthorized access'}), 403

    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    start_date, end_date = sanitize_report_dates(start_date, end_date)
    category = request.args.get('category', 'all')
    action_type = request.args.get('action_type', 'all')

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('SELECT username FROM users WHERE id = ?', (current_user,))
    u_row = c.fetchone()
    if not u_row:
        conn.close()
        return jsonify({'error': 'User not found'}), 404
    username = u_row[0]

    base_query = 'SELECT id, post_id, content, author_username, created_at, media_urls, timestamp, verified, category, confidence FROM fetched_evidence WHERE user_id = ?'
    params = [current_user]

    if start_date:
        base_query += ' AND timestamp >= ?'
        params.append(f"{start_date}T00:00:00")
    if end_date:
        base_query += ' AND timestamp <= ?'
        params.append(f"{end_date}T23:59:59")

    if category == 'Safe':
        base_query += " AND (category IS NULL OR category = 'Safe' OR category = '')"
    elif category and category != 'all':
        base_query += ' AND category = ?'
        params.append(category)

    if action_type == 'stored':
        base_query += ' AND verified = 1'
    elif action_type == 'fetched':
        base_query += ' AND (verified = 2 OR verified = 0)'

    c.execute(base_query, params)
    fetched = []
    for r in c.fetchall():
        try:
            content = decrypt_field(r[2])
            author = decrypt_field(r[3])
            media = json.loads(decrypt_field(r[5])) if r[5] else []
        except Exception:
            content = ''
            author = ''
            media = []
        fetched.append({
            'id': r[0],
            'post_id': r[1],
            'content': content,
            'author_username': author,
            'created_at': r[4],
            'media_urls': media,
            'timestamp': r[6],
            'verified': r[7],
            'category': r[8] if r[8] else 'Pending',
            'confidence': r[9] if r[9] else 0.0
        })

    stored_query = '''
        SELECT s.id, s.evidence_id, s.tx_hash, s.eth_tx_hash, s.timestamp, s.post_id,
               f.content, f.author_username, f.category, f.confidence, f.engagement
        FROM stored_evidence s
        LEFT JOIN fetched_evidence f ON s.post_id = f.post_id AND s.user_id = f.user_id
        WHERE s.user_id = ?
    '''
    stored_params = [current_user]

    if start_date:
        stored_query += ' AND s.timestamp >= ?'
        stored_params.append(f"{start_date}T00:00:00")
    if end_date:
        stored_query += ' AND s.timestamp <= ?'
        stored_params.append(f"{end_date}T23:59:59")
    if category == 'Safe':
        stored_query += " AND (f.category IS NULL OR f.category = 'Safe' OR f.category = 'Pending' OR f.category = '')"
    elif category and category != 'all':
        stored_query += ' AND f.category = ?'
        stored_params.append(category)

    c.execute(stored_query, stored_params)
    stored = []
    seen_stored_ids = set()
    for r in c.fetchall():
        if r[0] in seen_stored_ids:
            continue
        seen_stored_ids.add(r[0])
        try:
            content = decrypt_field(r[6]) if r[6] else ''
            author = decrypt_field(r[7]) if r[7] else ''
            engagement = json.loads(decrypt_field(r[10])) if r[10] else {}
        except Exception:
            content = ''
            author = ''
            engagement = {}
        stored.append({
            'id': r[0],
            'evidence_id': r[1],
            'tx_hash': r[2],
            'eth_tx_hash': r[3],
            'timestamp': r[4],
            'post_id': r[5],
            'content': content,
            'author_username': author,
            'category': r[8] if r[8] else 'Pending',
            'confidence': r[9] if r[9] else 0.0,
            'engagement': engagement
        })

    conn.close()

    return jsonify({'username': username, 'fetched': fetched, 'stored': stored})

@app.route('/report-stats/<user_id>', methods=['GET'])
@token_required
def report_stats(current_user, user_id):
    if str(current_user) != str(user_id):
        return jsonify({'error': 'Unauthorized access'}), 403

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()

    now = datetime.now(timezone.utc)
    month_ago = now - timedelta(days=30)
    week_ago = now - timedelta(days=7)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    yesterday_start = today_start - timedelta(days=1)
    yesterday_end = today_start - timedelta(seconds=1)

    def get_detailed_stats(start, end=None):
        uid = int(current_user)
        params = [uid, start.isoformat()]
        time_filter = "AND timestamp >= ?"
        if end:
            params.append(end.isoformat())
            time_filter = "AND timestamp >= ? AND timestamp < ?"
        
        c.execute(f'SELECT COUNT(*) FROM fetched_evidence WHERE user_id = ? {time_filter}', params)
        scanned = c.fetchone()[0]
        
        c.execute(f'SELECT COUNT(*) FROM stored_evidence WHERE user_id = ? {time_filter}', params)
        secured = c.fetchone()[0]
        
        c.execute(f'SELECT COUNT(*) FROM fetched_evidence WHERE user_id = ? AND is_defamatory = 1 {time_filter}', params)
        threats = c.fetchone()[0]

        fetches = scanned
        retrievals = secured

        c.execute(f"SELECT COUNT(*) FROM fetched_evidence WHERE user_id = ? AND category = 'Safe' {time_filter}", params)
        safe = c.fetchone()[0]
        c.execute(f"SELECT COUNT(*) FROM fetched_evidence WHERE user_id = ? AND category = 'Defamatory' {time_filter}", params)
        defamatory = c.fetchone()[0]
        c.execute(f"SELECT COUNT(*) FROM fetched_evidence WHERE user_id = ? AND category = 'Hate Speech' {time_filter}", params)
        hate_speech = c.fetchone()[0]

        return {
            'scanned': scanned, 
            'secured': secured, 
            'threats': threats,
            'fetches': fetches,
            'retrievals': retrievals,
            'categories': {
                'safe': safe,
                'defamatory': defamatory,
                'hate_speech': hate_speech
            }
        }

    monthly = get_detailed_stats(month_ago)
    weekly = get_detailed_stats(week_ago)
    yesterday = get_detailed_stats(yesterday_start, yesterday_end)
    today = get_detailed_stats(today_start)

    trend = []
    for i in range(7):
        day_start = today_start - timedelta(days=i)
        day_end = day_start + timedelta(days=1) - timedelta(seconds=1)
        stats = get_detailed_stats(day_start, day_end)
        trend.append({
            'date': day_start.strftime('%b %d'),
            'fetches': stats['fetches'],
            'retrievals': stats['retrievals']
        })
    trend.reverse()

    conn.close()

    return jsonify({
        'monthly': monthly,
        'weekly': weekly,
        'daily': {
            'yesterday': yesterday,
            'today': today
        },
        'trend': trend
    })

@app.route('/wrapped', methods=['GET'])
@token_required
def get_user_wrapped(current_user):
    now = datetime.now(timezone.utc)
    default_year = now.year - 1 if now.month == 1 else now.year
    year_param = request.args.get('year', type=int)
    year = year_param if (year_param and 2020 <= year_param <= 2100) else default_year
    next_year = year + 1

    year_start = f'{year}-01-01T00:00:00'
    year_end = f'{next_year}-01-01T00:00:00'
    uid = int(current_user)

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()

    try:
        c.execute('SELECT username, created_at, is_admin FROM users WHERE id = ?', (uid,))
        user_row = c.fetchone()
        if not user_row:
            return jsonify({'error': 'User not found'}), 404

        username = user_row[0] or 'Investigator'
        member_since = str(user_row[1]) if user_row[1] else None
        is_admin = bool(user_row[2])

        c.execute(
            '''SELECT timestamp, category, is_defamatory, confidence
               FROM fetched_evidence
               WHERE user_id = ? AND timestamp >= ? AND timestamp < ?''',
            (uid, year_start, year_end)
        )
        fetched_rows = c.fetchall()

        c.execute(
            '''SELECT timestamp
               FROM stored_evidence
               WHERE user_id = ? AND timestamp >= ? AND timestamp < ?''',
            (uid, year_start, year_end)
        )
        stored_rows = c.fetchall()

        c.execute(
            '''SELECT action, timestamp
               FROM audit_logs
               WHERE user_id = ? AND timestamp >= ? AND timestamp < ?''',
            (uid, year_start, year_end)
        )
        audit_rows = c.fetchall()

        month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        full_month_names = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ]
        monthly_counts = [0] * 12
        active_dates = set()
        hour_buckets = {'morning': 0, 'afternoon': 0, 'evening': 0, 'night': 0}

        safe_count = 0
        defamatory_count = 0
        hate_speech_count = 0
        flagged_count = 0
        confidence_sum = 0.0
        confidence_count = 0
        highest_confidence = 0.0
        first_activity = None

        def _record_timestamp(ts_val):
            nonlocal first_activity
            if not ts_val:
                return
            ts_str = str(ts_val)
            if first_activity is None or ts_str < first_activity:
                first_activity = ts_str
            if len(ts_str) >= 10:
                active_dates.add(ts_str[:10])
            try:
                month_idx = int(ts_str[5:7]) - 1
                if 0 <= month_idx < 12:
                    monthly_counts[month_idx] += 1
                if len(ts_str) >= 13:
                    hour_utc = int(ts_str[11:13])
                    hour_eat = (hour_utc + 3) % 24
                    if 5 <= hour_eat < 12:
                        hour_buckets['morning'] += 1
                    elif 12 <= hour_eat < 17:
                        hour_buckets['afternoon'] += 1
                    elif 17 <= hour_eat < 22:
                        hour_buckets['evening'] += 1
                    else:
                        hour_buckets['night'] += 1
            except (ValueError, IndexError):
                pass

        for ts_val, cat, is_def, conf in fetched_rows:
            _record_timestamp(ts_val)
            cat_str = (cat or '').strip()
            if cat_str == 'Safe':
                safe_count += 1
            elif cat_str == 'Defamatory':
                defamatory_count += 1
            elif cat_str == 'Hate Speech':
                hate_speech_count += 1

            if is_def or cat_str in ('Defamatory', 'Hate Speech'):
                flagged_count += 1

            if conf is not None:
                try:
                    c_val = float(conf)
                    if c_val <= 1.0:
                        c_val *= 100.0
                    confidence_sum += c_val
                    confidence_count += 1
                    if c_val > highest_confidence:
                        highest_confidence = c_val
                except (ValueError, TypeError):
                    pass

        for (ts_val,) in stored_rows:
            if ts_val and len(str(ts_val)) >= 10:
                active_dates.add(str(ts_val)[:10])

        reports_generated = 0
        retrievals_verified = 0
        for action, ts_val in audit_rows:
            act = (action or '').lower()
            if 'report' in act:
                reports_generated += 1
            if 'retrieve' in act or 'verify' in act or 'get_evidence' in act:
                retrievals_verified += 1
            if ts_val and len(str(ts_val)) >= 10:
                active_dates.add(str(ts_val)[:10])

        posts_analyzed = len(fetched_rows)
        evidence_anchored = len(stored_rows)
        total_audit_actions = len(audit_rows)
        anchoring_rate = round((evidence_anchored / posts_analyzed) * 100) if posts_analyzed > 0 else 0
        avg_confidence = round(confidence_sum / confidence_count, 1) if confidence_count > 0 else 0.0
        highest_confidence = round(highest_confidence, 1)

        max_month_count = max(monthly_counts) if monthly_counts else 0
        if max_month_count > 0:
            busiest_idx = monthly_counts.index(max_month_count)
            busiest_month = full_month_names[busiest_idx]
        else:
            busiest_month = None

        peak_bucket = max(hour_buckets, key=hour_buckets.get) if sum(hour_buckets.values()) > 0 else None
        rhythm_labels = {
            'morning': ('Morning Investigator', 'Most of your analyses happened between 5 AM and noon.'),
            'afternoon': ('Daylight Analyst', 'You did your sharpest forensic work during afternoon hours.'),
            'evening': ('Evening Sentinel', 'You protected digital evidence well into the evening.'),
            'night': ('Night Owl Investigator', 'Late-night vigilance kept volatile evidence safe before deletion.'),
        }
        rhythm_title, rhythm_desc = rhythm_labels.get(
            peak_bucket,
            ('Ready for Action', f'Your {next_year} forensic rhythm starts with your next analysis.')
        )

        if posts_analyzed == 0 and evidence_anchored == 0 and total_audit_actions == 0:
            persona = {
                'title': 'Fresh Horizon Explorer',
                'tagline': f'Ready to make {next_year} your year of verifiable digital evidence.',
                'badge': 'NEW YEAR PIONEER'
            }
        elif evidence_anchored >= 5 and anchoring_rate >= 50:
            persona = {
                'title': 'Blockchain Guardian',
                'tagline': 'You consistently sealed volatile posts with immutable on-chain proof.',
                'badge': 'CHAIN OF CUSTODY PRO'
            }
        elif flagged_count >= 5 and posts_analyzed > 0 and (flagged_count / posts_analyzed) >= 0.45:
            persona = {
                'title': 'Defamation & Hate Speech Hunter',
                'tagline': 'Your keen eye surfaced high-risk content before it vanished from X.',
                'badge': 'HIGH-SIGNAL TRIAGE'
            }
        elif reports_generated >= 3 or retrievals_verified >= 3:
            persona = {
                'title': 'Court-Ready Archivist',
                'tagline': 'You turned raw social media traces into structured forensic dossiers.',
                'badge': 'DOSSIER SPECIALIST'
            }
        elif peak_bucket == 'night':
            persona = {
                'title': 'Midnight Evidence Sentinel',
                'tagline': 'While the timeline slept, you preserved the truth.',
                'badge': 'NIGHT WATCH'
            }
        else:
            persona = {
                'title': 'Digital Truth Investigator',
                'tagline': f'You kept forensic integrity strong throughout {year}.',
                'badge': f'{year} INVESTIGATOR'
            }

        platform_summary = None
        if is_admin:
            c.execute('SELECT COUNT(*) FROM fetched_evidence WHERE timestamp >= ? AND timestamp < ?', (year_start, year_end))
            plat_fetched = c.fetchone()[0]
            c.execute('SELECT COUNT(*) FROM stored_evidence WHERE timestamp >= ? AND timestamp < ?', (year_start, year_end))
            plat_stored = c.fetchone()[0]
            c.execute('SELECT COUNT(*) FROM users')
            plat_users = c.fetchone()[0]
            platform_summary = {
                'total_posts_analyzed': plat_fetched,
                'total_evidence_anchored': plat_stored,
                'total_users': plat_users
            }

        return jsonify({
            'year': year,
            'next_year': next_year,
            'username': username,
            'member_since': member_since,
            'is_admin': is_admin,
            'has_activity': (posts_analyzed + evidence_anchored + total_audit_actions) > 0,
            'stats': {
                'posts_analyzed': posts_analyzed,
                'evidence_anchored': evidence_anchored,
                'anchoring_rate': anchoring_rate,
                'reports_generated': reports_generated,
                'retrievals_verified': retrievals_verified,
                'total_audit_actions': total_audit_actions,
                'active_days': len(active_dates),
                'avg_confidence': avg_confidence,
                'highest_confidence': highest_confidence,
                'first_activity': first_activity,
                'categories': {
                    'safe': safe_count,
                    'defamatory': defamatory_count,
                    'hate_speech': hate_speech_count,
                    'flagged': flagged_count
                }
            },
            'monthly_activity': [
                {'month': month_names[i], 'count': monthly_counts[i]}
                for i in range(12)
            ],
            'busiest_month': {
                'name': busiest_month,
                'count': max_month_count
            },
            'rhythm': {
                'title': rhythm_title,
                'description': rhythm_desc
            },
            'persona': persona,
            'platform_summary': platform_summary
        })
    finally:
        conn.close()

@app.route('/generate-report/<user_id>', methods=['POST'])
@token_required
def generate_report(current_user, user_id):
    if str(current_user) != str(user_id):
        return jsonify({'error': 'Unauthorized access'}), 403

    data = request.get_json(silent=True) or {}
    charts = data.get('charts') if isinstance(data.get('charts'), dict) else {}
    chart_activity = _safe_base64_image(charts.get('weekly', ''))
    chart_daily = _safe_base64_image(charts.get('daily', ''))
    chart_harm = _safe_base64_image(charts.get('harm', ''))
    filters = data.get('filters') if isinstance(data.get('filters'), dict) else {}
    extended = bool(data.get('extended', False))
    max_fetched = 10000 if extended else 1000
    max_stored = 5000 if extended else 500

    start_date = filters.get('start_date')
    end_date = filters.get('end_date')
    start_date, end_date = sanitize_report_dates(start_date, end_date)
    category = str(filters.get('category') or 'all')
    action_type = str(filters.get('action_type') or 'all')

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('SELECT username FROM users WHERE id = ?', (current_user,))
    u_row = c.fetchone()
    if not u_row:
        conn.close()
        return jsonify({'error': 'User not found'}), 404
    username = u_row[0]
    report_subject = f"Activity Report for {username}"

    base_query = 'SELECT post_id, content, author_username, created_at, media_urls, timestamp, verified, category, confidence FROM fetched_evidence WHERE user_id = ?'
    params = [current_user]

    if start_date:
        base_query += ' AND timestamp >= ?'
        params.append(f"{start_date}T00:00:00")
    if end_date:
        base_query += ' AND timestamp <= ?'
        params.append(f"{end_date}T23:59:59")

    if category == 'Safe':
        base_query += " AND (category IS NULL OR category = 'Safe' OR category = '')"
    elif category and category != 'all':
        base_query += ' AND category = ?'
        params.append(category)

    if action_type == 'stored':
        base_query += ' AND verified = 1'
    elif action_type == 'fetched':
        base_query += ' AND (verified = 2 OR verified = 0)'

    c.execute(base_query, params)
    fetched = c.fetchall()

    decrypted_fetched = []
    for r in fetched:
        try:
            content = decrypt_field(r[1])
            author = decrypt_field(r[2])
            media = json.loads(decrypt_field(r[4])) if r[4] else []
        except Exception:
            content = ''
            author = ''
            media = []
        decrypted_fetched.append((
            r[0], content, author, r[3], media, r[5], r[6], r[7] or 'Pending', r[8] or 0.0
        ))
    fetched = decrypted_fetched

    stored_query = 'SELECT s.id, s.evidence_id, s.tx_hash, s.eth_tx_hash, s.timestamp, s.post_id, f.content, f.author_username, f.category, f.confidence FROM stored_evidence s LEFT JOIN fetched_evidence f ON s.post_id = f.post_id AND s.user_id = f.user_id WHERE s.user_id = ?'
    stored_params = [current_user]

    if start_date:
        stored_query += ' AND s.timestamp >= ?'
        stored_params.append(f"{start_date}T00:00:00")
    if end_date:
        stored_query += ' AND s.timestamp <= ?'
        stored_params.append(f"{end_date}T23:59:59")

    c.execute(stored_query, stored_params)
    stored_raw = c.fetchall()

    decrypted_stored = []
    seen_ids = set()
    for r in stored_raw:
        if r[0] in seen_ids:
            continue
        seen_ids.add(r[0])
        try:
            content = decrypt_field(r[6]) if r[6] else ''
            author = decrypt_field(r[7]) if r[7] else ''
        except Exception:
            content = ''
            author = ''
        decrypted_stored.append((r[1], r[2], r[3], r[4], r[5], content, author, r[8] or 'Pending', r[9] or 0.0))
    stored = decrypted_stored

    now = datetime.now(timezone.utc)
    conn.close()

    safe_count = sum(1 for item in fetched if item[7] == 'Safe')
    defamatory_count = sum(1 for item in fetched if item[7] == 'Defamatory')
    hate_count = sum(1 for item in fetched if item[7] == 'Hate Speech')

    esc = lambda v: html_lib.escape(str(v if v is not None else ''), quote=True)
    network_name, _, _ = _get_blockchain_network_info()
    generated_utc_str = now.strftime('%Y-%m-%d %H:%M:%S UTC')
    section_106b_html = _build_section_106b_appendix_html(
        esc=esc,
        report_subject=report_subject,
        operator_name=username,
        generated_at_str=generated_utc_str,
        fetched_records=fetched[:max_fetched],
        stored_records=stored[:max_stored],
        is_admin_report=False,
    )

    html_content = f"""
    <html>
    <head>
        <meta charset="UTF-8">
        <style>
            body {{ font-family: 'Segoe UI', Arial, sans-serif; color: #333; line-height: 1.6; max-width: 800px; margin: auto; }}
            .header {{ text-align: center; border-bottom: 2px solid #1a73e8; padding-bottom: 20px; margin-bottom: 30px; }}
            h1 {{ color: #1a73e8; margin-bottom: 5px; }}
            .metadata {{ color: #666; font-size: 12px; margin-bottom: 20px; }}
            h2 {{ color: #1a73e8; border-left: 5px solid #1a73e8; padding-left: 10px; margin-top: 32px; }}
            .evidence {{ border: 1px solid #eee; padding: 15px; margin: 15px 0; border-radius: 8px; background: #fafafa; page-break-inside: avoid; }}
            .verified {{ color: #10b981; font-weight: bold; }}
            .not-verified {{ color: #ef4444; font-weight: bold; }}
            .skipped {{ color: #94a3b8; }}
            .stats-grid {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 30px; }}
            .stat-card {{ background: #f5f5f5; border-radius: 8px; padding: 15px; text-align: center; border-left: 3px solid #1a73e8; }}
            .stat-value {{ font-size: 24px; font-weight: 700; color: #1a73e8; }}
            .stat-label {{ font-size: 10px; text-transform: uppercase; color: #666; margin-top: 5px; }}
            .filters {{ background: #f5f5f5; padding: 15px; border-radius: 8px; margin-bottom: 20px; }}
            .filter-tag {{ background: #ddd; padding: 4px 10px; border-radius: 15px; font-size: 11px; margin-right: 8px; display: inline-block; }}
            .charts-container {{ display: flex; flex-wrap: wrap; justify-content: space-around; margin-top: 30px; }}
            .chart-box {{ width: 45%; text-align: center; margin-bottom: 20px; page-break-inside: avoid; }}
            .chart-img {{ width: 100%; border: 1px solid #ddd; border-radius: 8px; }}
            .cert-appendix {{ page-break-before: always; }}
            .cert-notice {{ background: #f5f5f5; border-left: 4px solid #1a73e8; padding: 12px 15px; border-radius: 6px; font-size: 12px; color: #444; margin-bottom: 20px; }}
            .cert-table {{ width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px; }}
            .cert-table th, .cert-table td {{ border: 1px solid #ddd; padding: 6px 8px; text-align: left; vertical-align: top; }}
            .cert-table th {{ background: #1a73e8; color: #fff; font-weight: 600; }}
            .cert-list {{ padding-left: 20px; margin: 10px 0; }}
            .cert-list li {{ margin-bottom: 8px; }}
            .sig-grid {{ display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px 24px; margin-top: 10px; }}
            .sig-field {{ page-break-inside: avoid; }}
            .sig-label {{ display: block; font-size: 11px; font-weight: 600; color: #555; margin-bottom: 18px; }}
            .sig-line {{ border-bottom: 1px solid #333; height: 14px; }}
            .footer {{ margin-top: 50px; text-align: center; font-size: 10px; color: #999; border-top: 1px solid #eee; padding-top: 20px; }}
        </style>
    </head>
    <body>
        <div class="header">
            <h1>Forensic Evidence Dossier</h1>
            <p>{esc(report_subject)}</p>
            <div class="metadata">
                Date Generated (UTC): {generated_utc_str}
            </div>
        </div>

        <div class="filters">
            <span class="filter-tag">Category: {esc(category)}</span>
            <span class="filter-tag">Action: {esc(action_type)}</span>
            {f'<span class="filter-tag">From: {esc(start_date)}</span>' if start_date else ''}
            {f'<span class="filter-tag">To: {esc(end_date)}</span>' if end_date else ''}
        </div>

        <div class="stats-grid">
            <div class="stat-card"><div class="stat-value">{len(fetched)}</div><div class="stat-label">Scans</div></div>
            <div class="stat-card"><div class="stat-value">{len(stored)}</div><div class="stat-label">Stored</div></div>
            <div class="stat-card"><div class="stat-value">{defamatory_count + hate_count}</div><div class="stat-label">Flagged</div></div>
            <div class="stat-card"><div class="stat-value">{safe_count}</div><div class="stat-label">Safe</div></div>
        </div>

        {(f'''<h2>Forensic Analytics</h2>
        <div class="charts-container">
            {f'<div class="chart-box"><h3>7-Day Activity</h3><img class="chart-img" src="data:image/png;base64,{chart_activity}" /></div>' if chart_activity else ''}
            {f'<div class="chart-box"><h3>Daily Fetches</h3><img class="chart-img" src="data:image/png;base64,{chart_daily}" /></div>' if chart_daily else ''}
            {f'<div class="chart-box"><h3>Harm Assessment</h3><img class="chart-img" src="data:image/png;base64,{chart_harm}" /></div>' if chart_harm else ''}
        </div>''') if chart_activity or chart_daily or chart_harm else ''}

        <h2>Captured Evidence Intelligence ({len(fetched)})</h2>
        {''.join([
            f"<div class='evidence'>"
            f"<p><strong>Network Post ID:</strong> {esc(r[0])}</p>"
            f"<p><strong>Source X URL:</strong> <span style='word-break:break-all;'>{esc(_format_x_post_url(r[2], r[0]))}</span></p>"
            f"<p><strong>Extracted Content:</strong> <i style='color: #444;'>{esc(r[1])}</i></p>"
            f"<p><strong>Subject Handle:</strong> @{esc(r[2])}</p>"
            f"<p><strong>Post Timestamp:</strong> {esc(r[3])}</p>"
            f"<p><strong>Category:</strong> {esc(r[7])}</p>"
            f"<p><strong>AI Confidence:</strong> {float(r[8] or 0):.2%}</p>"
            f"<p><strong>System Log Time:</strong> {esc(r[5])}</p>"
            f"<p><strong>Integrity Status:</strong> "
            f"<span class='{ 'verified' if r[6]==1 else 'not-verified' if r[6]==0 else 'skipped' }'>"
            f"{ 'Verified: Cryptographically Matches' if r[6]==1 else 'Alert: Potential Hash Mismatch' if r[6]==0 else 'Pending Verification' }</span></p>"
            "</div>"
            for r in fetched[:max_fetched]
        ])}

        <h2>Immutable Blockchain Anchor Log</h2>
        {''.join([
            f"<div class='evidence'><p><strong>Evidence Vault UID:</strong> {esc(r[0])}</p>"
            f"<p><strong>Internal Storage Hash:</strong> <code style='font-size: 10px;'>{esc(r[1])}</code></p>"
            f"<p><strong>On-Chain Transaction Hash ({esc(network_name)}):</strong> <code style='font-size: 10px;'>{esc(r[2])}</code></p>"
            f"<p><strong>Content:</strong> <i>{esc(r[5])}</i></p>"
            f"<p><strong>Author:</strong> @{esc(r[6])}</p>"
            f"<p><strong>Category:</strong> {esc(r[7])}</p>"
            f"<p><strong>Anchored At:</strong> {esc(r[3])}</p></div>"
            for r in stored[:max_stored]
        ])}

        {section_106b_html}

        <div class="footer">
            <p>This document contains cryptographically secured forensic evidence from ChainForensix (https://chainforensix.com).<br/>
            Any alteration to the digital content will invalidate the on-chain anchor.</p>
        </div>
    </body>
    </html>
    """

    try:
        pdf = generate_pdf(html_content)
    except Exception as e:
        logger.error(f"PDF generation failed for user {current_user}: {e}")
        return jsonify({'error': 'PDF generation failed'}), 500

    pdf_sha256 = hashlib.sha256(pdf).hexdigest()
    log_audit(current_user, "generate_report", f"User: {current_user}, SHA256: {pdf_sha256}")

    response = make_response(pdf)
    response.headers['Content-Type'] = 'application/pdf'
    response.headers['X-Report-SHA256'] = pdf_sha256
    response.headers['Content-Disposition'] = f'attachment; filename="forensic_report_{int(current_user)}.pdf"'
    return response

# ===============================================================
# =================== CHATBOT ENDPOINTS ========================
# ===============================================================

import uuid

# -- Knowledge Base --
CHATBOT_KB = {
    "greeting": {
        "keywords": ["hello", "hi", "hey", "good morning", "good afternoon", "good evening", "greetings"],
        "response": "Welcome to ChainForensix! I'm your digital forensics assistant. I can help you with:\n\n* Understanding how our platform works\n* Troubleshooting errors you might encounter\n* Guiding you through the analysis workflow\n* Scheduling a consultation with a forensic expert\n\nHow can I assist you today?"
    },
    "what_is": {
        "keywords": ["what is chainforensix", "what does this do", "what is this platform", "what do you do", "about", "purpose", "explain the system"],
        "response": "ChainForensix is an AI-powered forensic evidence platform for social media content. Here's what we do:\n\n1. **Fetch & Capture** -- Scrape X (Twitter) posts with full metadata\n2. **AI Analysis** -- Our Afro-XLMR model classifies content as Safe, Defamatory, or Hate Speech\n3. **Blockchain Anchoring** -- Store evidence immutably on Ethereum (Sepolia) for legal integrity\n4. **Verification** -- Retrieve and cryptographically verify stored evidence\n5. **Reporting** -- Generate forensic reports with full audit trails\n\nWould you like to know more about any of these features?"
    },
    "how_it_works": {
        "keywords": ["how does it work", "how it works", "workflow", "process", "steps", "how to use"],
        "response": "Here's the ChainForensix workflow:\n\n**Step 1: Login Register** -- Create an account and verify your email\n**Step 2: Fetch a Post** -- Go to the Analysis page, enter an X Post ID or search by content\n**Step 3: AI Classification** -- Our model analyzes the content for defamatory or hate speech patterns\n**Step 4: Store on Blockchain** -- Click 'Secure on Blockchain' to create an immutable evidence record\n**Step 5: Retrieve and Verify** -- Use the Evidence page to retrieve and verify stored evidence\n**Step 6: Generate Reports** -- Create professional forensic reports from the Reports page\n\nNeed help with a specific step?"
    },
    "fetch_help": {
        "keywords": ["fetch", "scrape", "post id", "how to fetch", "analysis page", "find a post", "get a tweet"],
        "response": "To fetch an X post for analysis:\n\n1. Navigate to the **Analysis** page (you must be logged in)\n2. Enter the **Post ID** -- this is the number at the end of a tweet URL (e.g., from twitter.com/user/status/**1234567890**)\n3. Or use **Search by Content** -- paste the text from the post and we'll find matching tweets\n4. Click **Initialize Forensic Fetch**\n5. Review the AI analysis results\n6. Click **Secure on Blockchain** to store the evidence\n\nHaving trouble? Let me know the specific error you're seeing."
    },
    "blockchain_help": {
        "keywords": ["blockchain", "store evidence", "ethereum", "sepolia", "smart contract", "immutable", "tx hash", "transaction"],
        "response": "ChainForensix uses the **Ethereum Sepolia testnet** to store evidence:\n\n* Each piece of evidence gets a unique **Evidence ID** and **Transaction Hash**\n* The content hash is stored on-chain -- making it tamper-proof\n* You can verify any evidence by checking the hash on Sepolia Etherscan\n* The blockchain record proves the evidence existed at a specific point in time\n\nNote: Blockchain storage may take 15-30 seconds depending on network conditions. If you see a timeout error, try again in a moment."
    },
    "retrieve_help": {
        "keywords": ["retrieve", "verify", "evidence page", "get evidence", "check evidence", "verification"],
        "response": "To retrieve and verify stored evidence:\n\n1. Go to the **Evidence** page\n2. Your stored evidence will be listed automatically\n3. Click on any evidence entry to see full details\n4. The system re-calculates the content hash and compares it to the blockchain record\n5. A green checkmark means the evidence is intact and verified\n\nYou can also search by Evidence ID or Transaction Hash."
    },
    "report_help": {
        "keywords": ["report", "generate report", "pdf", "forensic report", "download report", "reports page"],
        "response": "To generate a forensic report:\n\n1. Go to the **Reports** page\n2. View your analysis statistics and activity metrics\n3. Click **Generate Report** to create a professional PDF\n4. The report includes: evidence summary, AI classification results, blockchain verification, and audit trail\n\nReports are downloadable as PDF files for legal or investigative use."
    },
    "pricing": {
        "keywords": ["pricing", "cost", "how much", "free", "paid", "subscription", "plans", "mainnet", "donate", "sponsor", "license", "buy"],
        "response": "ChainForensix offers four options on our **Pricing & Support** page (/pricing):\n\n* **Free Community Sandbox**: Free X capture, AI triage, Swahili/English OCR, and Sepolia testnet anchoring.\n* **Client-Funded Mainnet & Certified Dossier**: Pay per case (from KES 2,500 / $20) for mainnet blockchain anchoring and court-ready PDF dossiers.\n* **Institutional Licensing & Acquisition**: White-label deployment or full platform acquisition for law firms, NGOs, and media houses.\n* **Sponsor Mainnet Launch**: Support our transition to permanent mainnet.\n\nWould you like to schedule a consultation or request a certified dossier?"
    },
    "schedule": {
        "keywords": ["schedule", "appointment", "consultation", "book", "meeting", "call"],
        "response": "__SCHEDULE_FORM__"
    },
    "talk_to_expert": {
        "keywords": ["talk to expert", "human", "real person", "speak to someone", "support agent", "talk to someone", "human expert", "speak to expert"],
        "response": "__ESCALATE__"
    },
    "methodology": {
        "keywords": ["methodology", "ai model", "afro-xlmr", "how does the ai work", "classification", "machine learning", "nlp"],
        "response": "Our AI engine uses **Afro-XLMR**, a multilingual transformer model optimized for African languages:\n\n* **3-Class Classification**: Safe, Defamatory, Hate Speech\n* **Forensic Lexicons**: Custom dictionaries for Kenyan political speech, NCIC-monitored terms, and security-related language\n* **Dual-Evidence Analysis**: Analyzes both tweet text and OCR-extracted text from images\n* **Confidence Scoring**: Provides probability scores for each classification category\n\nYou can read more on our Methodology page. Need more technical details?"
    }
}

# -- Error Troubleshooting Knowledge Base --
ERROR_KB = {
    "rate_limit": {
        "keywords": ["too many requests", "429", "rate limit", "rate-limit", "ratelimit", "slow down", "limit exceeded"],
        "response": "**Rate Limit Error (429 -- Too Many Requests)**\n\nThis happens when you've made too many API calls in a short period. Our limits are:\n* 200 requests per day\n* 50 requests per hour\n* 20 search queries per hour\n\n**What to do:**\n1. Wait 10-15 minutes before trying again\n2. Avoid rapid-fire submissions -- wait for each request to complete\n3. Use Post ID instead of text search when possible (it's more efficient)\n4. If you need higher limits for professional use, consider scheduling a consultation\n\nThe rate limit resets automatically."
    },
    "auth_expired": {
        "keywords": ["token expired", "token has expired", "session expired", "logged out", "expired"],
        "response": "**Session Expired**\n\nYour login session lasts 24 hours. When it expires:\n\n1. You'll be redirected to the login page\n2. Simply log in again with your credentials\n3. Your evidence and reports are safely stored and will be there when you return\n\nTip: If this happens frequently, make sure your browser isn't clearing cookies automatically."
    },
    "auth_missing": {
        "keywords": ["token is missing", "401", "unauthorized", "not authenticated", "missing token"],
        "response": "**Authentication Error (401)**\n\nThis means you're not logged in or your session is invalid.\n\n**What to do:**\n1. Go to the **Login** page and sign in\n2. If you just registered, check your email for the **activation link** first\n3. Make sure cookies are enabled in your browser\n4. Try clearing your browser cache and logging in again\n\nStill having issues? I can connect you with our support team."
    },
    "account_not_activated": {
        "keywords": ["not activated", "403", "activation", "activate account", "check your email", "activation link"],
        "response": "**Account Not Activated (403)**\n\nYour account exists but hasn't been activated yet.\n\n**What to do:**\n1. Check your email inbox (and spam/junk folder) for the activation email from ChainForensix\n2. Click the activation link in the email\n3. If you can't find it, go to the Login page and click **'Resend Activation Email'**\n4. The activation link expires after 1 hour -- request a new one if needed\n\nOnce activated, you can log in normally."
    },
    "network_error": {
        "keywords": ["network error", "connection", "could not connect", "timeout", "server down", "unreachable", "fetch failed"],
        "response": "**Network / Connection Error**\n\nThis usually means the server is temporarily unreachable.\n\n**What to do:**\n1. Check your internet connection\n2. Try refreshing the page\n3. Wait 30 seconds and try again -- our server may be restarting\n4. If using the system for the first time after a period of inactivity, the server may need 1-2 minutes to wake up (we use Render free tier)\n\nIf the problem persists for more than 5 minutes, it may be a server issue."
    },
    "blockchain_error": {
        "keywords": ["error storing", "blockchain error", "store error", "store failed", "eth_tx_hash", "smart contract", "gas"],
        "response": "**Blockchain Storage Error**\n\nThis can happen due to Ethereum network congestion or configuration issues.\n\n**What to do:**\n1. Wait 30-60 seconds and try the 'Secure on Blockchain' button again\n2. Check that the post was fetched successfully (you need fetched data first)\n3. If you see 'gas' related errors -- the network might be congested, try again later\n4. The evidence is still saved in our database even if the blockchain step fails\n\nNeed urgent help? I can escalate this to our technical team."
    },
    "analysis_error": {
        "keywords": ["error analyzing", "analysis failed", "model error", "prediction error", "ai error", "classification error"],
        "response": "**AI Analysis Error**\n\nThe forensic AI model encountered an issue during content classification.\n\n**What to do:**\n1. Try submitting the content again\n2. If the post contains only images with no text, the OCR model may need to initialize first\n3. Very short text (< 5 characters) may not produce reliable results\n4. If the error persists, the model service may be restarting\n\nThe system defaults to 'Safe' classification when the model is unavailable, so no data is lost."
    },
    "registration_error": {
        "keywords": ["registration failed", "registration error", "can't register", "signup failed", "username taken", "password requirements"],
        "response": "**Registration Error**\n\nCommon registration issues:\n\n**Username requirements:**\n* At least 3 characters\n* Only letters, numbers, and underscores\n\n**Password requirements:**\n* At least 8 characters\n* Must include: uppercase, lowercase, number, and special character (@$!%*?&)\n\n**Other issues:**\n* Username or email already in use -- try a different one\n* Make sure all fields are filled in\n\nNeed a human to help you? I can connect you with support."
    },
    "password_reset": {
        "keywords": ["forgot password", "reset password", "can't login", "wrong password", "reset link", "password reset"],
        "response": "**Password Reset**\n\n1. Go to the **Login** page\n2. Click **'Forgot Password?'**\n3. Enter your registered email address\n4. Check your inbox (and spam folder) for the reset link\n5. Click the link and set a new password\n\n**Note:** The reset link expires in 1 hour. Your new password must meet the same requirements as registration (8+ chars, mixed case, number, special character)."
    },
    "generic_error": {
        "keywords": ["error", "something went wrong", "not working", "broken", "issue", "problem", "bug", "fail"],
        "response": "I see you're experiencing an issue. To help you better, could you tell me:\n\n1. **Which page** are you on? (Analysis, Evidence, Reports, Login)\n2. **What were you trying to do?** (Fetching a post, storing evidence, generating a report)\n3. **What's the exact error message** you're seeing?\n\nOr you can paste the error text here and I'll help diagnose it.\n\nIf you'd prefer, I can connect you with a human expert who can help directly."
    }
}

# -- Page-Context Error Mapping (for authenticated users) --
PAGE_CONTEXT_HELP = {
    "analyze": {
        "context": "Analysis / Fetch page",
        "common_errors": [
            "**Too Many Requests (429):** You've hit the rate limit. Wait 10-15 min or use Post ID instead of text search.",
            "**Network Error:** Server may be waking up. Wait 30 seconds and retry.",
            "**Post Not Found:** Double-check the Post ID -- it should be the number at the end of the tweet URL.",
            "**OCR Service Unavailable:** The image text reader is still initializing. You can manually enter text from images."
        ]
    },
    "retrieve": {
        "context": "Evidence Retrieval page",
        "common_errors": [
            "**No Evidence Found:** You may not have stored any evidence yet. Go to Analysis first.",
            "**Verification Failed:** The content hash doesn't match -- this could indicate tampering.",
            "**Network Error:** Server may be waking up. Wait and retry."
        ]
    },
    "report": {
        "context": "Reports page",
        "common_errors": [
            "**PDF Generation Failed:** The report service may need wkhtmltopdf installed on the server.",
            "**No Data:** You need to have analyzed and stored evidence before generating reports.",
            "**Metrics Showing Zero:** This is normal if you haven't performed any actions recently."
        ]
    },
    "login": {
        "context": "Login / Authentication",
        "common_errors": [
            "**Invalid Credentials:** Check your username and password for typos.",
            "**Account Not Activated:** Check your email for the activation link.",
            "**Rate Limited:** Too many login attempts. Wait a few minutes."
        ]
    }
}

def get_chatbot_response(message, page_context=None, is_authenticated=False):
    """Process user message and return an appropriate bot response."""
    msg_lower = message.lower().strip()
    
    # 1. Check for error-related queries first (higher priority when authenticated)
    if is_authenticated:
        # Check if the user is pasting an actual error message
        for key, entry in ERROR_KB.items():
            for kw in entry["keywords"]:
                if kw in msg_lower:
                    response = entry["response"]
                    # Append page-specific context if available
                    if page_context and page_context in PAGE_CONTEXT_HELP:
                        ctx = PAGE_CONTEXT_HELP[page_context]
                        response += f"\n\n---\n**Common issues on the {ctx['context']}:**\n"
                        response += "\n".join(f"* {e}" for e in ctx["common_errors"])
                    return {"type": "error_help", "response": response}
    
    # Also check errors for unauthenticated users (auth-related)
    for key, entry in ERROR_KB.items():
        for kw in entry["keywords"]:
            if kw in msg_lower:
                return {"type": "error_help", "response": entry["response"]}
    
    # 2. Check general knowledge base
    for key, entry in CHATBOT_KB.items():
        for kw in entry["keywords"]:
            if kw in msg_lower:
                resp = entry["response"]
                if resp == "__SCHEDULE_FORM__":
                    return {"type": "schedule", "response": "I'd be happy to help you schedule a consultation with one of our forensic experts. Please fill in the form below."}
                if resp == "__ESCALATE__":
                    return {"type": "escalate", "response": "I'll connect you with a human expert. Let me record our conversation so they have full context when they reach out to you. Please provide your contact details."}
                return {"type": "info", "response": resp}
    
    # 3. Page context help (when authenticated and on a specific page)
    if page_context and page_context in PAGE_CONTEXT_HELP:
        ctx = PAGE_CONTEXT_HELP[page_context]
        page_response = f"I see you're on the **{ctx['context']}**. Here are some common issues and solutions:\n\n"
        page_response += "\n".join(f"* {e}" for e in ctx["common_errors"])
        page_response += "\n\nCould you describe the specific issue you're facing? Or paste the error message you see."
        return {"type": "page_help", "response": page_response}
    
    # 4. Fallback
    return {
        "type": "fallback",
        "response": "I'm not sure I understand that question yet. Here's what I can help with:\n\n* **How ChainForensix works** -- ask me about the platform\n* **Troubleshooting errors** -- paste any error message and I'll help\n* **Feature guidance** -- ask about fetching, analysis, blockchain, or reports\n* **Schedule a consultation** -- book time with a forensic expert\n* **Talk to a human** -- I can escalate to our support team\n\nOr try asking in a different way!"
    }

# --- Chatbot Owner Notifications (Brevo/Sib API) ---
def send_owner_email(subject, html_content):
    """Send an email notification to the site owner using Brevo (Sib) API."""
    api_key = os.getenv('BREVO_API_KEY')
    if not api_key:
        logger.warning("BREVO_API_KEY not found in environment. Email notification skipped.")
        return False
        
    url = "https://api.brevo.com/v3/smtp/email"
    headers = {
        "accept": "application/json",
        "api-key": api_key,
        "content-type": "application/json"
    }
    
    sender_email = os.getenv('SENDER_EMAIL', 'briannjoki619@gmail.com')
    owner_email = os.getenv('OWNER_NOTIFY_EMAIL', 'info@chainforensix.com')
    payload = {
        "sender": {"name": "ChainForensix Assistant", "email": sender_email},
        "to": [{"email": owner_email, "name": "ChainForensix Team"}],
        "subject": subject,
        "htmlContent": html_content
    }
    
    try:
        response = requests.post(url, headers=headers, json=payload, timeout=10)
        if response.status_code in [201, 202, 200]:
            logger.info(f"Owner notification email sent successfully: {subject}")
            return True
        else:
            logger.error(f"Failed to send Brevo email: {response.status_code} - {response.text}")
            return False
    except Exception as e:
        logger.error(f"Error sending Brevo email: {e}")
        return False

@app.route('/chatbot/message', methods=['POST'])
@limiter.limit("30 per minute")
def chatbot_message():
    data = request.get_json(silent=True) or {}
    message = str(data.get('message') or '').strip()[:1000]
    session_id = str(data.get('session_id') or str(uuid.uuid4()))[:100]
    page_context = str(data.get('page_context') or '')[:100]
    
    if not message:
        return jsonify({'error': 'Message is required'}), 400
    
    # Check if user is authenticated
    is_authenticated = False
    try:
        token = _extract_request_token()
        if token:
            decoded = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            if not _is_token_revoked(decoded.get('jti')):
                is_authenticated = True
    except Exception:
        pass
    
    # Get response from the knowledge engine
    result = get_chatbot_response(message, page_context, is_authenticated)
    
    # Store the conversation
    try:
        timestamp = datetime.now(timezone.utc).isoformat()
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute('INSERT INTO chatbot_conversations (session_id, role, message, page_context, timestamp) VALUES (?, ?, ?, ?, ?)',
                  (session_id, 'user', message, page_context, timestamp))
        c.execute('INSERT INTO chatbot_conversations (session_id, role, message, page_context, timestamp) VALUES (?, ?, ?, ?, ?)',
                  (session_id, 'bot', result['response'], page_context, timestamp))
        conn.commit()
        conn.close()
    except Exception as e:
        logger.error(f"Chatbot conversation logging failed: {e}")
    
    return jsonify({
        'response': result['response'],
        'type': result['type'],
        'session_id': session_id
    }), 200

@app.route('/chatbot/schedule', methods=['POST'])
@limiter.limit("10 per minute")
def chatbot_schedule():
    data = request.get_json(silent=True) or {}
    name = str(data.get('name') or '').strip()[:120]
    email = str(data.get('email') or '').strip()[:254]
    phone = str(data.get('phone') or '').strip()[:40]
    topic = str(data.get('topic') or '').strip()[:150]
    preferred_date = str(data.get('preferred_date') or '').strip()[:30]
    preferred_time = str(data.get('preferred_time') or '').strip()[:30]
    msg = str(data.get('message') or '').strip()[:2000]
    session_id = str(data.get('session_id') or '').strip()[:100]
    
    if not name or not email:
        return jsonify({'error': 'Name and email are required'}), 400
    
    if not re.match(r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$', email):
        return jsonify({'error': 'Please provide a valid email address'}), 400
    
    try:
        timestamp = datetime.now(timezone.utc).isoformat()
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute(
            'INSERT INTO expert_appointments (name, email, phone, topic, preferred_date, preferred_time, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            (name, email, phone, topic, preferred_date, preferred_time, msg, 'pending', timestamp)
        )
        if session_id:
            c.execute('INSERT INTO chatbot_conversations (session_id, role, message, timestamp) VALUES (?, ?, ?, ?)',
                      (session_id, 'system', f'Appointment scheduled: {name}, {email}, {topic}', timestamp))
        conn.commit()
        conn.close()
        
        esc = lambda v: html_lib.escape(str(v or ''), quote=True)
        email_subject = f"New Consultation: {name} - {topic}"
        email_body = f"""
        <h3>New Forensic Expert Consultation Requested</h3>
        <p><strong>Name:</strong> {esc(name)}</p>
        <p><strong>Email:</strong> {esc(email)}</p>
        <p><strong>Phone:</strong> {esc(phone)}</p>
        <p><strong>Topic:</strong> {esc(topic)}</p>
        <p><strong>Preferred Date:</strong> {esc(preferred_date)}</p>
        <p><strong>Preferred Time:</strong> {esc(preferred_time)}</p>
        <p><strong>Message:</strong> {esc(msg)}</p>
        <hr>
        <p>This request was submitted via the ChainForensix Assistant Chatbot.</p>
        """
        send_owner_email(email_subject, email_body)
        
        return jsonify({
            'message': f'Appointment scheduled successfully! Our forensic expert will reach out to you at {email}.',
            'type': 'schedule_confirmed'
        }), 201
    except Exception as e:
        logger.error(f"Appointment scheduling failed: {e}")
        return jsonify({'error': 'Failed to schedule appointment. Please try again.'}), 500

@app.route('/chatbot/escalate', methods=['POST'])
@limiter.limit("10 per minute")
def chatbot_escalate():
    data = request.get_json(silent=True) or {}
    session_id = str(data.get('session_id') or '').strip()[:100]
    name = str(data.get('name') or '').strip()[:120]
    email = str(data.get('email') or '').strip()[:254]
    summary = str(data.get('summary') or '').strip()[:2000]
    
    if not email:
        return jsonify({'error': 'Email is required so our expert can reach you'}), 400
    
    try:
        timestamp = datetime.now(timezone.utc).isoformat()
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        
        if session_id:
            c.execute('UPDATE chatbot_conversations SET escalated = 1 WHERE session_id = ?', (session_id,))
        
        c.execute(
            'INSERT INTO expert_appointments (name, email, phone, topic, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            (name or 'Website Visitor', email, '', 'Live Support Request', 
             f'Escalated from chatbot. Session: {session_id}. Summary: {summary}', 
             'escalated', timestamp)
        )
        
        c.execute('INSERT INTO chatbot_conversations (session_id, role, message, timestamp) VALUES (?, ?, ?, ?)',
                  (session_id, 'system', f'Conversation escalated to human expert. Contact: {email}', timestamp))
        
        conn.commit()
        conn.close()
        
        esc = lambda v: html_lib.escape(str(v or ''), quote=True)
        email_subject = f"HIGH PRIORITY: Chatbot Escalation from {email}"
        email_body = f"""
        <h3>Chatbot Escalation Support Request</h3>
        <p><strong>Visitor Email:</strong> {esc(email)}</p>
        <p><strong>Visitor Name:</strong> {esc(name or 'Website Visitor')}</p>
        <p><strong>Session ID:</strong> {esc(session_id)}</p>
        <p><strong>Issue Summary / Conversation Content:</strong></p>
        <div style="background: #f4f4f4; padding: 15px; border-radius: 5px; white-space: pre-wrap;">
        {esc(summary)}
        </div>
        <hr>
        <p>Please review the full conversation in the dashboard and reach out to the visitor immediately.</p>
        """
        send_owner_email(email_subject, email_body)

        return jsonify({
            'message': f'Your conversation has been recorded and flagged for our expert team. A specialist will reach out to you at {email} as soon as possible.',
            'type': 'escalated'
        }), 200
    except Exception as e:
        logger.error(f"Chatbot escalation failed: {e}")
        return jsonify({'error': 'Failed to escalate. Please try again later.'}), 500

@app.route('/logout', methods=['POST'])
def logout():
    token = _extract_request_token()
    if token:
        try:
            decoded = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            _revoke_token_jti(decoded.get('jti'))
            if decoded.get('user_id'):
                log_audit(decoded['user_id'], "logout", "Session revoked")
        except Exception:
            pass
    response = make_response(jsonify({'message': 'Logged out'}), 200)
    response.delete_cookie('token', path='/')
    return response

@app.route('/admin/change-password-force', methods=['POST'])
@token_required
def change_password_force(current_user):
    conn = None
    try:
        data = request.get_json(silent=True) or {}
        new_password = data.get('password')
        
        if not new_password:
            return jsonify({'error': 'New password is required'}), 400
            
        validation_error = validate_auth_input(password=new_password)
        if validation_error:
            return jsonify({'error': validation_error}), 400
            
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute('SELECT is_admin, force_password_change, password_history FROM users WHERE id = ?', (current_user,))
        row = c.fetchone()
        
        if not row:
            conn.close()
            return jsonify({'error': 'User not found'}), 404
            
        is_admin_user, force_change, password_history = row[0], row[1], row[2]
        
        if not is_admin_user:
            conn.close()
            return jsonify({'error': 'Unauthorized. Admin account required.'}), 403
            
        if force_change != 1:
            conn.close()
            return jsonify({'error': 'Password change not required.'}), 400
            
        if password_history:
            try:
                history_list = json.loads(password_history)
                for old_hash in history_list:
                    if isinstance(old_hash, str):
                        old_hash = old_hash.encode('utf-8')
                    if checkpw(new_password.encode('utf-8'), old_hash):
                        conn.close()
                        return jsonify({'error': 'New password cannot be any of your last 5 passwords.'}), 400
            except Exception as e:
                logger.error(f"Error checking password history: {e}")

        new_hash = hashpw(new_password.encode('utf-8'), gensalt()).decode('utf-8')
        
        # Cryptographically secure 12-char alphanumeric recovery key: FRSC-XXXX-XXXX-XXXX
        chars = string.ascii_uppercase + string.digits
        part1 = ''.join(secrets.choice(chars) for _ in range(4))
        part2 = ''.join(secrets.choice(chars) for _ in range(4))
        part3 = ''.join(secrets.choice(chars) for _ in range(4))
        recovery_key = f"FRSC-{part1}-{part2}-{part3}"
        
        hashed_recovery = hashpw(recovery_key.encode('utf-8'), gensalt()).decode('utf-8')
        
        try:
            history_list = json.loads(password_history) if password_history else []
        except Exception:
            history_list = []
        
        history_list.append(new_hash)
        history_list = history_list[-PASSWORD_HISTORY_SIZE:]
        new_history = json.dumps(history_list)
        
        c.execute('''
            UPDATE users 
            SET password = ?, 
                recovery_key_hash = ?, 
                force_password_change = 0, 
                password_history = ?,
                last_password_change = ?
            WHERE id = ?
        ''', (new_hash, hashed_recovery, new_history, datetime.now(timezone.utc).isoformat(), current_user))
        
        conn.commit()
        conn.close()
        conn = None
        
        log_audit(current_user, "admin_force_password_change", "Generated recovery key and updated password")
        
        return jsonify({
            'message': 'Password changed successfully.',
            'recovery_key': recovery_key
        }), 200
    except Exception as e:
        if conn is not None:
            conn.close()
        logger.error(f"Error in change_password_force: {e}")
        return jsonify({'error': 'Failed to update administrator password.'}), 500

# Create default admin user if not exists
def create_admin_user():
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    
    # Check if admin user already exists
    c.execute('SELECT id FROM users WHERE is_admin = 1')
    admin_exists = c.fetchone()
    
    if not admin_exists:
        # Create admin user
        admin_password = 'admin123'
        hashed_password = hashpw(admin_password.encode('utf-8'), gensalt())
        
        c.execute('''
            INSERT INTO users (username, password, email, is_active, is_admin, force_password_change, created_at) 
            VALUES (?, ?, ?, 1, 1, 1, ?)
        ''', ('admin', hashed_password.decode('utf-8'), 'admin@forensix.local', datetime.now().isoformat()))
        
        conn.commit()
        conn.close()
        print('Created admin user: admin / admin123')
        return True
    else:
        # Check if the existing admin is still using the default password 'admin123'
        c.execute('SELECT password, force_password_change FROM users WHERE is_admin = 1 LIMIT 1')
        row = c.fetchone()
        if row:
            hashed_pw, force_change = row[0], row[1]
            if isinstance(hashed_pw, str):
                hashed_pw = hashed_pw.encode('utf-8')
            # Check if it is still the default admin123
            if checkpw('admin123'.encode('utf-8'), hashed_pw):
                if force_change != 1:
                    c.execute('UPDATE users SET force_password_change = 1 WHERE is_admin = 1')
                    conn.commit()
                    print('Default admin password detected - force_password_change enabled.')
        conn.close()
        print('Admin user already exists - proceeding with existing user')
        return True

@app.route('/admin/stats', methods=['GET'])
@admin_required
def admin_report_stats(current_user):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('SELECT COUNT(*) FROM users')
    total_users = c.fetchone()[0]
    c.execute('SELECT COUNT(*) FROM fetched_evidence')
    total_scans = c.fetchone()[0]
    c.execute('SELECT COUNT(*) FROM stored_evidence')
    total_secured = c.fetchone()[0]
    c.execute('SELECT COUNT(*) FROM audit_logs')
    total_logs = c.fetchone()[0]
    conn.close()
    
    return jsonify({
        'total_users': total_users,
        'total_scans': total_scans,
        'total_secured': total_secured,
        'total_logs': total_logs
    })

@app.route('/admin/ai-stats', methods=['GET'])
@admin_required
def admin_ai_stats(current_user):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('SELECT category, COUNT(*) FROM fetched_evidence GROUP BY category')
    rows = c.fetchall()
    conn.close()
    
    stats = {
        'Safe': 0,
        'Defamatory': 0,
        'Hate Speech': 0
    }
    for r in rows:
        if r[0] in stats:
            stats[r[0]] = r[1]
        elif r[0] is None:
            stats['Safe'] += r[1]
            
    return jsonify(stats)

@app.route('/admin/users/pending', methods=['GET'])
@admin_required
def admin_pending_users(current_user):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute("SELECT id, username, email, created_at FROM users WHERE account_status = 'pending'")
    rows = c.fetchall()
    conn.close()
    return jsonify({'users': [{'id': r[0], 'username': r[1], 'email': r[2], 'created_at': r[3]} for r in rows]})

@app.route('/admin/registration-status', methods=['GET'])
def admin_reg_status():
    return jsonify({'enabled': True})

@app.route('/admin/users', methods=['GET'])
@admin_required
def admin_get_users(current_user):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('SELECT id, username, email, is_active, is_admin, account_status, failed_attempts, lockout_until, last_login, last_login_ip FROM users WHERE is_admin = 0')
    rows = c.fetchall()
    conn.close()
    return jsonify({'users': [
        {'id': r[0], 'username': r[1], 'email': r[2], 'is_active': r[3], 'is_admin': r[4], 
         'account_status': r[5], 'failed_attempts': r[6], 'lockout_until': r[7], 'last_login': r[8], 'last_login_ip': r[9]} 
        for r in rows
    ]})

@app.route('/admin/unlock-user/<int:user_id>', methods=['POST'])
@admin_required
def admin_unlock_user(current_user, user_id):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('UPDATE users SET failed_attempts = 0, lockout_until = NULL WHERE id = ?', (user_id,))
    conn.commit()
    conn.close()
    log_audit(current_user, "unlock_user", f"Unlocked user {user_id}")
    return jsonify({'message': 'User unlocked successfully'}), 200

@app.route('/admin/security-stats', methods=['GET'])
@admin_required
def admin_security_stats(current_user):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    
    c.execute('SELECT COUNT(*) FROM users WHERE lockout_until IS NOT NULL')
    locked_count = c.fetchone()[0]
    
    cutoff_24h = (datetime.now(timezone.utc) - timedelta(hours=24)).isoformat()
    c.execute("SELECT COUNT(*) FROM audit_logs WHERE action = 'login_failed' AND timestamp > ?", (cutoff_24h,))
    failed_logins_24h = c.fetchone()[0]
    
    c.execute('SELECT username, failed_attempts, lockout_until FROM users WHERE failed_attempts >= 3')
    suspicious_users = c.fetchall()
    
    c.execute("SELECT u.username, a.action, a.details, a.timestamp FROM audit_logs a JOIN users u ON a.user_id = u.id WHERE a.action LIKE 'login_%' ORDER BY a.timestamp DESC LIMIT 20")
    recent_login_activity = c.fetchall()
    
    conn.close()
    
    return jsonify({
        'locked_accounts': locked_count,
        'failed_logins_24h': failed_logins_24h,
        'suspicious_users': [{'username': r[0], 'failed_attempts': r[1], 'lockout_until': r[2]} for r in suspicious_users],
        'recent_activity': [{'username': r[0], 'action': r[1], 'details': r[2], 'timestamp': r[3]} for r in recent_login_activity]
    }), 200

@app.route('/admin/activities', methods=['GET'])
@admin_required
def admin_get_activities(current_user):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('''
        SELECT a.id, u.username, a.action, a.details, a.timestamp 
        FROM audit_logs a 
        JOIN users u ON a.user_id = u.id 
        ORDER BY a.timestamp DESC LIMIT 100
    ''')
    rows = c.fetchall()
    conn.close()
    return jsonify({'activities': [{'id': r[0], 'username': r[1], 'action': r[2], 'details': r[3], 'timestamp': r[4]} for r in rows]})

@app.route('/admin/report-stats', methods=['GET'])
@admin_required
def admin_report_stats_preview(current_user):
    user_id = request.args.get('user_id')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    start_date, end_date = sanitize_report_dates(start_date, end_date)
    category = request.args.get('category')
    action_type = request.args.get('action_type')

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    now = datetime.now(timezone.utc)

    base_query = 'SELECT COUNT(*) FROM fetched_evidence WHERE user_id IS NOT NULL'
    base_params = []
    if user_id and user_id != 'all':
        base_query += ' AND user_id = ?'
        base_params.append(user_id)
    if start_date:
        base_query += ' AND timestamp >= ?'
        base_params.append(f"{start_date}T00:00:00")
    if end_date:
        base_query += ' AND timestamp <= ?'
        base_params.append(f"{end_date}T23:59:59")
    if category and category != 'all':
        base_query += ' AND category = ?'
        base_params.append(category)
    if action_type == 'stored':
        base_query += ' AND verified = 1'
    elif action_type == 'fetched':
        base_query += ' AND (verified = 2 OR verified = 0)'

    c.execute(base_query, list(base_params))
    scanned = c.fetchone()[0]

    secured_query = 'SELECT COUNT(DISTINCT s.id) FROM stored_evidence s LEFT JOIN fetched_evidence f ON s.post_id = f.post_id AND s.user_id = f.user_id WHERE s.user_id IS NOT NULL'
    secured_params = []
    if user_id and user_id != 'all':
        secured_query += ' AND s.user_id = ?'
        secured_params.append(user_id)
    if start_date:
        secured_query += ' AND s.timestamp >= ?'
        secured_params.append(f"{start_date}T00:00:00")
    if end_date:
        secured_query += ' AND s.timestamp <= ?'
        secured_params.append(f"{end_date}T23:59:59")
    if category and category != 'all':
        secured_query += ' AND f.category = ?'
        secured_params.append(category)
    c.execute(secured_query, secured_params)
    secured = c.fetchone()[0]

    threat_query = base_query + " AND category IN ('Defamatory', 'Hate Speech')"
    c.execute(threat_query, base_params)
    threats = c.fetchone()[0]

    dist_query = base_query.replace('SELECT COUNT(*)', 'SELECT category, COUNT(*)') + ' GROUP BY category'
    c.execute(dist_query, base_params)
    rows = c.fetchall()

    dist = {'Safe': 0, 'Defamatory': 0, 'Hate Speech': 0}
    for r in rows:
        cat = r[0] or 'Safe'
        if cat in dist:
            dist[cat] = r[1]

    if dist.get('Safe', 0) == 0 and dist.get('Pending', 0) == 0 and dist.get(None, 0) == 0:
        total_with_category = sum(dist.values())
        if scanned > total_with_category:
            dist['Safe'] = scanned - total_with_category

    safe_count = dist.get('Safe', 0) + dist.get('Pending', 0) + dist.get(None, 0)
    defamatory_count = dist.get('Defamatory', 0)
    hate_speech_count = dist.get('Hate Speech', 0)

    trend = []
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    for i in range(6, -1, -1):
        day_start = today - timedelta(days=i)
        day_end = day_start + timedelta(days=1) - timedelta(seconds=1)
        c.execute('SELECT COUNT(*) FROM fetched_evidence WHERE user_id IS NOT NULL AND timestamp >= ? AND timestamp <= ?',
                  (day_start.isoformat(), day_end.isoformat()))
        day_scans = c.fetchone()[0]
        c.execute('SELECT COUNT(*) FROM stored_evidence s WHERE s.timestamp >= ? AND timestamp <= ?',
                  (day_start.isoformat(), day_end.isoformat()))
        day_stored = c.fetchone()[0]
        trend.append({'date': day_start.strftime('%b %d'), 'scanned': day_scans, 'secured': day_stored})

    conn.close()
    return jsonify({
        'totals': {'scanned': scanned, 'secured': secured, 'threats': threats},
        'categories': {'Safe': safe_count, 'Defamatory': defamatory_count, 'Hate Speech': hate_speech_count},
        'trend': trend
    })

@app.route('/admin/report/evidence', methods=['GET'])
@admin_required
def admin_report_evidence(current_user, user_id=None):
    user_id = request.args.get('user_id')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    start_date, end_date = sanitize_report_dates(start_date, end_date)
    category = request.args.get('category')
    action_type = request.args.get('action_type')

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()

    cat_params = []
    if category and category == 'Safe':
        cat_filter = " AND (category IS NULL OR category = 'Safe' OR category = 'Pending')"
    elif category and category != 'all':
        cat_filter = " AND category = ?"
        cat_params = [category]
    else:
        cat_filter = ""

    query = 'SELECT post_id, content, author_username, timestamp, category, verified FROM fetched_evidence WHERE user_id IS NOT NULL'
    params = []
    if user_id and user_id != 'all':
        query += ' AND user_id = ?'
        params.append(user_id)

    if start_date:
        query += ' AND timestamp >= ?'
        params.append(f"{start_date}T00:00:00")
    if end_date:
        query += ' AND timestamp <= ?'
        params.append(f"{end_date}T23:59:59")

    query += cat_filter
    params.extend(cat_params)

    if action_type == 'stored':
        query += ' AND verified = 1'
    elif action_type == 'fetched':
        query += ' AND (verified = 2 OR verified = 0)'

    query += ' ORDER BY timestamp DESC LIMIT 200'
    c.execute(query, params)
    rows = c.fetchall()
    conn.close()

    evidence = [{
        'post_id': r[0],
        'content': decrypt_field(r[1]),
        'author_username': decrypt_field(r[2]),
        'timestamp': r[3],
        'category': r[4] if r[4] else 'Pending',
        'verified': r[5]
    } for r in rows]

    log_audit(current_user, "admin_view_report_evidence", f"Filter user={user_id or 'all'}, count={len(evidence)}")
    return jsonify({'evidence': evidence})

@app.route('/admin/generate-activity-report', methods=['POST'])
@admin_required
def admin_gen_act_report(current_user):
    return admin_gen_rep(current_user)

@app.route('/admin/generate-report', methods=['POST'])
@admin_required
def admin_gen_rep(current_user):
    data = request.get_json(silent=True) or {}
    user_id = data.get('user_id')
    filters = data.get('filters') if isinstance(data.get('filters'), dict) else {}
    charts = data.get('charts') if isinstance(data.get('charts'), dict) else {}
    extended = bool(data.get('extended', False))
    max_fetched = 10000 if extended else 1000
    max_stored = 5000 if extended else 500

    target_user_id = None if (not user_id or user_id == 'all') else user_id

    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()

    if target_user_id:
        c.execute('SELECT username FROM users WHERE id = ?', (target_user_id,))
        row = c.fetchone()
        username = row[0] if row else 'Unknown'
    else:
        username = 'All Investigators'

    start_date = filters.get('start_date')
    end_date = filters.get('end_date')
    start_date, end_date = sanitize_report_dates(start_date, end_date)
    category = str(filters.get('category') or 'all')
    action_type = str(filters.get('action_type') or 'all')

    base_query = 'SELECT post_id, content, author_username, timestamp, category, verified FROM fetched_evidence WHERE user_id IS NOT NULL'
    params = []

    if target_user_id:
        base_query += ' AND user_id = ?'
        params.append(target_user_id)

    if start_date:
        base_query += ' AND timestamp >= ?'
        params.append(f"{start_date}T00:00:00")
    if end_date:
        base_query += ' AND timestamp <= ?'
        params.append(f"{end_date}T23:59:59")

    if category == 'Safe':
        base_query += " AND (category IS NULL OR category = 'Safe' OR category = '')"
    elif category and category != 'all':
        base_query += ' AND category = ?'
        params.append(category)

    if action_type == 'stored':
        base_query += ' AND verified = 1'
    elif action_type == 'fetched':
        base_query += ' AND (verified = 2 OR verified = 0)'

    c.execute(base_query, params)
    fetched_rows = c.fetchall()
    fetched = []
    for r in fetched_rows:
        try:
            fetched.append((r[0], decrypt_field(r[1]), decrypt_field(r[2]), r[3], r[4], r[5]))
        except Exception:
            fetched.append((r[0], '', '', r[3], r[4], r[5]))

    stored_query = 'SELECT s.evidence_id, s.tx_hash, s.eth_tx_hash, s.timestamp FROM stored_evidence s WHERE s.user_id IS NOT NULL'
    stored_params = []
    if target_user_id:
        stored_query += ' AND s.user_id = ?'
        stored_params.append(target_user_id)
    if start_date:
        stored_query += ' AND s.timestamp >= ?'
        stored_params.append(f"{start_date}T00:00:00")
    if end_date:
        stored_query += ' AND s.timestamp <= ?'
        stored_params.append(f"{end_date}T23:59:59")

    c.execute(stored_query, stored_params)
    stored_rows = c.fetchall()
    stored = [(r[0], r[1], r[2], r[3], '', '') for r in stored_rows]

    conn.close()

    now = datetime.now(timezone.utc)
    safe_count = sum(1 for r in fetched if r[4] == 'Safe' or not r[4])
    defamatory_count = sum(1 for r in fetched if r[4] == 'Defamatory')
    hate_count = sum(1 for r in fetched if r[4] == 'Hate Speech')
    report_subject = f'Filtered Report for {username}' if target_user_id else 'Report for all investigators'

    chart_activity = _safe_base64_image(charts.get('weekly', ''))
    chart_daily = _safe_base64_image(charts.get('daily', ''))
    chart_harm = _safe_base64_image(charts.get('harm', ''))

    esc = lambda v: html_lib.escape(str(v if v is not None else ''), quote=True)
    network_name, _, _ = _get_blockchain_network_info()
    generated_utc_str = now.strftime('%Y-%m-%d %H:%M:%S UTC')
    section_106b_html = _build_section_106b_appendix_html(
        esc=esc,
        report_subject=report_subject,
        operator_name=username if target_user_id else 'All Investigators',
        generated_at_str=generated_utc_str,
        fetched_records=fetched[:max_fetched],
        stored_records=stored[:max_stored],
        is_admin_report=True,
    )

    fetched_html = (
        ''.join([
            f"<div class='evidence'><p><strong>Network Post ID:</strong> {esc(r[0])}</p>"
            f"<p><strong>Source X URL:</strong> <span style='word-break:break-all;'>{esc(_format_x_post_url(r[2], r[0]))}</span></p>"
            f"<p><strong>Content:</strong> {esc(r[1])}</p>"
            f"<p><strong>Author:</strong> @{esc(r[2])}</p>"
            f"<p><strong>Timestamp:</strong> {esc(r[3])}</p></div>"
            for r in fetched[:max_fetched]
        ]) if fetched else '<p>No evidence found.</p>'
    )

    stored_html = (
        ''.join([
            f"<div class='evidence'><p><strong>Evidence ID:</strong> {esc(r[0])}</p>"
            f"<p><strong>TX Hash:</strong> {esc(r[1])}</p>"
            f"<p><strong>On-Chain Transaction Hash ({esc(network_name)}):</strong> <code>{esc(r[2])}</code></p>"
            f"<p><strong>Saved:</strong> {esc(r[3])}</p></div>"
            for r in stored[:max_stored]
        ]) if stored else '<p>No stored records.</p>'
    )

    charts_html = (
        f'''<h2>Forensic Analytics</h2>
        <div class="charts-container">
            {f'<div class="chart-box"><h3>7-Day Activity</h3><img class="chart-img" src="data:image/png;base64,{chart_activity}" /></div>' if chart_activity else ''}
            {f'<div class="chart-box"><h3>Daily Fetches</h3><img class="chart-img" src="data:image/png;base64,{chart_daily}" /></div>' if chart_daily else ''}
            {f'<div class="chart-box"><h3>Harm Assessment</h3><img class="chart-img" src="data:image/png;base64,{chart_harm}" /></div>' if chart_harm else ''}
        </div>'''
        if (chart_activity or chart_daily or chart_harm) else ''
    )

    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <style>
        body {{ font-family: 'Segoe UI', Arial, sans-serif; color: #333; line-height: 1.6; max-width: 800px; margin: auto; }}
        .header {{ text-align: center; border-bottom: 2px solid #1a73e8; padding-bottom: 20px; margin-bottom: 30px; }}
        h1 {{ color: #1a73e8; margin-bottom: 5px; }}
        .metadata {{ color: #666; font-size: 12px; margin-bottom: 20px; }}
        h2 {{ color: #1a73e8; border-left: 5px solid #1a73e8; padding-left: 10px; margin-top: 32px; }}
        .evidence {{ border: 1px solid #eee; padding: 15px; margin: 15px 0; border-radius: 8px; background: #fafafa; page-break-inside: avoid; }}
        .verified {{ color: #10b981; font-weight: bold; }}
        .not-verified {{ color: #ef4444; font-weight: bold; }}
        .skipped {{ color: #94a3b8; }}
        .charts-container {{ display: flex; flex-wrap: wrap; justify-content: space-around; margin-top: 30px; }}
        .chart-box {{ width: 45%; text-align: center; margin-bottom: 20px; page-break-inside: avoid; }}
        .chart-img {{ width: 100%; border: 1px solid #ddd; border-radius: 8px; }}
        .cert-appendix {{ page-break-before: always; }}
        .cert-notice {{ background: #f5f5f5; border-left: 4px solid #1a73e8; padding: 12px 15px; border-radius: 6px; font-size: 12px; color: #444; margin-bottom: 20px; }}
        .cert-table {{ width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px; }}
        .cert-table th, .cert-table td {{ border: 1px solid #ddd; padding: 6px 8px; text-align: left; vertical-align: top; }}
        .cert-table th {{ background: #1a73e8; color: #fff; font-weight: 600; }}
        .cert-list {{ padding-left: 20px; margin: 10px 0; }}
        .cert-list li {{ margin-bottom: 8px; }}
        .sig-grid {{ display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px 24px; margin-top: 10px; }}
        .sig-field {{ page-break-inside: avoid; }}
        .sig-label {{ display: block; font-size: 11px; font-weight: 600; color: #555; margin-bottom: 18px; }}
        .sig-line {{ border-bottom: 1px solid #333; height: 14px; }}
        .footer {{ margin-top: 50px; text-align: center; font-size: 10px; color: #999; border-top: 1px solid #eee; padding-top: 20px; }}
        .stats-grid {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 30px; }}
        .stat-card {{ background: #f5f5f5; border-radius: 8px; padding: 15px; text-align: center; border-left: 3px solid #1a73e8; }}
        .stat-value {{ font-size: 24px; font-weight: 700; color: #1a73e8; }}
        .stat-label {{ font-size: 10px; text-transform: uppercase; color: #666; margin-top: 5px; }}
        .filters {{ background: #f5f5f5; padding: 15px; border-radius: 8px; margin-bottom: 20px; }}
        .filter-tag {{ background: #ddd; padding: 4px 10px; border-radius: 15px; font-size: 11px; margin-right: 8px; display: inline-block; }}
    </style>
</head>
<body>
    <div class="header">
        <h1>Forensic Evidence Report</h1>
        <p>Generated {generated_utc_str}</p>
    </div>
    <p style="color:#666;margin-bottom:20px;">{esc(report_subject)}</p>
    <div class="filters">
        <span class="filter-tag">Category: {esc(category)}</span>
        <span class="filter-tag">Action: {esc(action_type)}</span>
        {f'<span class="filter-tag">From: {esc(start_date)}</span>' if start_date else ''}
        {f'<span class="filter-tag">To: {esc(end_date)}</span>' if end_date else ''}
    </div>
    <div class="stats-grid">
        <div class="stat-card"><div class="stat-value">{len(fetched)}</div><div class="stat-label">Scans</div></div>
        <div class="stat-card"><div class="stat-value">{len(stored)}</div><div class="stat-label">Stored</div></div>
        <div class="stat-card"><div class="stat-value">{defamatory_count + hate_count}</div><div class="stat-label">Flagged</div></div>
        <div class="stat-card"><div class="stat-value">{safe_count}</div><div class="stat-label">Safe</div></div>
    </div>
    {charts_html}
    <h2>Captured Evidence Intelligence ({len(fetched)})</h2>
    {fetched_html}
    <h2>Immutable Blockchain Anchor Log</h2>
    {stored_html}
    {section_106b_html}
    <div class="footer">
        <p>&copy; {now.year} ChainForensix (https://chainforensix.com) - Forensic Evidence Report</p>
    </div>
</body>
</html>"""

    try:
        pdf = generate_pdf(html)
    except Exception as e:
        logger.error(f"Admin PDF generation failed: {e}")
        return jsonify({'error': 'PDF generation failed'}), 500

    pdf_sha256 = hashlib.sha256(pdf).hexdigest()
    log_audit(current_user, "admin_generate_report", f"Target: {target_user_id or 'all'}, SHA256: {pdf_sha256}")

    safe_fname_user = re.sub(r'[^a-zA-Z0-9_-]', '_', str(username))[:40]
    response = make_response(pdf)
    response.headers['Content-Type'] = 'application/pdf'
    response.headers['X-Report-SHA256'] = pdf_sha256
    filename = f"report_{safe_fname_user}_{now.strftime('%Y%m%d')}.pdf"
    response.headers['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response

@app.route('/admin/user/<int:user_id>/approve', methods=['POST', 'PUT'])
@admin_required
def admin_approve_user(current_user, user_id):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('UPDATE users SET account_status = ?, is_active = 1 WHERE id = ?', ('active', user_id))
    conn.commit()
    conn.close()
    log_audit(current_user, "user_approved", f"User ID {user_id} approved")
    return jsonify({'message': 'User approved successfully'})

@app.route('/admin/user/<int:user_id>/suspend', methods=['POST', 'PUT'])
@admin_required
def admin_suspend_user(current_user, user_id):
    if int(user_id) == int(current_user):
        return jsonify({'error': 'Administrators cannot suspend their own account.'}), 400
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('UPDATE users SET account_status = ? WHERE id = ?', ('suspended', user_id))
    conn.commit()
    conn.close()
    log_audit(current_user, "user_suspended", f"User ID {user_id} suspended")
    return jsonify({'message': 'User suspended successfully'})

@app.route('/admin/user/<int:user_id>/activate', methods=['POST', 'PUT'])
@admin_required
def admin_reactivate_user(current_user, user_id):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('UPDATE users SET account_status = ?, is_active = 1 WHERE id = ?', ('active', user_id))
    conn.commit()
    conn.close()
    log_audit(current_user, "user_reactivated", f"User ID {user_id} reactivated")
    return jsonify({'message': 'User reactivated successfully'})

@app.route('/admin/user/<int:user_id>', methods=['DELETE'])
@admin_required
def admin_delete_user(current_user, user_id):
    if int(user_id) == int(current_user):
        return jsonify({'error': 'Administrators cannot delete their own account.'}), 400
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('SELECT is_admin FROM users WHERE id = ?', (user_id,))
    row = c.fetchone()
    if not row:
        conn.close()
        return jsonify({'error': 'User not found'}), 404
    if row[0] == 1:
        conn.close()
        return jsonify({'error': 'Cannot delete an administrator account.'}), 403
    c.execute('DELETE FROM webauthn_credentials WHERE user_id = ?', (user_id,))
    c.execute('DELETE FROM users WHERE id = ?', (user_id,))
    conn.commit()
    conn.close()
    log_audit(current_user, "user_deleted", f"User ID {user_id} deleted")
    return jsonify({'message': 'User deleted successfully'})

@app.route('/admin/toggle-registration', methods=['POST'])
@admin_required
def admin_toggle_reg(current_user):
    log_audit(current_user, "toggle_registration", "Toggled registration setting")
    return jsonify({'message': 'Registration toggled successfully', 'enabled': True})

@app.route('/admin/workload-report', methods=['GET'])
@admin_required
def admin_workload_report(current_user):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('''
        SELECT u.id, u.username, u.email,
               COUNT(f.id) as scan_count,
               SUM(CASE WHEN f.verified = 1 THEN 1 ELSE 0 END) as stored_count,
               SUM(CASE WHEN f.category IN ('Defamatory', 'Hate Speech') THEN 1 ELSE 0 END) as threat_count
        FROM users u
        LEFT JOIN fetched_evidence f ON u.id = f.user_id
        WHERE u.is_admin = 0
        GROUP BY u.id, u.username, u.email
        ORDER BY scan_count DESC
        LIMIT 50
    ''')
    rows = c.fetchall()
    conn.close()
    workload = [
        {'id': r[0], 'username': r[1], 'email': r[2], 'scans': r[3] or 0, 'stored': r[4] or 0, 'threats': r[5] or 0}
        for r in rows
    ]
    return jsonify({'workload': workload})

def normalize_kenyan_phone(raw_phone):
    cleaned = re.sub(r'[\s\-\(\)\+]', '', str(raw_phone or ''))
    if cleaned.startswith('0') and len(cleaned) == 10 and cleaned[1] in ('7', '1'):
        return '254' + cleaned[1:]
    if cleaned.startswith('254') and len(cleaned) == 12 and cleaned[3] in ('7', '1'):
        return cleaned
    if len(cleaned) == 9 and cleaned[0] in ('7', '1'):
        return '254' + cleaned
    return None

def get_mpesa_base_url():
    env = (os.getenv('MPESA_ENV') or 'sandbox').strip().lower()
    return 'https://api.safaricom.co.ke' if env == 'live' else 'https://sandbox.safaricom.co.ke'

def is_mpesa_stk_configured():
    return all([
        os.getenv('MPESA_CONSUMER_KEY'),
        os.getenv('MPESA_CONSUMER_SECRET'),
        os.getenv('MPESA_SHORTCODE'),
        os.getenv('MPESA_PASSKEY'),
    ])

@app.route('/payments/config', methods=['GET'])
def payments_config():
    return jsonify({
        'mpesa_stk_enabled': is_mpesa_stk_configured(),
        'paystack_api_enabled': bool(os.getenv('PAYSTACK_SECRET_KEY')),
        'paystack_payment_url': os.getenv('PAYSTACK_PAYMENT_URL', ''),
        'mchanga_url': os.getenv('MCHANGA_URL', ''),
        'card_donate_url': os.getenv('CARD_DONATE_URL', ''),
        'mpesa_paybill': os.getenv('MPESA_PAYBILL', ''),
        'mpesa_till': os.getenv('MPESA_TILL', ''),
        'mpesa_account_name': os.getenv('MPESA_ACCOUNT_NAME', 'CHAINFORENSIX'),
        'mpesa_pochi_phone': os.getenv('MPESA_POCHI_PHONE', ''),
        'crypto_wallet': os.getenv('CRYPTO_WALLET_ADDRESS', ''),
    }), 200

@app.route('/payments/mpesa/stk-push', methods=['POST'])
@limiter.limit("10 per minute")
def mpesa_stk_push():
    data = request.get_json() or {}
    phone = normalize_kenyan_phone(data.get('phone'))
    purpose = (data.get('purpose') or 'Mainnet Migration Support').strip()[:80]
    donor_name = (data.get('name') or 'Supporter').strip()[:80]
    email = (data.get('email') or '').strip()[:120]

    if not phone:
        return jsonify({'error': 'Enter a valid Kenyan M-Pesa number (e.g., 07XX XXX XXX or 01XX XXX XXX).'}), 400

    try:
        amount = int(round(float(data.get('amount', 0))))
    except (ValueError, TypeError):
        return jsonify({'error': 'Enter a valid KES amount.'}), 400

    if amount < 10 or amount > 150000:
        return jsonify({'error': 'M-Pesa amount must be between KES 10 and KES 150,000.'}), 400

    if not is_mpesa_stk_configured():
        redirect_url = os.getenv('PAYSTACK_PAYMENT_URL') or os.getenv('MCHANGA_URL') or ''
        return jsonify({
            'error': 'Direct M-Pesa STK Push credentials are not yet activated on the server.',
            'fallback_redirect_url': redirect_url,
            'mpesa_till': os.getenv('MPESA_TILL', ''),
            'mpesa_paybill': os.getenv('MPESA_PAYBILL', ''),
            'mpesa_account_name': os.getenv('MPESA_ACCOUNT_NAME', 'CHAINFORENSIX'),
            'mpesa_pochi_phone': os.getenv('MPESA_POCHI_PHONE', '')
        }), 503

    try:
        base_url = get_mpesa_base_url()
        consumer_key = os.getenv('MPESA_CONSUMER_KEY')
        consumer_secret = os.getenv('MPESA_CONSUMER_SECRET')
        shortcode = os.getenv('MPESA_SHORTCODE')
        party_b = os.getenv('MPESA_PARTY_B') or shortcode
        passkey = os.getenv('MPESA_PASSKEY')
        tx_type = os.getenv('MPESA_TRANSACTION_TYPE') or 'CustomerPayBillOnline'
        callback_base = (os.getenv('BACKEND_URL') or 'https://forensictoolproject.onrender.com').rstrip('/')
        callback_secret = os.getenv('MPESA_CALLBACK_SECRET', '')
        default_cb = f"{callback_base}/payments/mpesa/callback" + (f"?token={callback_secret}" if callback_secret else "")
        callback_url = os.getenv('MPESA_CALLBACK_URL') or default_cb

        auth_resp = requests.get(
            f"{base_url}/oauth/v1/generate?grant_type=client_credentials",
            auth=(consumer_key, consumer_secret),
            timeout=15
        )
        if auth_resp.status_code != 200:
            logger.error(f"Daraja OAuth error: {auth_resp.text}")
            return jsonify({'error': 'Could not authenticate with Safaricom M-Pesa. Please try again.'}), 502

        access_token = auth_resp.json().get('access_token')
        timestamp = datetime.now(timezone(timedelta(hours=3))).strftime('%Y%m%d%H%M%S')
        password_raw = f"{shortcode}{passkey}{timestamp}".encode('utf-8')
        password_b64 = base64.b64encode(password_raw).decode('utf-8')
        reference = f"CFX-{uuid.uuid4().hex[:8].upper()}"

        payload = {
            'BusinessShortCode': shortcode,
            'Password': password_b64,
            'Timestamp': timestamp,
            'TransactionType': tx_type,
            'Amount': amount,
            'PartyA': phone,
            'PartyB': party_b,
            'PhoneNumber': phone,
            'CallBackURL': callback_url,
            'AccountReference': os.getenv('MPESA_ACCOUNT_NAME', 'ChainForensix')[:12],
            'TransactionDesc': purpose[:13]
        }

        stk_resp = requests.post(
            f"{base_url}/mpesa/stkpush/v1/processrequest",
            json=payload,
            headers={'Authorization': f"Bearer {access_token}", 'Content-Type': 'application/json'},
            timeout=20
        )
        stk_data = stk_resp.json()

        if stk_resp.status_code != 200 or stk_data.get('ResponseCode') != '0':
            err_msg = stk_data.get('errorMessage') or stk_data.get('ResponseDescription') or 'M-Pesa prompt failed.'
            logger.error(f"Daraja STK error: {stk_resp.text}")
            return jsonify({'error': err_msg}), 400

        checkout_request_id = stk_data.get('CheckoutRequestID', '')
        merchant_request_id = stk_data.get('MerchantRequestID', '')
        now_iso = datetime.now(timezone.utc).isoformat()

        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute(
            'INSERT INTO payment_transactions (reference, checkout_request_id, merchant_request_id, provider, phone, email, donor_name, amount, currency, purpose, status, result_desc, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            (reference, checkout_request_id, merchant_request_id, 'mpesa_stk', phone, email, donor_name, amount, 'KES', purpose, 'pending', 'STK prompt sent to handset', now_iso, now_iso)
        )
        conn.commit()
        conn.close()

        return jsonify({
            'message': 'M-Pesa prompt sent to your phone. Enter your M-Pesa PIN to complete.',
            'checkout_request_id': checkout_request_id,
            'reference': reference,
            'amount': amount
        }), 200
    except Exception as e:
        logger.error(f"M-Pesa STK push exception: {e}")
        return jsonify({'error': 'M-Pesa request timed out or failed. Please try again.'}), 500

@app.route('/payments/mpesa/callback', methods=['POST'])
def mpesa_callback():
    if not is_mpesa_stk_configured():
        return jsonify({'error': 'M-Pesa integration is not enabled'}), 403
    expected_secret = os.getenv('MPESA_CALLBACK_SECRET')
    if expected_secret:
        provided_secret = request.args.get('token') or request.headers.get('X-Callback-Secret') or ''
        if not secrets.compare_digest(str(provided_secret), str(expected_secret)):
            logger.warning("Rejected unauthorized M-Pesa callback attempt")
            return jsonify({'error': 'Unauthorized callback'}), 403

    payload = request.get_json(silent=True) or {}
    stk_callback = payload.get('Body', {}).get('stkCallback', {})
    checkout_request_id = stk_callback.get('CheckoutRequestID')
    result_code = stk_callback.get('ResultCode')
    result_desc = stk_callback.get('ResultDesc', '')

    if not checkout_request_id:
        return jsonify({'ResultCode': 0, 'ResultDesc': 'Accepted'}), 200

    receipt_number = ''
    if result_code == 0:
        items = stk_callback.get('CallbackMetadata', {}).get('Item', [])
        for item in items:
            if item.get('Name') == 'MpesaReceiptNumber':
                receipt_number = str(item.get('Value', ''))

    new_status = 'completed' if result_code == 0 else 'failed'
    now_iso = datetime.now(timezone.utc).isoformat()

    try:
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute(
            'UPDATE payment_transactions SET status = ?, receipt_number = ?, result_desc = ?, updated_at = ? WHERE checkout_request_id = ?',
            (new_status, receipt_number, result_desc, now_iso, checkout_request_id)
        )
        c.execute(
            'SELECT donor_name, email, phone, amount, purpose, reference FROM payment_transactions WHERE checkout_request_id = ?',
            (checkout_request_id,)
        )
        row = c.fetchone()
        conn.commit()
        conn.close()

        if row and new_status == 'completed':
            esc = lambda v: html_lib.escape(str(v or ''), quote=True)
            send_owner_email(
                f"M-Pesa Payment Received: KES {row[3]} ({row[4]})",
                f"<h3>M-Pesa Payment Confirmed</h3><p><strong>Receipt:</strong> {esc(receipt_number)}</p><p><strong>Amount:</strong> KES {esc(row[3])}</p><p><strong>Phone:</strong> {esc(row[2])}</p><p><strong>Name:</strong> {esc(row[0])}</p><p><strong>Email:</strong> {esc(row[1])}</p><p><strong>Purpose:</strong> {esc(row[4])}</p><p><strong>Reference:</strong> {esc(row[5])}</p>"
            )
    except Exception as e:
        logger.error(f"M-Pesa callback processing error: {e}")

    return jsonify({'ResultCode': 0, 'ResultDesc': 'Accepted'}), 200

@app.route('/payments/mpesa/status/<checkout_request_id>', methods=['GET'])
def mpesa_payment_status(checkout_request_id):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute(
        'SELECT status, receipt_number, result_desc, amount, reference FROM payment_transactions WHERE checkout_request_id = ?',
        (checkout_request_id,)
    )
    row = c.fetchone()
    conn.close()
    if not row:
        return jsonify({'error': 'Transaction not found'}), 404
    return jsonify({
        'status': row[0],
        'receipt_number': row[1] or '',
        'result_desc': row[2] or '',
        'amount': row[3],
        'reference': row[4]
    }), 200

@app.route('/payments/paystack/initialize', methods=['POST'])
@limiter.limit("10 per minute")
def paystack_initialize():
    data = request.get_json() or {}
    email = (data.get('email') or '').strip()
    donor_name = (data.get('name') or 'Supporter').strip()[:80]
    purpose = (data.get('purpose') or 'Mainnet Migration Support').strip()[:80]
    currency = (data.get('currency') or 'KES').upper()
    if currency not in ('KES', 'USD'):
        currency = 'KES'

    if not email or not re.match(r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$', email):
        return jsonify({'error': 'Please enter a valid email address for your payment receipt.'}), 400

    try:
        amount = int(round(float(data.get('amount', 0))))
    except (ValueError, TypeError):
        return jsonify({'error': 'Enter a valid amount.'}), 400

    min_amt = 100 if currency == 'KES' else 2
    if amount < min_amt:
        return jsonify({'error': f'Minimum amount is {currency} {min_amt}.'}), 400

    paystack_secret = os.getenv('PAYSTACK_SECRET_KEY')
    if not paystack_secret:
        hosted_url = os.getenv('PAYSTACK_PAYMENT_URL') or os.getenv('CARD_DONATE_URL') or os.getenv('MCHANGA_URL') or ''
        if hosted_url:
            return jsonify({'authorization_url': hosted_url, 'mode': 'hosted_redirect'}), 200
        return jsonify({'error': 'Online card/Paystack checkout is not configured yet on the server.'}), 503

    try:
        reference = f"CFX-PS-{uuid.uuid4().hex[:10].upper()}"
        frontend_url = os.getenv('FRONTEND_URL', 'https://chainforensix.com').rstrip('/')
        resp = requests.post(
            'https://api.paystack.co/transaction/initialize',
            headers={
                'Authorization': f"Bearer {paystack_secret}",
                'Content-Type': 'application/json'
            },
            json={
                'email': email,
                'amount': amount * 100,
                'currency': currency,
                'reference': reference,
                'callback_url': f"{frontend_url}/pricing?payment=success&ref={reference}",
                'channels': ['mobile_money', 'card'],
                'metadata': {
                    'donor_name': donor_name,
                    'purpose': purpose
                }
            },
            timeout=15
        )
        res_data = resp.json()
        if resp.status_code != 200 or not res_data.get('status'):
            return jsonify({'error': res_data.get('message') or 'Failed to initialize payment checkout.'}), 400

        auth_url = res_data['data']['authorization_url']
        now_iso = datetime.now(timezone.utc).isoformat()
        conn = sqlite3.connect('forensic.db')
        c = conn.cursor()
        c.execute(
            'INSERT INTO payment_transactions (reference, provider, email, donor_name, amount, currency, purpose, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            (reference, 'paystack', email, donor_name, amount, currency, purpose, 'pending', now_iso, now_iso)
        )
        conn.commit()
        conn.close()

        return jsonify({'authorization_url': auth_url, 'reference': reference, 'mode': 'paystack_api'}), 200
    except Exception as e:
        logger.error(f"Paystack initialize error: {e}")
        return jsonify({'error': 'Could not connect to payment gateway. Please try again.'}), 500


@app.route('/reviews', methods=['GET'])
def get_public_reviews():
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute(
        'SELECT id, reviewer_name, reviewer_role, rating, comment, is_verified_user, created_at '
        'FROM user_reviews WHERE is_published = 1 ORDER BY id DESC LIMIT 50'
    )
    rows = c.fetchall()
    conn.close()

    reviews = [
        {
            'id': r[0],
            'name': r[1],
            'role': r[2] or '',
            'rating': int(r[3]),
            'comment': r[4],
            'verified_user': bool(r[5]),
            'created_at': r[6]
        }
        for r in rows
    ]

    total_count = len(reviews)
    avg_rating = round(sum(item['rating'] for item in reviews) / total_count, 2) if total_count else 0.0
    breakdown = {str(star): sum(1 for item in reviews if item['rating'] == star) for star in range(5, 0, -1)}

    return jsonify({
        'reviews': reviews,
        'total_count': total_count,
        'average_rating': avg_rating,
        'breakdown': breakdown
    }), 200


@app.route('/reviews', methods=['POST'])
@limiter.limit("5 per hour; 15 per day")
def create_public_review():
    data = request.get_json(silent=True) or {}

    if str(data.get('website') or '').strip():
        return jsonify({'message': 'Review submitted.'}), 201

    name = re.sub(r'[\r\n\t]+', ' ', str(data.get('name') or '')).strip()[:80]
    role = re.sub(r'[\r\n\t]+', ' ', str(data.get('role') or '')).strip()[:80]
    email = str(data.get('email') or '').strip()[:120]
    comment = str(data.get('comment') or '').strip()[:1000]

    try:
        rating = int(data.get('rating'))
    except (TypeError, ValueError):
        return jsonify({'error': 'Please select a star rating between 1 and 5.'}), 400

    if rating < 1 or rating > 5:
        return jsonify({'error': 'Rating must be between 1 and 5 stars.'}), 400
    if len(name) < 2:
        return jsonify({'error': 'Please enter your name (at least 2 characters).'}), 400
    if len(comment) < 10:
        return jsonify({'error': 'Please write a review of at least 10 characters.'}), 400
    if email and not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', email):
        return jsonify({'error': 'Please enter a valid email address or leave it blank.'}), 400

    is_verified_user = 0
    try:
        token = _extract_request_token()
        if token:
            decoded = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            if not _is_token_revoked(decoded.get('jti')):
                is_verified_user = 1
    except Exception:
        is_verified_user = 0

    now_iso = datetime.now(timezone.utc).isoformat()
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute(
        'INSERT INTO user_reviews (reviewer_name, reviewer_role, reviewer_email, rating, comment, is_verified_user, is_published, created_at) '
        'VALUES (?, ?, ?, ?, ?, ?, 1, ?)',
        (name, role, email, rating, comment, is_verified_user, now_iso)
    )
    review_id = c.lastrowid
    conn.commit()
    conn.close()

    esc = lambda v: html_lib.escape(str(v or ''), quote=True)
    verified_label = 'Verified Signed-In User' if is_verified_user else 'Public Visitor'
    email_html = f"""
    <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 600px; line-height: 1.6;">
        <h2 style="color: #0A192F; border-bottom: 2px solid #2563eb; padding-bottom: 8px;">New ChainForensix Review Published ({rating}/5)</h2>
        <p><strong>Review ID:</strong> #{esc(review_id)}</p>
        <p><strong>Name:</strong> {esc(name)}</p>
        <p><strong>Role / Organization:</strong> {esc(role or 'Not specified')}</p>
        <p><strong>Private Email:</strong> {esc(email or 'Not provided')}</p>
        <p><strong>Status:</strong> {verified_label}</p>
        <p><strong>Rating:</strong> {rating} out of 5</p>
        <p><strong>Submitted (UTC):</strong> {esc(now_iso)}</p>
        <div style="background: #f8fafc; border-left: 4px solid #2563eb; padding: 12px 16px; margin: 16px 0;">
            {esc(comment)}
        </div>
        <p style="font-size: 12px; color: #64748b;">This review is now live on https://chainforensix.com/reviews. To remove spam, call DELETE /admin/reviews/{esc(review_id)} with an admin token.</p>
    </div>
    """
    email_sent = send_owner_email(f"[ChainForensix Review] {rating}/5 from {name}", email_html)

    return jsonify({
        'message': 'Thank you. Your review has been published and sent to the ChainForensix team.',
        'email_notified': bool(email_sent),
        'review': {
            'id': review_id,
            'name': name,
            'role': role,
            'rating': rating,
            'comment': comment,
            'verified_user': bool(is_verified_user),
            'created_at': now_iso
        }
    }), 201


@app.route('/admin/reviews/<int:review_id>', methods=['DELETE'])
@admin_required
def admin_delete_review(current_user, review_id):
    conn = sqlite3.connect('forensic.db')
    c = conn.cursor()
    c.execute('DELETE FROM user_reviews WHERE id = ?', (review_id,))
    deleted = c.rowcount
    conn.commit()
    conn.close()
    if not deleted:
        return jsonify({'error': 'Review not found'}), 404
    log_audit(current_user, 'admin_delete_review', f'Deleted review_id={review_id}')
    return jsonify({'message': 'Review deleted', 'id': review_id}), 200

# Initialize database and default admin user on startup (runs in production via gunicorn too)
try:
    init_db()
    create_admin_user()
except Exception as e:
    logger.error(f"Startup initialization failed: {e}")

if __name__ == '__main__':
    port = int(os.environ.get("PORT", 5000))
    app.run(host='0.0.0.0', port=port, debug=os.getenv('FLASK_ENV') == 'development')
