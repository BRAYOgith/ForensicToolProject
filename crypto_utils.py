import os
import base64
import logging
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)


def _get_key():
    raw_key = os.getenv("ENCRYPTION_KEY")
    if not raw_key:
        logger.error("ENCRYPTION_KEY is not configured in environment variables")
        return None
    try:
        key = bytes.fromhex(raw_key.strip())
        if len(key) != 32:
            raise ValueError(f"Key length invalid: expected 32 bytes, got {len(key)}")
        return key
    except Exception as e:
        logger.error(f"Failed to parse ENCRYPTION_KEY: {e}")
        return None


def encrypt_field(plaintext):
    if plaintext is None:
        return None
    key = _get_key()
    if not key:
        raise RuntimeError("Encryption key unavailable. Aborting write to prevent data exposure.")
    try:
        aesgcm = AESGCM(key)
        nonce = os.urandom(12)
        ciphertext = aesgcm.encrypt(nonce, str(plaintext).encode('utf-8'), None)
        return base64.b64encode(nonce + ciphertext).decode('utf-8')
    except Exception as e:
        logger.error(f"Encryption operation failed: {e}")
        raise RuntimeError(f"Cryptographic failure: {e}")


def decrypt_field(stored_value):
    if stored_value is None:
        return None
    key = _get_key()
    if not key:
        logger.error("ENCRYPTION_KEY unavailable during decrypt_field — returning raw stored value.")
        return stored_value
    try:
        raw = base64.b64decode(stored_value, validate=True)
        # AES-GCM requires 12-byte nonce + at least 16-byte authentication tag
        if len(raw) < 28:
            return stored_value
        nonce = raw[:12]
        ciphertext = raw[12:]
        aesgcm = AESGCM(key)
        plaintext = aesgcm.decrypt(nonce, ciphertext, None)
        return plaintext.decode('utf-8')
    except InvalidTag:
        logger.warning("AES-GCM authentication tag mismatch during decrypt_field (wrong ENCRYPTION_KEY, corrupted data, or legacy plaintext).")
        return stored_value
    except Exception:
        # Legacy plaintext field (not valid base64 ciphertext)
        return stored_value


def generate_key():
    return os.urandom(32).hex()
