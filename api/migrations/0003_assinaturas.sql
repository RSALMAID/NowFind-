-- Pagamento por assinatura (Asaas). O plano vale até plano_ate; sem data = sem vencimento (contas de teste).
ALTER TABLE usuarios ADD COLUMN plano_ate TEXT;
CREATE TABLE IF NOT EXISTS assinaturas (
  usuario_id TEXT PRIMARY KEY,
  cliente_asaas TEXT,
  assinatura_asaas TEXT,
  plano TEXT,
  ciclo TEXT,
  status TEXT,
  atualizado_em TEXT
);
CREATE INDEX IF NOT EXISTS idx_assinaturas_asaas ON assinaturas (assinatura_asaas);
CREATE TABLE IF NOT EXISTS pagamentos_asaas (
  id TEXT PRIMARY KEY,
  usuario_id TEXT,
  evento TEXT,
  recebido_em TEXT
);
