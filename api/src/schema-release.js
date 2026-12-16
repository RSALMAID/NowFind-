// Gerado por scripts/schema-release.mjs
export default [
  "ALTER TABLE pagamentos_asaas ADD COLUMN assinatura_asaas TEXT",
  "ALTER TABLE pagamentos_asaas ADD COLUMN vencimento TEXT",
  "CREATE INDEX IF NOT EXISTS idx_pagamentos_periodo ON pagamentos_asaas(usuario_id, assinatura_asaas, vencimento)",
  "CREATE TABLE IF NOT EXISTS operacoes_financeiras (\n  usuario_id TEXT PRIMARY KEY,\n  iniciado_em TEXT NOT NULL\n)",
  "CREATE TABLE IF NOT EXISTS consumo_ia (\n  usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,\n  mes TEXT NOT NULL,\n  modelo TEXT NOT NULL,\n  chamadas INTEGER NOT NULL,\n  falhas INTEGER NOT NULL,\n  sem_medicao INTEGER NOT NULL,\n  entrada INTEGER NOT NULL,\n  saida INTEGER NOT NULL,\n  nanos_usd INTEGER NOT NULL,\n  PRIMARY KEY(usuario_id, mes, modelo)\n)",
  "CREATE INDEX IF NOT EXISTS consumo_ia_mes ON consumo_ia(mes)",
  "CREATE TABLE IF NOT EXISTS library_pedidos (\n id TEXT PRIMARY KEY,\n usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,\n pacote TEXT NOT NULL, valor INTEGER NOT NULL, vagas INTEGER NOT NULL,\n estado TEXT NOT NULL, cliente TEXT, pagamento TEXT UNIQUE, link TEXT,\n criado_em TEXT NOT NULL\n)",
  "CREATE UNIQUE INDEX IF NOT EXISTS library_pendente ON library_pedidos(usuario_id)\n WHERE estado IN ('criando','pendente')",
  "CREATE INDEX IF NOT EXISTS library_conta ON library_pedidos(usuario_id,estado)",
  "CREATE TABLE IF NOT EXISTS library_acervos (\n usuario_id TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,\n versao TEXT NOT NULL,\n partes INTEGER NOT NULL,\n quantidade INTEGER NOT NULL\n)",
  "CREATE TABLE IF NOT EXISTS library_blocos (\n usuario_id TEXT NOT NULL REFERENCES library_acervos(usuario_id) ON DELETE CASCADE,\n versao TEXT NOT NULL,\n numero INTEGER NOT NULL,\n texto TEXT NOT NULL,\n PRIMARY KEY(usuario_id, versao, numero)\n)"
];
