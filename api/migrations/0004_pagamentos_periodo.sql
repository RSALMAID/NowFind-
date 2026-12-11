-- Schema-only; legacy rows remain NULL and are not silently assigned dates.
ALTER TABLE pagamentos_asaas ADD COLUMN assinatura_asaas TEXT;
ALTER TABLE pagamentos_asaas ADD COLUMN vencimento TEXT;
CREATE INDEX idx_pagamentos_periodo ON pagamentos_asaas(usuario_id, assinatura_asaas, vencimento);
