CREATE TABLE documentos_equipe (
  id TEXT PRIMARY KEY,
  espaco_id TEXT NOT NULL,
  autor_id TEXT,
  nome TEXT,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL CHECK (bytes BETWEEN 1 AND 5242880),
  criado_em TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('reservado', 'pronto', 'excluir'))
);

CREATE INDEX documentos_equipe_espaco ON documentos_equipe (espaco_id, criado_em DESC, id DESC);
CREATE INDEX documentos_equipe_limpeza ON documentos_equipe (estado, id);
CREATE INDEX documentos_equipe_autor ON documentos_equipe (autor_id);

CREATE TABLE documentos_orcamento (
  tipo TEXT PRIMARY KEY CHECK (tipo IN ('acesso', 'envio', 'download')),
  dia TEXT NOT NULL,
  usos INTEGER NOT NULL
);

-- A reserva e a verificação de capacidade ocorrem na mesma transação do D1.
CREATE TRIGGER documentos_equipe_capacidade BEFORE INSERT ON documentos_equipe
BEGIN
  SELECT CASE WHEN
    (SELECT COUNT(*) FROM documentos_equipe) >= 2000
    OR (SELECT COALESCE(SUM(bytes), 0) FROM documentos_equipe) + NEW.bytes > 536870912
    OR (SELECT COUNT(*) FROM documentos_equipe WHERE espaco_id = NEW.espaco_id) >= 50
    OR (SELECT COALESCE(SUM(bytes), 0) FROM documentos_equipe WHERE espaco_id = NEW.espaco_id) + NEW.bytes > 52428800
    THEN RAISE(ABORT, 'DOCUMENTOS_CAPACIDADE') END;
END;

-- O espaço pode sumir enquanto um R2.put está em andamento. Só reservamos
-- espaço novamente após confirmar a exclusão do objeto no R2.
CREATE TRIGGER documentos_equipe_excluir_espaco AFTER DELETE ON espacos
BEGIN
  UPDATE documentos_equipe
  SET nome = NULL, autor_id = NULL,
      estado = CASE WHEN estado = 'pronto' THEN 'excluir' ELSE estado END
  WHERE espaco_id = OLD.id;
END;

CREATE TRIGGER documentos_equipe_anonimizar_autor AFTER DELETE ON usuarios
BEGIN
  UPDATE documentos_equipe SET autor_id = NULL WHERE autor_id = OLD.id;
END;
