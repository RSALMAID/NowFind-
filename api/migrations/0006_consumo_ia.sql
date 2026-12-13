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
