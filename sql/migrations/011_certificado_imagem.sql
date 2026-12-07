-- Imagem (foto ou digitalização) do certificado, enviada pelo próprio candidato.
-- Alteração aditiva: nenhum certificado existente é alterado.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='Formacoes' AND COLUMN_NAME='CertificadoUrl')=0,
 'ALTER TABLE Formacoes ADD CertificadoUrl VARCHAR(300) NULL', 'SELECT 1');
PREPARE migration_stmt FROM @sql; EXECUTE migration_stmt; DEALLOCATE PREPARE migration_stmt;
