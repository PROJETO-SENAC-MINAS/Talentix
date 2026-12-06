-- Perguntas de triagem por vaga (até 5) e as respostas dadas na candidatura.
-- Ex.: "Tem disponibilidade para trabalho presencial?" (sim/não) ou resposta curta.
CREATE TABLE IF NOT EXISTS Vaga_Perguntas (
    ID_Pergunta      CHAR(36) NOT NULL,
    ID_Vagas         CHAR(36) NOT NULL,
    Pergunta         VARCHAR(300) NOT NULL,
    Tipo             ENUM('sim_nao','texto') NOT NULL DEFAULT 'sim_nao',
    Obrigatoria      BOOLEAN NOT NULL DEFAULT TRUE,
    Ordem            TINYINT UNSIGNED NOT NULL,
    CriadoEm         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Pergunta),
    UNIQUE KEY UQ_Vaga_Perguntas_Ordem (ID_Vagas, Ordem),
    CONSTRAINT FK_Vaga_Perguntas_ID_Vagas FOREIGN KEY (ID_Vagas)
        REFERENCES Vagas (ID_Vagas) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS Candidatura_Respostas (
    ID_Resposta      CHAR(36) NOT NULL,
    ID_Candidaturas  CHAR(36) NOT NULL,
    ID_Pergunta      CHAR(36) NOT NULL,
    Resposta         VARCHAR(1000) NOT NULL,
    CriadoEm         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Resposta),
    UNIQUE KEY UQ_Candidatura_Respostas_Par (ID_Candidaturas, ID_Pergunta),
    KEY IX_Candidatura_Respostas_ID_Pergunta (ID_Pergunta),
    CONSTRAINT FK_Candidatura_Respostas_ID_Candidaturas FOREIGN KEY (ID_Candidaturas)
        REFERENCES Candidaturas (ID_Candidaturas) ON DELETE CASCADE,
    CONSTRAINT FK_Candidatura_Respostas_ID_Pergunta FOREIGN KEY (ID_Pergunta)
        REFERENCES Vaga_Perguntas (ID_Pergunta) ON DELETE RESTRICT
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
