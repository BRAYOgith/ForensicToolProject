"""
Database Backup Script for Forensic Tool
Creates a transactionally consistent online backup of SQLite (using SQLite's
native .backup() API, safe with WAL mode and concurrent writers) and verifies
it with PRAGMA integrity_check. Retains the last 30 backups.

Usage:
    python backup_db.py
"""
import os
import sys
import sqlite3
import logging
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

DB_PATH = os.getenv('SQLITE_DB_PATH', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'forensic.db'))
BACKUP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'backups')
MAX_BACKUPS = 30


def backup():
    """Create a verified, transactionally consistent backup of the SQLite database."""
    if os.getenv('DATABASE_URL'):
        logger.warning("DATABASE_URL is configured (PostgreSQL). Use pg_dump or your managed DB snapshots alongside local SQLite backups.")

    if not os.path.exists(DB_PATH):
        logger.error(f"Database not found: {DB_PATH}")
        return False

    os.makedirs(BACKUP_DIR, exist_ok=True)

    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    backup_filename = f"forensic_backup_{timestamp}.db"
    backup_path = os.path.join(BACKUP_DIR, backup_filename)

    src_conn = None
    dst_conn = None
    try:
        src_conn = sqlite3.connect(DB_PATH, timeout=30.0)
        dst_conn = sqlite3.connect(backup_path)
        src_conn.backup(dst_conn)
        dst_conn.commit()

        # Verify SQLite integrity of the backup file
        check_res = dst_conn.execute('PRAGMA integrity_check').fetchone()
        dst_conn.close()
        dst_conn = None
        src_conn.close()
        src_conn = None

        if not check_res or check_res[0] != 'ok':
            logger.error(f"Backup failed PRAGMA integrity_check: {check_res}")
            if os.path.exists(backup_path):
                os.remove(backup_path)
            return False

        backup_size = os.path.getsize(backup_path)
        logger.info(f"Verified online backup created: {backup_filename} ({backup_size} bytes)")
        cleanup_old_backups()
        return True

    except Exception as e:
        logger.error(f"Backup failed: {e}")
        if dst_conn is not None:
            dst_conn.close()
        if src_conn is not None:
            src_conn.close()
        if os.path.exists(backup_path):
            try:
                os.remove(backup_path)
            except Exception:
                pass
        return False


def cleanup_old_backups():
    """Remove oldest backups when count exceeds MAX_BACKUPS."""
    try:
        backups = sorted([
            f for f in os.listdir(BACKUP_DIR)
            if f.startswith('forensic_backup_') and f.endswith('.db')
        ])

        while len(backups) > MAX_BACKUPS:
            oldest = backups.pop(0)
            os.remove(os.path.join(BACKUP_DIR, oldest))
            logger.info(f"Cleaned up old backup: {oldest}")

    except Exception as e:
        logger.error(f"Cleanup failed: {e}")


if __name__ == '__main__':
    success = backup()
    if success:
        print("Backup completed and verified successfully.")
        sys.exit(0)
    else:
        print("Backup failed. Check logs for details.")
        sys.exit(1)
