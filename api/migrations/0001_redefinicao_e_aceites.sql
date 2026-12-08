-- Rode uma vez: npx wrangler d1 execute NOME_DO_BANCO --remote --file=migrations/0001_redefinicao_e_aceites.sql
CREATE TABLE IF NOT EXISTS redefinicoes_senha (
  token_hash TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  expira_em  TEXT NOT NULL,
  criado_em  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_redef_usuario ON redefinicoes_senha(usuario_id);

CREATE TABLE IF NOT EXISTS aceites (
  usuario_id TEXT NOT NULL,
  versao     TEXT NOT NULL,
  aceito_em  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_aceites_usuario ON aceites(usuario_id);
