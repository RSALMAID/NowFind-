CREATE TABLE IF NOT EXISTS library_pedidos (
 id TEXT PRIMARY KEY,
 usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 pacote TEXT NOT NULL, valor INTEGER NOT NULL, vagas INTEGER NOT NULL,
 estado TEXT NOT NULL, cliente TEXT, pagamento TEXT UNIQUE, link TEXT,
 criado_em TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS library_pendente ON library_pedidos(usuario_id)
 WHERE estado IN ('criando','pendente');
CREATE INDEX IF NOT EXISTS library_conta ON library_pedidos(usuario_id,estado);
