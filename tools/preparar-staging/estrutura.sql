CREATE TABLE IF NOT EXISTS consumo_ia (
  usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  mes TEXT NOT NULL,
  modelo TEXT NOT NULL,
  chamadas INTEGER NOT NULL,
  falhas INTEGER NOT NULL,
  sem_medicao INTEGER NOT NULL,
  entrada INTEGER NOT NULL,
  saida INTEGER NOT NULL,
  nanos_usd INTEGER NOT NULL,
  PRIMARY KEY(usuario_id, mes, modelo)
);
CREATE INDEX IF NOT EXISTS consumo_ia_mes ON consumo_ia(mes);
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
