import sqlite3
import os
import sys


def reset_database():
    if os.getenv('FLASK_ENV') == 'production' or os.getenv('RENDER'):
        print("ABORTED: Refusing to reset database in production environment.")
        sys.exit(1)

    db_path = os.getenv('SQLITE_DB_PATH', 'forensic.db')
    if os.path.exists(db_path):
        print(f"Connecting to {db_path}...")
        conn = sqlite3.connect(db_path)
        c = conn.cursor()

        # Clear ALL tables including WebAuthn credentials/challenges to prevent orphaned passkey takeover
        tables = [
            'webauthn_credentials',
            'webauthn_challenges',
            'revoked_tokens',
            'fetched_evidence',
            'stored_evidence',
            'audit_logs',
            'requests_log',
            'chatbot_conversations',
            'expert_appointments',
            'payment_transactions',
            'users'
        ]

        for table in tables:
            try:
                print(f"Clearing table: {table}")
                c.execute(f"DELETE FROM {table}")
                c.execute("DELETE FROM sqlite_sequence WHERE name = ?", (table,))
            except Exception as e:
                print(f"Skipping table {table}: {e}")

        conn.commit()
        try:
            c.execute("VACUUM")
        except Exception as e:
            print(f"VACUUM warning: {e}")
        conn.close()
        print("Database reset and vacuumed successfully.")
    else:
        print(f"Database {db_path} not found.")


if __name__ == "__main__":
    confirm = input("Are you sure you want to delete EVERYTHING in the local SQLite database? (type RESET): ")
    if confirm.strip() == 'RESET':
        reset_database()
    else:
        print("Reset cancelled.")
