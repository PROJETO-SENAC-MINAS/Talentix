-- Histórico de status da candidatura: guarda quando cada etapa aconteceu,
-- para a linha do tempo do candidato mostrar a data de cada passo.
CREATE TABLE IF NOT EXISTS Candidatura_Status_Historico (
    ID_Historico          CHAR(36) NOT NULL,
    ID_Candidaturas       CHAR(36) NOT NULL,
    ID_Status_Candidatura TINYINT UNSIGNED NOT NULL,
    Sequencia             SMALLINT UNSIGNED NOT NULL,
    CriadoEm              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Historico),
    UNIQUE KEY UQ_Status_Historico_Sequencia (ID_Candidaturas, Sequencia),
    CONSTRAINT FK_Status_Historico_Candidatura FOREIGN KEY (ID_Candidaturas)
        REFERENCES Candidaturas (ID_Candidaturas) ON DELETE CASCADE,
    CONSTRAINT FK_Status_Historico_Status FOREIGN KEY (ID_Status_Candidatura)
        REFERENCES Status_Candidatura (ID_Status_Candidatura)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Candidaturas antigas: só a data de envio é conhecida com certeza.
INSERT INTO Candidatura_Status_Historico (ID_Historico, ID_Candidaturas, ID_Status_Candidatura, Sequencia, CriadoEm)
SELECT UUID(), c.ID_Candidaturas, 1, 1, c.CriadaEm
FROM Candidaturas c
WHERE NOT EXISTS (SELECT 1 FROM Candidatura_Status_Historico h WHERE h.ID_Candidaturas = c.ID_Candidaturas);
