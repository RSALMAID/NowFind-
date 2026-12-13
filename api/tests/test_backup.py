import runpy
import sqlite3
import unittest
from pathlib import Path

api = Path(__file__).resolve().parents[1]
verify = runpy.run_path(str(api / "scripts/verificar-backup.py"))["verify"]


class Restore(unittest.TestCase):
    def test_roundtrip(self):
        db = sqlite3.connect(":memory:")
        try:
            db.execute("CREATE TABLE usuarios(id TEXT PRIMARY KEY)")
            for migration in sorted((api / "migrations").glob("*.sql")):
                db.executescript(migration.read_text())
            db.execute("INSERT INTO usuarios(id) VALUES ('synthetic')")
            db.commit()
            data = "\n".join(db.iterdump()).encode()
            self.assertEqual(verify(data)["usuarios"], 1)
            with self.assertRaises(ValueError):
                verify(data.removesuffix(b"COMMIT;"))
            with self.assertRaises(ValueError):
                verify(data + b"DELETE FROM usuarios;")
            with self.assertRaises(ValueError):
                verify(data + b"INSERT INTO library_acervos VALUES ('missing','1',1,1);")
        finally:
            db.close()

    def test_invalid(self):
        with self.assertRaises(ValueError):
            verify(b"SELECT 1;")
        for sql in (b"ATTACH ':memory:' AS other;", b"PRAGMA writable_schema=ON;", b"INSERT INTO"):
            with self.assertRaises(sqlite3.Error):
                verify(sql)


if __name__ == "__main__":
    unittest.main()
