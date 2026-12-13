CREATE TABLE IF NOT EXISTS library_acervos (
 usuario_id TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
 versao TEXT NOT NULL,
 partes INTEGER NOT NULL,
 quantidade INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS library_blocos (
 usuario_id TEXT NOT NULL REFERENCES library_acervos(usuario_id) ON DELETE CASCADE,
 versao TEXT NOT NULL,
 numero INTEGER NOT NULL,
 texto TEXT NOT NULL,
 PRIMARY KEY(usuario_id, versao, numero)
);
