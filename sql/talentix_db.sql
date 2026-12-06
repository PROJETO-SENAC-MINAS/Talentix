-- ============================================================================
-- TALENTIX — SCRIPT DE CRIAÇÃO DO BANCO DE DADOS (MySQL 8)
-- Padrões adotados:
--   - Herança: tabelas separadas com FK 1:1 (Class Table Inheritance)
--   - Status/Enums: tabelas de domínio separadas
--   - Exclusão: soft delete (ativo + deletado_em)
--   - Arquivos: URL + metadados (tamanho, tipo MIME, hash)
--   - IA/Recomendações: campos de controle para processamento assíncrono
--   - Charset: utf8mb4 / utf8mb4_unicode_ci
--   - Nomenclatura de PK/FK: ID_<NomeDaTabela>
-- ============================================================================

CREATE DATABASE IF NOT EXISTS talentix
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE talentix;

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================================
-- 1. TABELAS DE DOMÍNIO (STATUS / ENUMS)
-- ============================================================================

CREATE TABLE Status_Vaga (
    ID_Status_Vaga     TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    Codigo             VARCHAR(30) NOT NULL,
    Descricao          VARCHAR(100) NOT NULL,
    PRIMARY KEY (ID_Status_Vaga),
    UNIQUE KEY UQ_Status_Vaga_Codigo (Codigo)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO Status_Vaga (Codigo, Descricao) VALUES
 ('RASCUNHO','Rascunho'), ('PUBLICADA','Publicada'),
 ('PAUSADA','Pausada'), ('ENCERRADA','Encerrada');

CREATE TABLE Status_Candidatura (
    ID_Status_Candidatura TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    Codigo                 VARCHAR(30) NOT NULL,
    Descricao              VARCHAR(100) NOT NULL,
    PRIMARY KEY (ID_Status_Candidatura),
    UNIQUE KEY UQ_Status_Candidatura_Codigo (Codigo)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO Status_Candidatura (Codigo, Descricao) VALUES
 ('ENVIADA','Enviada'), ('EM_ANALISE','Em análise'), ('TRIAGEM','Triagem'),
 ('ENTREVISTA','Entrevista'), ('APROVADA','Aprovada'),
 ('RECUSADA','Recusada'), ('CANCELADA','Cancelada');

CREATE TABLE Status_Etapa (
    ID_Status_Etapa    TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    Codigo             VARCHAR(30) NOT NULL,
    Descricao          VARCHAR(100) NOT NULL,
    PRIMARY KEY (ID_Status_Etapa),
    UNIQUE KEY UQ_Status_Etapa_Codigo (Codigo)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO Status_Etapa (Codigo, Descricao) VALUES
 ('PENDENTE','Pendente'), ('EM_ANDAMENTO','Em andamento'),
 ('CONCLUIDA','Concluída'), ('CANCELADA','Cancelada');

CREATE TABLE Status_Entrevista (
    ID_Status_Entrevista TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    Codigo                VARCHAR(30) NOT NULL,
    Descricao             VARCHAR(100) NOT NULL,
    PRIMARY KEY (ID_Status_Entrevista),
    UNIQUE KEY UQ_Status_Entrevista_Codigo (Codigo)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO Status_Entrevista (Codigo, Descricao) VALUES
 ('AGENDADA','Agendada'), ('REALIZADA','Realizada'),
 ('REAGENDADA','Reagendada'), ('CANCELADA','Cancelada');

CREATE TABLE Status_Denuncia (
    ID_Status_Denuncia TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    Codigo              VARCHAR(30) NOT NULL,
    Descricao           VARCHAR(100) NOT NULL,
    PRIMARY KEY (ID_Status_Denuncia),
    UNIQUE KEY UQ_Status_Denuncia_Codigo (Codigo)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO Status_Denuncia (Codigo, Descricao) VALUES
 ('ABERTA','Aberta'), ('EM_ANALISE','Em análise'),
 ('RESOLVIDA','Resolvida'), ('REJEITADA','Rejeitada');

CREATE TABLE Status_Assinatura (
    ID_Status_Assinatura TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    Codigo                 VARCHAR(30) NOT NULL,
    Descricao              VARCHAR(100) NOT NULL,
    PRIMARY KEY (ID_Status_Assinatura),
    UNIQUE KEY UQ_Status_Assinatura_Codigo (Codigo)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO Status_Assinatura (Codigo, Descricao) VALUES
 ('ATIVA','Ativa'), ('INADIMPLENTE','Inadimplente'),
 ('CANCELADA','Cancelada'), ('EXPIRADA','Expirada');

CREATE TABLE Status_Pagamento (
    ID_Status_Pagamento TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    Codigo                VARCHAR(30) NOT NULL,
    Descricao             VARCHAR(100) NOT NULL,
    PRIMARY KEY (ID_Status_Pagamento),
    UNIQUE KEY UQ_Status_Pagamento_Codigo (Codigo)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO Status_Pagamento (Codigo, Descricao) VALUES
 ('PENDENTE','Pendente'), ('APROVADO','Aprovado'),
 ('RECUSADO','Recusado'), ('ESTORNADO','Estornado');

-- Domínio de status de processamento assíncrono (IA)
CREATE TABLE Status_Processamento_IA (
    ID_Status_Processamento_IA TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    Codigo                       VARCHAR(30) NOT NULL,
    Descricao                    VARCHAR(100) NOT NULL,
    PRIMARY KEY (ID_Status_Processamento_IA),
    UNIQUE KEY UQ_Status_Processamento_IA_Codigo (Codigo)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO Status_Processamento_IA (Codigo, Descricao) VALUES
 ('NA_FILA','Na fila'), ('PROCESSANDO','Processando'),
 ('CONCLUIDO','Concluído'), ('FALHOU','Falhou');

-- ============================================================================
-- 2. USUÁRIO (BASE) E ESPECIALIZAÇÕES (FK 1:1)
-- ============================================================================

CREATE TABLE Usuarios (
    ID_Usuarios      CHAR(36) NOT NULL,
    Nome             VARCHAR(150) NOT NULL,
    Email            VARCHAR(150) NOT NULL,
    EmailConfirmadoEm DATETIME NULL,
    SenhaHash        VARCHAR(255) NOT NULL,
    TentativasLogin  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    BloqueadoAte     DATETIME NULL,
    UltimoLoginEm    DATETIME NULL,
    TwoFactorAtivo   BOOLEAN NOT NULL DEFAULT FALSE,
    TwoFactorSecretEnc TEXT NULL,
    Telefone         VARCHAR(20) NULL,
    FotoUrl          VARCHAR(500) NULL,
    FotoTamanhoBytes BIGINT UNSIGNED NULL,
    FotoTipoMime     VARCHAR(100) NULL,
    FotoHash         VARCHAR(128) NULL,
    Ativo            BOOLEAN NOT NULL DEFAULT TRUE,
    CriadoEm         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    DeletadoEm       DATETIME NULL,
    PRIMARY KEY (ID_Usuarios),
    UNIQUE KEY UQ_Usuarios_Email (Email)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Candidatos (
    ID_Candidatos        CHAR(36) NOT NULL,
    ID_Usuarios          CHAR(36) NOT NULL,
    TituloProfissional   VARCHAR(150) NULL,
    Resumo               TEXT NULL,
    Cidade               VARCHAR(100) NULL,
    Estado               VARCHAR(2) NULL,
    LinkedinUrl          VARCHAR(300) NULL,
    GithubUrl            VARCHAR(300) NULL,
    PortfolioUrl         VARCHAR(300) NULL,
    ExperienciaAnos      SMALLINT UNSIGNED NULL,
    PretensaoSalarial    DECIMAL(10,2) NULL,
    Disponivel           BOOLEAN NOT NULL DEFAULT TRUE,
    Ativo                BOOLEAN NOT NULL DEFAULT TRUE,
    CriadoEm             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    DeletadoEm           DATETIME NULL,
    PRIMARY KEY (ID_Candidatos),
    UNIQUE KEY UQ_Candidatos_ID_Usuarios (ID_Usuarios),
    CONSTRAINT FK_Candidatos_ID_Usuarios FOREIGN KEY (ID_Usuarios)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Empresas (
    ID_Empresas          CHAR(36) NOT NULL,
    ID_Usuarios          CHAR(36) NOT NULL,
    RazaoSocial          VARCHAR(200) NOT NULL,
    NomeFantasia         VARCHAR(200) NULL,
    Cnpj                 VARCHAR(18) NOT NULL,
    Descricao            TEXT NULL,
    Setor                VARCHAR(100) NULL,
    Porte                VARCHAR(50) NULL,
    LogoUrl              VARCHAR(500) NULL,
    LogoTamanhoBytes     BIGINT UNSIGNED NULL,
    LogoTipoMime         VARCHAR(100) NULL,
    LogoHash             VARCHAR(128) NULL,
    SiteUrl              VARCHAR(300) NULL,
    Endereco             VARCHAR(300) NULL,
    Verificada           BOOLEAN NOT NULL DEFAULT FALSE,
    Ativo                BOOLEAN NOT NULL DEFAULT TRUE,
    CriadoEm             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    DeletadoEm           DATETIME NULL,
    PRIMARY KEY (ID_Empresas),
    UNIQUE KEY UQ_Empresas_ID_Usuarios (ID_Usuarios),
    UNIQUE KEY UQ_Empresas_Cnpj (Cnpj),
    CONSTRAINT FK_Empresas_ID_Usuarios FOREIGN KEY (ID_Usuarios)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Administradores (
    ID_Administradores CHAR(36) NOT NULL,
    ID_Usuarios         CHAR(36) NOT NULL,
    NivelAcesso         VARCHAR(50) NOT NULL,
    Ativo                BOOLEAN NOT NULL DEFAULT TRUE,
    CriadoEm             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    DeletadoEm           DATETIME NULL,
    PRIMARY KEY (ID_Administradores),
    UNIQUE KEY UQ_Administradores_ID_Usuarios (ID_Usuarios),
    CONSTRAINT FK_Administradores_ID_Usuarios FOREIGN KEY (ID_Usuarios)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Recrutadores (
    ID_Recrutadores CHAR(36) NOT NULL,
    ID_Empresas       CHAR(36) NOT NULL,
    ID_Usuarios       CHAR(36) NOT NULL,
    Cargo              VARCHAR(100) NULL,
    Ativo              BOOLEAN NOT NULL DEFAULT TRUE,
    CriadoEm           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    DeletadoEm         DATETIME NULL,
    PRIMARY KEY (ID_Recrutadores),
    UNIQUE KEY UQ_Recrutadores_ID_Usuarios (ID_Usuarios),
    KEY IX_Recrutadores_ID_Empresas (ID_Empresas),
    CONSTRAINT FK_Recrutadores_ID_Empresas FOREIGN KEY (ID_Empresas)
        REFERENCES Empresas (ID_Empresas) ON DELETE CASCADE,
    CONSTRAINT FK_Recrutadores_ID_Usuarios FOREIGN KEY (ID_Usuarios)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 2.1 SEGURANÇA DE CONTA E AUDITORIA
-- ============================================================================

CREATE TABLE Sessoes (
    ID_Sessoes CHAR(36) NOT NULL,
    ID_Usuarios CHAR(36) NOT NULL,
    UserAgent VARCHAR(500) NULL,
    CriadaEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UltimaAtividadeEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ExpiraEm DATETIME NOT NULL,
    RevogadaEm DATETIME NULL,
    PRIMARY KEY (ID_Sessoes),
    KEY IX_Sessoes_Usuario (ID_Usuarios, RevogadaEm),
    CONSTRAINT FK_Sessoes_Usuarios FOREIGN KEY (ID_Usuarios)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Audit_Logs (
    ID_Audit_Logs CHAR(36) NOT NULL,
    ID_Usuarios CHAR(36) NULL,
    Acao VARCHAR(100) NOT NULL,
    Recurso VARCHAR(100) NOT NULL,
    RecursoId VARCHAR(100) NULL,
    RequestId VARCHAR(64) NULL,
    UserAgent VARCHAR(500) NULL,
    ValorAnterior JSON NULL,
    ValorNovo JSON NULL,
    CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Audit_Logs),
    KEY IX_Audit_Logs_Usuario (ID_Usuarios),
    KEY IX_Audit_Logs_Recurso (Recurso, RecursoId),
    KEY IX_Audit_Logs_CriadoEm (CriadoEm),
    CONSTRAINT FK_Audit_Logs_Usuarios FOREIGN KEY (ID_Usuarios)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE SET NULL
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 3. VAGAS
-- ============================================================================

CREATE TABLE Vagas (
    ID_Vagas               CHAR(36) NOT NULL,
    ID_Empresas             CHAR(36) NOT NULL,
    ID_Status_Vaga          TINYINT UNSIGNED NOT NULL,
    Titulo                   VARCHAR(200) NOT NULL,
    Descricao                TEXT NOT NULL,
    Modalidade               VARCHAR(50) NULL,
    Nivel                    VARCHAR(50) NULL,
    TipoContrato             VARCHAR(50) NULL,
    SalarioMin               DECIMAL(10,2) NULL,
    SalarioMax               DECIMAL(10,2) NULL,
    Localizacao              VARCHAR(200) NULL,
    SalarioConfidencial      BOOLEAN NOT NULL DEFAULT FALSE,
    Ativo                    BOOLEAN NOT NULL DEFAULT TRUE,
    PublicadaEm              DATETIME NULL,
    EncerradaEm              DATETIME NULL,
    CriadoEm                 DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    DeletadoEm                DATETIME NULL,
    PRIMARY KEY (ID_Vagas),
    KEY IX_Vagas_ID_Empresas (ID_Empresas),
    KEY IX_Vagas_ID_Status_Vaga (ID_Status_Vaga),
    CONSTRAINT FK_Vagas_ID_Empresas FOREIGN KEY (ID_Empresas)
        REFERENCES Empresas (ID_Empresas) ON DELETE CASCADE,
    CONSTRAINT FK_Vagas_ID_Status_Vaga FOREIGN KEY (ID_Status_Vaga)
        REFERENCES Status_Vaga (ID_Status_Vaga)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 4. PERFIL DO CANDIDATO: CURRÍCULO, EXPERIÊNCIA, FORMAÇÃO
-- ============================================================================

CREATE TABLE Curriculos (
    ID_Curriculos     CHAR(36) NOT NULL,
    ID_Candidatos      CHAR(36) NOT NULL,
    Titulo              VARCHAR(150) NOT NULL,
    ArquivoUrl          VARCHAR(500) NOT NULL,
    ArquivoTamanhoBytes BIGINT UNSIGNED NULL,
    ArquivoTipoMime     VARCHAR(100) NULL,
    ArquivoHash         VARCHAR(128) NULL,
    Principal           BOOLEAN NOT NULL DEFAULT FALSE,
    Ativo               BOOLEAN NOT NULL DEFAULT TRUE,
    CriadoEm            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    DeletadoEm          DATETIME NULL,
    PRIMARY KEY (ID_Curriculos),
    KEY IX_Curriculos_ID_Candidatos (ID_Candidatos),
    CONSTRAINT FK_Curriculos_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Experiencias (
    ID_Experiencias CHAR(36) NOT NULL,
    ID_Candidatos    CHAR(36) NOT NULL,
    Empresa           VARCHAR(150) NOT NULL,
    Cargo             VARCHAR(150) NOT NULL,
    Descricao         TEXT NULL,
    DataInicio        DATE NOT NULL,
    DataFim           DATE NULL,
    Atual             BOOLEAN NOT NULL DEFAULT FALSE,
    CriadoEm          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Experiencias),
    KEY IX_Experiencias_ID_Candidatos (ID_Candidatos),
    CONSTRAINT FK_Experiencias_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Formacoes (
    ID_Formacoes     CHAR(36) NOT NULL,
    ID_Candidatos     CHAR(36) NOT NULL,
    Instituicao        VARCHAR(200) NOT NULL,
    Curso               VARCHAR(200) NOT NULL,
    Nivel               VARCHAR(50) NULL,
    DataInicio          DATE NULL,
    DataConclusao       DATE NULL,
    Status              VARCHAR(50) NULL,
    CriadoEm            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Formacoes),
    KEY IX_Formacoes_ID_Candidatos (ID_Candidatos),
    CONSTRAINT FK_Formacoes_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 5. HABILIDADES E IDIOMAS (CATÁLOGOS + N:N)
-- ============================================================================

CREATE TABLE Habilidades (
    ID_Habilidades CHAR(36) NOT NULL,
    Nome            VARCHAR(100) NOT NULL,
    Categoria       VARCHAR(100) NULL,
    Ativo           BOOLEAN NOT NULL DEFAULT TRUE,
    CriadoEm        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Habilidades),
    UNIQUE KEY UQ_Habilidades_Nome (Nome)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Candidato_Habilidades (
    ID_Candidato_Habilidades CHAR(36) NOT NULL,
    ID_Candidatos              CHAR(36) NOT NULL,
    ID_Habilidades             CHAR(36) NOT NULL,
    Nivel                       TINYINT UNSIGNED NULL,
    AnosExperiencia             SMALLINT UNSIGNED NULL,
    CriadoEm                    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Candidato_Habilidades),
    UNIQUE KEY UQ_Candidato_Habilidades_Par (ID_Candidatos, ID_Habilidades),
    KEY IX_Candidato_Habilidades_ID_Habilidades (ID_Habilidades),
    CONSTRAINT FK_Candidato_Habilidades_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE,
    CONSTRAINT FK_Candidato_Habilidades_ID_Habilidades FOREIGN KEY (ID_Habilidades)
        REFERENCES Habilidades (ID_Habilidades) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Vaga_Habilidades (
    ID_Vaga_Habilidades CHAR(36) NOT NULL,
    ID_Vagas              CHAR(36) NOT NULL,
    ID_Habilidades         CHAR(36) NOT NULL,
    Obrigatoria             BOOLEAN NOT NULL DEFAULT FALSE,
    NivelMinimo             TINYINT UNSIGNED NULL,
    Peso                    TINYINT UNSIGNED NULL,
    CriadoEm                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Vaga_Habilidades),
    UNIQUE KEY UQ_Vaga_Habilidades_Par (ID_Vagas, ID_Habilidades),
    KEY IX_Vaga_Habilidades_ID_Habilidades (ID_Habilidades),
    CONSTRAINT FK_Vaga_Habilidades_ID_Vagas FOREIGN KEY (ID_Vagas)
        REFERENCES Vagas (ID_Vagas) ON DELETE CASCADE,
    CONSTRAINT FK_Vaga_Habilidades_ID_Habilidades FOREIGN KEY (ID_Habilidades)
        REFERENCES Habilidades (ID_Habilidades) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Idiomas (
    ID_Idiomas CHAR(36) NOT NULL,
    Nome        VARCHAR(100) NOT NULL,
    PRIMARY KEY (ID_Idiomas),
    UNIQUE KEY UQ_Idiomas_Nome (Nome)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Candidato_Idiomas (
    ID_Candidato_Idiomas CHAR(36) NOT NULL,
    ID_Candidatos          CHAR(36) NOT NULL,
    ID_Idiomas              CHAR(36) NOT NULL,
    Nivel                    VARCHAR(50) NULL,
    CriadoEm                 DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Candidato_Idiomas),
    UNIQUE KEY UQ_Candidato_Idiomas_Par (ID_Candidatos, ID_Idiomas),
    KEY IX_Candidato_Idiomas_ID_Idiomas (ID_Idiomas),
    CONSTRAINT FK_Candidato_Idiomas_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE,
    CONSTRAINT FK_Candidato_Idiomas_ID_Idiomas FOREIGN KEY (ID_Idiomas)
        REFERENCES Idiomas (ID_Idiomas) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Importação estruturada de currículo: prévia separada dos dados oficiais.
CREATE TABLE Curriculo_Importacoes (
    ID_Curriculo_Importacoes CHAR(36) NOT NULL,
    ID_Curriculos CHAR(36) NOT NULL,
    ID_Status_Processamento_IA TINYINT UNSIGNED NOT NULL DEFAULT 1,
    DadosExtraidos JSON NULL,
    TextoCaracteres INT UNSIGNED NULL,
    ErroProcessamento VARCHAR(500) NULL,
    ProcessamentoIniciadoEm DATETIME NULL,
    ProcessadoEm DATETIME NULL,
    AplicadoEm DATETIME NULL,
    CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Curriculo_Importacoes),
    UNIQUE KEY UQ_Curriculo_Importacoes_Curriculo (ID_Curriculos),
    KEY IX_Curriculo_Importacoes_Status (ID_Status_Processamento_IA),
    CONSTRAINT FK_Curriculo_Importacoes_Curriculo
        FOREIGN KEY (ID_Curriculos) REFERENCES Curriculos (ID_Curriculos) ON DELETE CASCADE,
    CONSTRAINT FK_Curriculo_Importacoes_Status
        FOREIGN KEY (ID_Status_Processamento_IA)
        REFERENCES Status_Processamento_IA (ID_Status_Processamento_IA)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 6. CANDIDATURAS, ETAPAS E ENTREVISTAS
-- ============================================================================

CREATE TABLE Candidaturas (
    ID_Candidaturas         CHAR(36) NOT NULL,
    ID_Candidatos             CHAR(36) NOT NULL,
    ID_Vagas                  CHAR(36) NOT NULL,
    ID_Status_Candidatura     TINYINT UNSIGNED NOT NULL,
    CurriculoUrl               VARCHAR(500) NULL,
    CurriculoTamanhoBytes      BIGINT UNSIGNED NULL,
    CurriculoTipoMime          VARCHAR(100) NULL,
    CurriculoHash               VARCHAR(128) NULL,
    CartaApresentacao          TEXT NULL,
    Compatibilidade             TINYINT UNSIGNED NULL,
    Ativo                       BOOLEAN NOT NULL DEFAULT TRUE,
    CriadaEm                    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadaEm                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    DeletadoEm                  DATETIME NULL,
    PRIMARY KEY (ID_Candidaturas),
    UNIQUE KEY UQ_Candidaturas_Par (ID_Candidatos, ID_Vagas),
    KEY IX_Candidaturas_ID_Vagas (ID_Vagas),
    KEY IX_Candidaturas_ID_Status_Candidatura (ID_Status_Candidatura),
    CONSTRAINT FK_Candidaturas_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE,
    CONSTRAINT FK_Candidaturas_ID_Vagas FOREIGN KEY (ID_Vagas)
        REFERENCES Vagas (ID_Vagas) ON DELETE CASCADE,
    CONSTRAINT FK_Candidaturas_ID_Status_Candidatura FOREIGN KEY (ID_Status_Candidatura)
        REFERENCES Status_Candidatura (ID_Status_Candidatura)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Etapas_Processo (
    ID_Etapas_Processo CHAR(36) NOT NULL,
    ID_Candidaturas      CHAR(36) NOT NULL,
    ID_Status_Etapa       TINYINT UNSIGNED NOT NULL,
    Nome                   VARCHAR(150) NOT NULL,
    Ordem                  SMALLINT UNSIGNED NOT NULL,
    InicioEm               DATETIME NULL,
    FimEm                  DATETIME NULL,
    CriadoEm               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Etapas_Processo),
    KEY IX_Etapas_Processo_ID_Candidaturas (ID_Candidaturas),
    KEY IX_Etapas_Processo_ID_Status_Etapa (ID_Status_Etapa),
    CONSTRAINT FK_Etapas_Processo_ID_Candidaturas FOREIGN KEY (ID_Candidaturas)
        REFERENCES Candidaturas (ID_Candidaturas) ON DELETE CASCADE,
    CONSTRAINT FK_Etapas_Processo_ID_Status_Etapa FOREIGN KEY (ID_Status_Etapa)
        REFERENCES Status_Etapa (ID_Status_Etapa)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Entrevistas (
    ID_Entrevistas       CHAR(36) NOT NULL,
    ID_Candidaturas        CHAR(36) NOT NULL,
    ID_Recrutadores         CHAR(36) NOT NULL,
    ID_Status_Entrevista    TINYINT UNSIGNED NOT NULL,
    DataHora                 DATETIME NOT NULL,
    Tipo                     VARCHAR(50) NULL,
    LocalOuLink               VARCHAR(300) NULL,
    Observacoes               TEXT NULL,
    CriadoEm                  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadoEm               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Entrevistas),
    KEY IX_Entrevistas_ID_Candidaturas (ID_Candidaturas),
    KEY IX_Entrevistas_ID_Recrutadores (ID_Recrutadores),
    KEY IX_Entrevistas_ID_Status_Entrevista (ID_Status_Entrevista),
    CONSTRAINT FK_Entrevistas_ID_Candidaturas FOREIGN KEY (ID_Candidaturas)
        REFERENCES Candidaturas (ID_Candidaturas) ON DELETE CASCADE,
    CONSTRAINT FK_Entrevistas_ID_Recrutadores FOREIGN KEY (ID_Recrutadores)
        REFERENCES Recrutadores (ID_Recrutadores) ON DELETE CASCADE,
    CONSTRAINT FK_Entrevistas_ID_Status_Entrevista FOREIGN KEY (ID_Status_Entrevista)
        REFERENCES Status_Entrevista (ID_Status_Entrevista)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 7. FAVORITOS
-- ============================================================================

CREATE TABLE Favoritos_Vaga (
    ID_Favoritos_Vaga CHAR(36) NOT NULL,
    ID_Candidatos        CHAR(36) NOT NULL,
    ID_Vagas             CHAR(36) NOT NULL,
    CriadoEm              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Favoritos_Vaga),
    UNIQUE KEY UQ_Favoritos_Vaga_Par (ID_Candidatos, ID_Vagas),
    KEY IX_Favoritos_Vaga_ID_Vagas (ID_Vagas),
    CONSTRAINT FK_Favoritos_Vaga_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE,
    CONSTRAINT FK_Favoritos_Vaga_ID_Vagas FOREIGN KEY (ID_Vagas)
        REFERENCES Vagas (ID_Vagas) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 8. INTELIGÊNCIA ARTIFICIAL: ANÁLISES E RECOMENDAÇÕES
-- ============================================================================

CREATE TABLE Analises_IA (
    ID_Analises_IA               CHAR(36) NOT NULL,
    ID_Candidatos                  CHAR(36) NOT NULL,
    ID_Vagas                       CHAR(36) NOT NULL,
    ID_Candidaturas                CHAR(36) NULL,
    ID_Status_Processamento_IA     TINYINT UNSIGNED NOT NULL,
    ProcessamentoIniciadoEm DATETIME NULL,
    ErroProcessamento TEXT NULL,
    ScoreCompatibilidade            TINYINT UNSIGNED NULL,
    PontosFortes                    TEXT NULL,
    Lacunas                          TEXT NULL,
    Justificativa                   TEXT NULL,
    ModeloIA                        VARCHAR(100) NULL,
    AnalisadaEm                     DATETIME NULL,
    CriadoEm                        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Analises_IA),
    KEY IX_Analises_IA_ID_Candidatos (ID_Candidatos),
    KEY IX_Analises_IA_ID_Vagas (ID_Vagas),
    KEY IX_Analises_IA_ID_Candidaturas (ID_Candidaturas),
    KEY IX_Analises_IA_ID_Status_Processamento_IA (ID_Status_Processamento_IA),
    CONSTRAINT FK_Analises_IA_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE,
    CONSTRAINT FK_Analises_IA_ID_Vagas FOREIGN KEY (ID_Vagas)
        REFERENCES Vagas (ID_Vagas) ON DELETE CASCADE,
    CONSTRAINT FK_Analises_IA_ID_Candidaturas FOREIGN KEY (ID_Candidaturas)
        REFERENCES Candidaturas (ID_Candidaturas) ON DELETE SET NULL,
    CONSTRAINT FK_Analises_IA_ID_Status_Processamento_IA FOREIGN KEY (ID_Status_Processamento_IA)
        REFERENCES Status_Processamento_IA (ID_Status_Processamento_IA)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Recomendacoes_Vaga (
    ID_Recomendacoes_Vaga       CHAR(36) NOT NULL,
    ID_Candidatos                  CHAR(36) NOT NULL,
    ID_Vagas                       CHAR(36) NOT NULL,
    ID_Status_Processamento_IA     TINYINT UNSIGNED NOT NULL,
    ProcessamentoIniciadoEm DATETIME NULL,
    ErroProcessamento TEXT NULL,
    Score                           TINYINT UNSIGNED NULL,
    Motivo                          TEXT NULL,
    Visualizada                     BOOLEAN NOT NULL DEFAULT FALSE,
    CriadaEm                        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Recomendacoes_Vaga),
    UNIQUE KEY UQ_Recomendacoes_Vaga_Par (ID_Candidatos, ID_Vagas),
    KEY IX_Recomendacoes_Vaga_ID_Vagas (ID_Vagas),
    KEY IX_Recomendacoes_Vaga_ID_Status_Processamento_IA (ID_Status_Processamento_IA),
    CONSTRAINT FK_Recomendacoes_Vaga_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE,
    CONSTRAINT FK_Recomendacoes_Vaga_ID_Vagas FOREIGN KEY (ID_Vagas)
        REFERENCES Vagas (ID_Vagas) ON DELETE CASCADE,
    CONSTRAINT FK_Recomendacoes_Vaga_ID_Status_Processamento_IA FOREIGN KEY (ID_Status_Processamento_IA)
        REFERENCES Status_Processamento_IA (ID_Status_Processamento_IA)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 9. CURSOS E RECOMENDAÇÕES DE CURSO
-- ============================================================================

CREATE TABLE Cursos (
    ID_Cursos      CHAR(36) NOT NULL,
    Titulo          VARCHAR(200) NOT NULL,
    Descricao       TEXT NULL,
    Plataforma      VARCHAR(100) NULL,
    Url              VARCHAR(500) NULL,
    Nivel            VARCHAR(50) NULL,
    Categoria        VARCHAR(100) NULL,
    CargaHoraria     SMALLINT UNSIGNED NULL,
    Ativo            BOOLEAN NOT NULL DEFAULT TRUE,
    CriadoEm         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Cursos)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Recomendacoes_Curso (
    ID_Recomendacoes_Curso     CHAR(36) NOT NULL,
    ID_Candidatos                CHAR(36) NOT NULL,
    ID_Cursos                    CHAR(36) NOT NULL,
    ID_Status_Processamento_IA   TINYINT UNSIGNED NOT NULL,
    Motivo                        TEXT NULL,
    Prioridade                    TINYINT UNSIGNED NULL,
    Concluida                     BOOLEAN NOT NULL DEFAULT FALSE,
    CriadaEm                      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Recomendacoes_Curso),
    UNIQUE KEY UQ_Recomendacoes_Curso_Par (ID_Candidatos, ID_Cursos),
    KEY IX_Recomendacoes_Curso_ID_Cursos (ID_Cursos),
    KEY IX_Recomendacoes_Curso_ID_Status_Processamento_IA (ID_Status_Processamento_IA),
    CONSTRAINT FK_Recomendacoes_Curso_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE,
    CONSTRAINT FK_Recomendacoes_Curso_ID_Cursos FOREIGN KEY (ID_Cursos)
        REFERENCES Cursos (ID_Cursos) ON DELETE CASCADE,
    CONSTRAINT FK_Recomendacoes_Curso_ID_Status_Processamento_IA FOREIGN KEY (ID_Status_Processamento_IA)
        REFERENCES Status_Processamento_IA (ID_Status_Processamento_IA)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 10. NOTIFICAÇÕES E MENSAGENS
-- ============================================================================

CREATE TABLE Notificacoes (
    ID_Notificacoes CHAR(36) NOT NULL,
    ID_Usuarios       CHAR(36) NOT NULL,
    Titulo             VARCHAR(150) NOT NULL,
    Mensagem           TEXT NOT NULL,
    Tipo               VARCHAR(50) NULL,
    Lida               BOOLEAN NOT NULL DEFAULT FALSE,
    CriadaEm           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Notificacoes),
    KEY IX_Notificacoes_ID_Usuarios (ID_Usuarios),
    CONSTRAINT FK_Notificacoes_ID_Usuarios FOREIGN KEY (ID_Usuarios)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Mensagens (
    ID_Mensagens      CHAR(36) NOT NULL,
    ID_Remetente        CHAR(36) NOT NULL,
    ID_Destinatario      CHAR(36) NOT NULL,
    ID_Candidaturas      CHAR(36) NULL,
    Conteudo              TEXT NOT NULL,
    Lida                  BOOLEAN NOT NULL DEFAULT FALSE,
    EnviadaEm             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Mensagens),
    KEY IX_Mensagens_ID_Remetente (ID_Remetente),
    KEY IX_Mensagens_ID_Destinatario (ID_Destinatario),
    KEY IX_Mensagens_ID_Candidaturas (ID_Candidaturas),
    CONSTRAINT FK_Mensagens_ID_Remetente FOREIGN KEY (ID_Remetente)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE CASCADE,
    CONSTRAINT FK_Mensagens_ID_Destinatario FOREIGN KEY (ID_Destinatario)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE CASCADE,
    CONSTRAINT FK_Mensagens_ID_Candidaturas FOREIGN KEY (ID_Candidaturas)
        REFERENCES Candidaturas (ID_Candidaturas) ON DELETE SET NULL
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 11. AVALIAÇÕES E DENÚNCIAS
-- ============================================================================

CREATE TABLE Avaliacoes (
    ID_Avaliacoes     CHAR(36) NOT NULL,
    ID_Avaliador        CHAR(36) NOT NULL,
    ID_Candidatos        CHAR(36) NULL,
    ID_Empresas          CHAR(36) NULL,
    ID_Candidaturas      CHAR(36) NOT NULL,
    Nota                  TINYINT UNSIGNED NOT NULL,
    Comentario            TEXT NULL,
    CriadaEm              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Avaliacoes),
    UNIQUE KEY UQ_Avaliacoes_Avaliador_Candidatura (ID_Avaliador, ID_Candidaturas),
    KEY IX_Avaliacoes_ID_Avaliador (ID_Avaliador),
    KEY IX_Avaliacoes_ID_Candidatos (ID_Candidatos),
    KEY IX_Avaliacoes_ID_Empresas (ID_Empresas),
    KEY IX_Avaliacoes_ID_Candidaturas (ID_Candidaturas),
    CONSTRAINT FK_Avaliacoes_ID_Avaliador FOREIGN KEY (ID_Avaliador)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE CASCADE,
    CONSTRAINT FK_Avaliacoes_ID_Candidatos FOREIGN KEY (ID_Candidatos)
        REFERENCES Candidatos (ID_Candidatos) ON DELETE CASCADE,
    CONSTRAINT FK_Avaliacoes_ID_Empresas FOREIGN KEY (ID_Empresas)
        REFERENCES Empresas (ID_Empresas) ON DELETE CASCADE,
    CONSTRAINT FK_Avaliacoes_ID_Candidaturas FOREIGN KEY (ID_Candidaturas)
        REFERENCES Candidaturas (ID_Candidaturas) ON DELETE CASCADE,
    CONSTRAINT CK_Avaliacoes_Nota CHECK (Nota BETWEEN 1 AND 5)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Denuncias (
    ID_Denuncias        CHAR(36) NOT NULL,
    ID_Denunciante         CHAR(36) NOT NULL,
    ID_Usuario_Alvo         CHAR(36) NULL,
    ID_Vagas                CHAR(36) NULL,
    ID_Status_Denuncia      TINYINT UNSIGNED NOT NULL,
    ID_Administradores      CHAR(36) NULL,
    Motivo                   VARCHAR(200) NOT NULL,
    Descricao                TEXT NULL,
    CriadaEm                 DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ResolvidaEm               DATETIME NULL,
    PRIMARY KEY (ID_Denuncias),
    KEY IX_Denuncias_ID_Denunciante (ID_Denunciante),
    KEY IX_Denuncias_ID_Usuario_Alvo (ID_Usuario_Alvo),
    KEY IX_Denuncias_ID_Vagas (ID_Vagas),
    KEY IX_Denuncias_ID_Status_Denuncia (ID_Status_Denuncia),
    KEY IX_Denuncias_ID_Administradores (ID_Administradores),
    CONSTRAINT FK_Denuncias_ID_Denunciante FOREIGN KEY (ID_Denunciante)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE CASCADE,
    CONSTRAINT FK_Denuncias_ID_Usuario_Alvo FOREIGN KEY (ID_Usuario_Alvo)
        REFERENCES Usuarios (ID_Usuarios) ON DELETE SET NULL,
    CONSTRAINT FK_Denuncias_ID_Vagas FOREIGN KEY (ID_Vagas)
        REFERENCES Vagas (ID_Vagas) ON DELETE SET NULL,
    CONSTRAINT FK_Denuncias_ID_Status_Denuncia FOREIGN KEY (ID_Status_Denuncia)
        REFERENCES Status_Denuncia (ID_Status_Denuncia),
    CONSTRAINT FK_Denuncias_ID_Administradores FOREIGN KEY (ID_Administradores)
        REFERENCES Administradores (ID_Administradores) ON DELETE SET NULL
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================================
-- 12. FINANCEIRO: ASSINATURAS E PAGAMENTOS
-- ============================================================================

CREATE TABLE Assinaturas (
    ID_Assinaturas       CHAR(36) NOT NULL,
    ID_Empresas             CHAR(36) NOT NULL,
    ID_Status_Assinatura    TINYINT UNSIGNED NOT NULL,
    Plano                    VARCHAR(50) NOT NULL,
    Valor                    DECIMAL(10,2) NOT NULL,
    Inicio                   DATE NOT NULL,
    Fim                      DATE NULL,
    CriadaEm                 DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AtualizadaEm              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    EmpresaAtiva CHAR(36) GENERATED ALWAYS AS (CASE WHEN ID_Status_Assinatura=1 THEN ID_Empresas ELSE NULL END) VIRTUAL,
    PRIMARY KEY (ID_Assinaturas),
    UNIQUE KEY UQ_Assinaturas_EmpresaAtiva (EmpresaAtiva),
    KEY IX_Assinaturas_ID_Empresas (ID_Empresas),
    KEY IX_Assinaturas_ID_Status_Assinatura (ID_Status_Assinatura),
    CONSTRAINT FK_Assinaturas_ID_Empresas FOREIGN KEY (ID_Empresas)
        REFERENCES Empresas (ID_Empresas) ON DELETE CASCADE,
    CONSTRAINT FK_Assinaturas_ID_Status_Assinatura FOREIGN KEY (ID_Status_Assinatura)
        REFERENCES Status_Assinatura (ID_Status_Assinatura)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Pagamentos (
    ID_Pagamentos       CHAR(36) NOT NULL,
    ID_Assinaturas         CHAR(36) NOT NULL,
    ID_Status_Pagamento     TINYINT UNSIGNED NOT NULL,
    Valor                    DECIMAL(10,2) NOT NULL,
    Metodo                   VARCHAR(50) NULL,
    TransacaoId              VARCHAR(150) NULL,
    PagoEm                   DATETIME NULL,
    CriadoEm                 DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ID_Pagamentos),
    UNIQUE KEY UQ_Pagamentos_TransacaoId (TransacaoId),
    KEY IX_Pagamentos_ID_Assinaturas (ID_Assinaturas),
    KEY IX_Pagamentos_ID_Status_Pagamento (ID_Status_Pagamento),
    CONSTRAINT FK_Pagamentos_ID_Assinaturas FOREIGN KEY (ID_Assinaturas)
        REFERENCES Assinaturas (ID_Assinaturas) ON DELETE CASCADE,
    CONSTRAINT FK_Pagamentos_ID_Status_Pagamento FOREIGN KEY (ID_Status_Pagamento)
        REFERENCES Status_Pagamento (ID_Status_Pagamento)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE Contatos (
    ID_Contatos CHAR(36) NOT NULL PRIMARY KEY,
    Nome VARCHAR(150) NOT NULL,
    Email VARCHAR(150) NOT NULL,
    Assunto VARCHAR(100) NOT NULL,
    Mensagem TEXT NOT NULL,
    Lido BOOLEAN NOT NULL DEFAULT FALSE,
    CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ATS: novas tabelas; registros e histórico existentes preservados.
CREATE TABLE IF NOT EXISTS ATS_Etapas (
ID_Etapa CHAR(36) PRIMARY KEY, ID_Vagas CHAR(36) NOT NULL, Nome VARCHAR(150) NOT NULL,
Ordem INT NOT NULL, Ativa BOOLEAN NOT NULL DEFAULT 1, KEY IX_ATS_Etapas_Vaga(ID_Vagas,Ativa,Ordem),
FOREIGN KEY(ID_Vagas) REFERENCES Vagas(ID_Vagas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ATS_Cards (
ID_Candidaturas CHAR(36) PRIMARY KEY, ID_Etapa CHAR(36) NOT NULL,
ID_Responsavel CHAR(36) NULL, Prazo DATE NULL, EntradaEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
Ordem INT NOT NULL DEFAULT 0, Estado VARCHAR(20) NOT NULL DEFAULT 'ativo', Notas TEXT NULL, Motivo TEXT NULL,
Versao INT NOT NULL DEFAULT 1, KEY IX_ATS_Cards_Etapa(ID_Etapa,Estado,Ordem),
FOREIGN KEY(ID_Candidaturas) REFERENCES Candidaturas(ID_Candidaturas),
FOREIGN KEY(ID_Etapa) REFERENCES ATS_Etapas(ID_Etapa), FOREIGN KEY(ID_Responsavel) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ATS_Eventos (
ID_Evento CHAR(36) PRIMARY KEY, ID_Candidaturas CHAR(36) NOT NULL, ID_Usuarios CHAR(36) NOT NULL,
Acao VARCHAR(50) NOT NULL, Sequencia INT NOT NULL, Antes JSON NULL, Depois JSON NULL, CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
UNIQUE KEY UQ_ATS_Eventos_Sequencia(ID_Candidaturas,Sequencia), FOREIGN KEY(ID_Candidaturas) REFERENCES Candidaturas(ID_Candidaturas),
FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ATS_Modelos (
ID_Modelo CHAR(36) PRIMARY KEY, ID_Etapa CHAR(36) NOT NULL, Nome VARCHAR(150) NOT NULL,
Cego BOOLEAN NOT NULL DEFAULT 1, Criterios JSON NOT NULL, CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
KEY IX_ATS_Modelos_Etapa(ID_Etapa), FOREIGN KEY(ID_Etapa) REFERENCES ATS_Etapas(ID_Etapa)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ATS_Avaliacoes (
ID_Avaliacao CHAR(36) PRIMARY KEY, ID_Modelo CHAR(36) NOT NULL,
ID_Candidaturas CHAR(36) NOT NULL, ID_Usuarios CHAR(36) NOT NULL, Notas JSON NOT NULL,
Comentario TEXT NULL, Parecer TEXT NOT NULL, Recomendacao VARCHAR(20) NOT NULL, Media DECIMAL(8,4) NULL,
CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY UQ_ATS_Avaliacao(ID_Modelo,ID_Candidaturas,ID_Usuarios),
KEY IX_ATS_Avaliacoes_Candidato(ID_Candidaturas,CriadoEm), FOREIGN KEY(ID_Modelo) REFERENCES ATS_Modelos(ID_Modelo),
FOREIGN KEY(ID_Candidaturas) REFERENCES Candidaturas(ID_Candidaturas), FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ATS_Consentimentos (
ID_Candidatos CHAR(36) NOT NULL, ID_Empresas CHAR(36) NOT NULL, Autorizado BOOLEAN NOT NULL,
AtualizadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(ID_Candidatos,ID_Empresas),
FOREIGN KEY(ID_Candidatos) REFERENCES Candidatos(ID_Candidatos), FOREIGN KEY(ID_Empresas) REFERENCES Empresas(ID_Empresas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ATS_Pools (
ID_Pool CHAR(36) PRIMARY KEY, ID_Empresas CHAR(36) NOT NULL, Nome VARCHAR(150) NOT NULL,
Ativo BOOLEAN NOT NULL DEFAULT 1, KEY IX_ATS_Pools_Empresa(ID_Empresas,Ativo),
FOREIGN KEY(ID_Empresas) REFERENCES Empresas(ID_Empresas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ATS_Membros (
ID_Pool CHAR(36) NOT NULL, ID_Candidatos CHAR(36) NOT NULL, Tags JSON NOT NULL,
Favorito BOOLEAN NOT NULL DEFAULT 0, Notas TEXT NULL, Ativo BOOLEAN NOT NULL DEFAULT 1,
CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(ID_Pool,ID_Candidatos),
KEY IX_ATS_Membros_Candidato(ID_Candidatos,Ativo), FOREIGN KEY(ID_Pool) REFERENCES ATS_Pools(ID_Pool),
FOREIGN KEY(ID_Candidatos) REFERENCES Candidatos(ID_Candidatos)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ATS_Convites (
ID_Convite CHAR(36) PRIMARY KEY, ID_Candidatos CHAR(36) NOT NULL, ID_Vagas CHAR(36) NOT NULL,
ID_Usuarios CHAR(36) NOT NULL, CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
UNIQUE KEY UQ_ATS_Convite(ID_Candidatos,ID_Vagas), FOREIGN KEY(ID_Candidatos) REFERENCES Candidatos(ID_Candidatos),
FOREIGN KEY(ID_Vagas) REFERENCES Vagas(ID_Vagas), FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


-- Plataforma integrada: tabelas aditivas, sem alterar migrations anteriores.
CREATE TABLE IF NOT EXISTS Org_Membros (
 ID_Empresas CHAR(36) NOT NULL, ID_Usuarios CHAR(36) NOT NULL, Papel VARCHAR(30) NOT NULL,
 Ativo BOOLEAN NOT NULL DEFAULT 1, Versao INT NOT NULL DEFAULT 1,
 CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(ID_Empresas,ID_Usuarios),
 KEY IX_Org_Usuario(ID_Usuarios,Ativo),
 FOREIGN KEY(ID_Empresas) REFERENCES Empresas(ID_Empresas), FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Audit_Contexto (
 ID_Audit_Logs CHAR(36) PRIMARY KEY, IP VARCHAR(45) NULL,
 FOREIGN KEY(ID_Audit_Logs) REFERENCES Audit_Logs(ID_Audit_Logs)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
INSERT INTO Org_Membros(ID_Empresas,ID_Usuarios,Papel)
 SELECT e.ID_Empresas,e.ID_Usuarios,'owner' FROM Empresas e
 WHERE e.Ativo=1 AND NOT EXISTS (SELECT 1 FROM Org_Membros m WHERE m.ID_Empresas=e.ID_Empresas AND m.ID_Usuarios=e.ID_Usuarios);
INSERT INTO Org_Membros(ID_Empresas,ID_Usuarios,Papel)
 SELECT r.ID_Empresas,r.ID_Usuarios,'recrutador' FROM Recrutadores r
 WHERE r.Ativo=1 AND NOT EXISTS (SELECT 1 FROM Org_Membros m WHERE m.ID_Empresas=r.ID_Empresas AND m.ID_Usuarios=r.ID_Usuarios);
CREATE TABLE IF NOT EXISTS Org_Convites (
 ID_Convite CHAR(36) PRIMARY KEY, ID_Empresas CHAR(36) NOT NULL, Email VARCHAR(150) NOT NULL,
 Papel VARCHAR(30) NOT NULL, TokenHash CHAR(64) NOT NULL UNIQUE, ExpiraEm DATETIME NOT NULL,
 AceitoEm DATETIME NULL, RevogadoEm DATETIME NULL, CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY IX_Org_Convite(ID_Empresas,Email), FOREIGN KEY(ID_Empresas) REFERENCES Empresas(ID_Empresas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Agenda_Detalhes (
 ID_Entrevistas CHAR(36) PRIMARY KEY, Fuso VARCHAR(80) NOT NULL DEFAULT 'America/Sao_Paulo',
 DuracaoMin INT NOT NULL DEFAULT 30, Versao INT NOT NULL DEFAULT 1,
 Chave VARCHAR(80) NOT NULL UNIQUE, PayloadHash CHAR(64) NOT NULL,
 FOREIGN KEY(ID_Entrevistas) REFERENCES Entrevistas(ID_Entrevistas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Agenda_Lembretes (
 ID_Entrevistas CHAR(36) NOT NULL, Versao INT NOT NULL, ID_Usuarios CHAR(36) NOT NULL,
 AntecedenciaMin INT NOT NULL, CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(ID_Entrevistas,Versao,ID_Usuarios,AntecedenciaMin),
 FOREIGN KEY(ID_Entrevistas) REFERENCES Entrevistas(ID_Entrevistas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Preferencias_Notificacao (
 ID_Usuarios CHAR(36) PRIMARY KEY, EmailAtivo BOOLEAN NOT NULL DEFAULT 0,
 LotesAtivos BOOLEAN NOT NULL DEFAULT 0, AtualizadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Comunicacao_Modelos (
 ID_Modelo CHAR(36) PRIMARY KEY, ID_Empresas CHAR(36) NOT NULL, Nome VARCHAR(120) NOT NULL,
 Conteudo TEXT NOT NULL, CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(ID_Empresas) REFERENCES Empresas(ID_Empresas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Comunicacao_Lotes (
 ID_Lote CHAR(36) PRIMARY KEY, ID_Empresas CHAR(36) NOT NULL, ID_Usuarios CHAR(36) NOT NULL,
 Chave VARCHAR(80) NOT NULL, PayloadHash CHAR(64) NOT NULL, Conteudo TEXT NOT NULL,
 CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY UQ_Lote_Chave(ID_Empresas,Chave),
 FOREIGN KEY(ID_Empresas) REFERENCES Empresas(ID_Empresas), FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Comunicacao_Destinos (
 ID_Lote CHAR(36) NOT NULL, ID_Candidaturas CHAR(36) NOT NULL, ID_Mensagens CHAR(36) NULL,
 Estado VARCHAR(20) NOT NULL, PRIMARY KEY(ID_Lote,ID_Candidaturas),
 FOREIGN KEY(ID_Lote) REFERENCES Comunicacao_Lotes(ID_Lote), FOREIGN KEY(ID_Candidaturas) REFERENCES Candidaturas(ID_Candidaturas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Comunicacao_Anexos (
 ID_Anexo CHAR(36) PRIMARY KEY, ID_Candidaturas CHAR(36) NOT NULL, ID_Usuarios CHAR(36) NOT NULL,
 Arquivo VARCHAR(80) NOT NULL, Nome VARCHAR(150) NOT NULL, Mime VARCHAR(100) NOT NULL,
 CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(ID_Candidaturas) REFERENCES Candidaturas(ID_Candidaturas), FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Automacoes (
 ID_Regra CHAR(36) PRIMARY KEY, ID_Empresas CHAR(36) NOT NULL, Nome VARCHAR(120) NOT NULL,
 Gatilho VARCHAR(30) NOT NULL, Condicoes JSON NOT NULL, Acao VARCHAR(20) NOT NULL,
 Conteudo VARCHAR(1000) NOT NULL, Ativa BOOLEAN NOT NULL DEFAULT 0, Versao INT NOT NULL DEFAULT 1,
 CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(ID_Empresas) REFERENCES Empresas(ID_Empresas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Automacao_Execucoes (
 ID_Execucao CHAR(36) PRIMARY KEY, ID_Regra CHAR(36) NOT NULL, EventoChave VARCHAR(180) NOT NULL,
 Estado VARCHAR(20) NOT NULL, Detalhe VARCHAR(200) NULL, CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY UQ_Automacao_Evento(ID_Regra,EventoChave), FOREIGN KEY(ID_Regra) REFERENCES Automacoes(ID_Regra)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Tarefas (
 ID_Tarefa CHAR(36) PRIMARY KEY, ID_Empresas CHAR(36) NOT NULL, ID_Candidaturas CHAR(36) NOT NULL,
 ID_Responsavel CHAR(36) NOT NULL, Titulo VARCHAR(1000) NOT NULL, Concluida BOOLEAN NOT NULL DEFAULT 0,
 CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(ID_Empresas) REFERENCES Empresas(ID_Empresas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Outbox_Email (
 ID_Email CHAR(36) PRIMARY KEY, ID_Usuarios CHAR(36) NOT NULL, Assunto VARCHAR(200) NOT NULL,
 Corpo TEXT NOT NULL, Chave VARCHAR(180) NOT NULL UNIQUE, Estado VARCHAR(20) NOT NULL DEFAULT 'pendente',
 Tentativas INT NOT NULL DEFAULT 0, ProximaEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Publico_Empresas (
 ID_Empresas CHAR(36) PRIMARY KEY, Slug VARCHAR(180) NOT NULL UNIQUE, Publicada BOOLEAN NOT NULL DEFAULT 0,
 Cultura TEXT NULL, Beneficios JSON NULL, Tecnologias JSON NULL, Redes JSON NULL,
 Localizacao VARCHAR(200) NULL, CapaUrl VARCHAR(300) NULL, Versao INT NOT NULL DEFAULT 1,
 FOREIGN KEY(ID_Empresas) REFERENCES Empresas(ID_Empresas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Publico_Vagas (
 ID_Vagas CHAR(36) PRIMARY KEY, Slug VARCHAR(240) NOT NULL UNIQUE, ExpiraEm DATETIME NOT NULL,
 Pais CHAR(2) NOT NULL DEFAULT 'BR',
 FOREIGN KEY(ID_Vagas) REFERENCES Vagas(ID_Vagas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Publico_Avaliacoes (
 ID_Avaliacao CHAR(36) PRIMARY KEY, ID_Empresas CHAR(36) NOT NULL, ID_Usuarios CHAR(36) NOT NULL,
 Nota INT NOT NULL, Comentario VARCHAR(2000) NOT NULL, Estado VARCHAR(20) NOT NULL DEFAULT 'pendente',
 CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY UQ_Publico_Autor(ID_Empresas,ID_Usuarios),
 FOREIGN KEY(ID_Empresas) REFERENCES Empresas(ID_Empresas), FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS IA_Explicacoes (
 ID_Explicacao CHAR(36) PRIMARY KEY, ID_Candidatos CHAR(36) NOT NULL, ID_Vagas CHAR(36) NOT NULL,
 Modelo VARCHAR(100) NOT NULL, Fatores JSON NOT NULL, CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(ID_Candidatos) REFERENCES Candidatos(ID_Candidatos), FOREIGN KEY(ID_Vagas) REFERENCES Vagas(ID_Vagas)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Privacidade_Consentimentos (
 ID_Consentimento CHAR(36) PRIMARY KEY, ID_Usuarios CHAR(36) NOT NULL, Finalidade VARCHAR(50) NOT NULL,
 Autorizado BOOLEAN NOT NULL, VersaoPolitica VARCHAR(30) NOT NULL, CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Privacidade_Solicitacoes (
 ID_Solicitacao CHAR(36) PRIMARY KEY, ID_Usuarios CHAR(36) NOT NULL, Tipo VARCHAR(30) NOT NULL,
 Estado VARCHAR(20) NOT NULL DEFAULT 'pendente', ExecutarApos DATETIME NOT NULL,
 CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, ConcluidaEm DATETIME NULL,
 FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS Push_Assinaturas (
 ID_Assinatura CHAR(64) PRIMARY KEY, ID_Usuarios CHAR(36) NOT NULL, Dados JSON NOT NULL,
 Ativa BOOLEAN NOT NULL DEFAULT 1, CriadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(ID_Usuarios) REFERENCES Usuarios(ID_Usuarios)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS Push_Entregas (
 ID_Assinatura CHAR(64) NOT NULL, ID_Notificacoes CHAR(36) NOT NULL,
 Estado VARCHAR(20) NOT NULL DEFAULT 'pendente', Tentativas INT NOT NULL DEFAULT 0,
 ProximaEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(ID_Assinatura,ID_Notificacoes),
 FOREIGN KEY(ID_Assinatura) REFERENCES Push_Assinaturas(ID_Assinatura) ON DELETE CASCADE,
 FOREIGN KEY(ID_Notificacoes) REFERENCES Notificacoes(ID_Notificacoes) ON DELETE CASCADE
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Catálogo inicial de idiomas: sem ele o candidato não consegue cadastrar idiomas no perfil.
-- INSERT IGNORE + chave única UQ_Idiomas_Nome tornam a carga idempotente.
INSERT IGNORE INTO Idiomas (ID_Idiomas, Nome) VALUES
 (UUID(), 'Português'), (UUID(), 'Inglês'), (UUID(), 'Espanhol'), (UUID(), 'Francês'),
 (UUID(), 'Alemão'), (UUID(), 'Italiano'), (UUID(), 'Mandarim'), (UUID(), 'Japonês'),
 (UUID(), 'Coreano'), (UUID(), 'Libras');

-- Perguntas de triagem por vaga (migration 009).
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

-- Histórico de status da candidatura (migration 010).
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
