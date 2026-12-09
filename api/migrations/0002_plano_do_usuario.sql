-- Plano de cada conta: gratis, equipe ou pro.
-- Contas que já existem (testadores) ficam no Pro; contas novas começam no Grátis.
ALTER TABLE usuarios ADD COLUMN plano TEXT NOT NULL DEFAULT 'gratis';
UPDATE usuarios SET plano = 'pro';
