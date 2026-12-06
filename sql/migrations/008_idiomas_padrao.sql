-- Catálogo inicial de idiomas: sem ele o candidato não consegue cadastrar idiomas no perfil.
-- INSERT IGNORE + chave única UQ_Idiomas_Nome tornam a carga idempotente.
INSERT IGNORE INTO Idiomas (ID_Idiomas, Nome) VALUES
 (UUID(), 'Português'), (UUID(), 'Inglês'), (UUID(), 'Espanhol'), (UUID(), 'Francês'),
 (UUID(), 'Alemão'), (UUID(), 'Italiano'), (UUID(), 'Mandarim'), (UUID(), 'Japonês'),
 (UUID(), 'Coreano'), (UUID(), 'Libras');
