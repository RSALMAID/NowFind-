"""Valida uma exportação SQL do NowFind em SQLite em memória, sem acesso à rede."""
import hashlib
import sqlite3
import sys
from pathlib import Path

REQUIRED = ("usuarios", "assinaturas", "pagamentos_asaas")


def authorize(action, arg1, arg2, database, source):
    if action in (sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH,
                  sqlite3.SQLITE_CREATE_VTABLE, sqlite3.SQLITE_DROP_VTABLE):
        return sqlite3.SQLITE_DENY
    if action == sqlite3.SQLITE_PRAGMA and arg1.lower() not in (
            "foreign_keys", "defer_foreign_keys", "integrity_check", "foreign_key_check"):
        return sqlite3.SQLITE_DENY
    return sqlite3.SQLITE_OK


def verify(data):
    db = sqlite3.connect(":memory:")
    try:
        db.execute("PRAGMA temp_store=MEMORY")
        db.execute("PRAGMA trusted_schema=OFF")
        db.set_authorizer(authorize)
        db.executescript(data.decode("utf-8-sig"))
        if db.in_transaction:
            raise ValueError("Transação incompleta.")
        if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise ValueError("Falha de integridade.")
        if db.execute("PRAGMA foreign_key_check").fetchone():
            raise ValueError("Há referências quebradas.")
        tables = {r[0] for r in db.execute("SELECT name FROM sqlite_schema WHERE type='table'")}
        if not set(REQUIRED).issubset(tables):
            raise ValueError("Faltam tabelas essenciais.")
        counts = {}
        for name in sorted(tables):
            quoted = name.replace('"', '""')
            counts[name] = db.execute(f'SELECT count(*) FROM "{quoted}"').fetchone()[0]
        if not counts["usuarios"]:
            raise ValueError("Sem usuários. Confira se a exportação inclui os dados.")
        return counts
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Uso: python3 verificar-backup.py caminho-do-backup.sql")
    try:
        data = Path(sys.argv[1]).read_bytes()
        counts = verify(data)
    except (sqlite3.Error, OSError, UnicodeError, MemoryError):
        sys.exit("Falha na leitura ou restauração. Confira o arquivo SQL e a memória disponível.")
    except ValueError as error:
        sys.exit(str(error))
    print("Restauração local e integridade OK. Compare as contagens com a origem.")
    print("SHA-256", hashlib.sha256(data).hexdigest())
    for name, count in counts.items():
        print(ascii(name), count)
