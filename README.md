<p align="center">
  <img src="icons/talentix.svg" width="96" height="96" alt="Logo do Talentix">
</p>

<h1 align="center">Talentix</h1>

<p align="center">
  Plataforma de recrutamento que conecta candidatos e empresas, do currículo à contratação.
</p>

<p align="center">
  <a href="https://github.com/PROJETO-SENAC-MINAS/Talentix/actions/workflows/security-checks.yml?query=branch%3Aarthur"><img src="https://github.com/PROJETO-SENAC-MINAS/Talentix/actions/workflows/security-checks.yml/badge.svg?branch=arthur" alt="Testes e segurança"></a>
  <a href="https://github.com/PROJETO-SENAC-MINAS/Talentix/actions/workflows/codeql.yml?query=branch%3Aarthur"><img src="https://github.com/PROJETO-SENAC-MINAS/Talentix/actions/workflows/codeql.yml/badge.svg?branch=arthur" alt="CodeQL"></a>
  <img src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&amp;logoColor=white" alt="Python 3.12">
  <img src="https://img.shields.io/badge/FastAPI-0.142-009688?logo=fastapi&amp;logoColor=white" alt="FastAPI 0.142">
  <img src="https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&amp;logoColor=white" alt="MySQL 8">
  <img src="https://img.shields.io/badge/HTML%20%2B%20CSS%20%2B%20JS-sem%20framework-F7DF1E?logo=javascript&amp;logoColor=black" alt="HTML, CSS e JavaScript sem framework">
  <img src="https://img.shields.io/badge/acessibilidade-WCAG%202.2%20AA%20(Axe)-2E7D32" alt="Acessibilidade verificada com Axe, WCAG 2.2 AA">
  <img src="https://img.shields.io/badge/SENAC--MG-Projeto%20Integrador-004587" alt="Projeto Integrador SENAC-MG">
  <img src="https://img.shields.io/badge/licen%C3%A7a-todos%20os%20direitos%20reservados-lightgrey" alt="Licença: todos os direitos reservados">
</p>

## Sobre o projeto

O Talentix é o Projeto Integrador do curso **Técnico em Desenvolvimento de Sistemas do
SENAC-MG**. É uma aplicação web completa: o candidato monta o perfil e o currículo,
encontra vagas compatíveis e acompanha cada candidatura; a empresa publica vagas,
organiza o processo seletivo em um ATS (quadro de etapas) e conversa com os candidatos;
o administrador cuida da plataforma.

A compatibilidade entre candidato e vaga é calculada localmente e sempre explicada. Ela
ajuda a decidir, mas nunca aprova, reprova ou contrata ninguém sozinha.

## Funcionalidades

| Perfil | Principais recursos |
|---|---|
| **Candidato** | Perfil profissional com índice de completude, importação de currículo (PDF, DOC, DOCX), versões do currículo, busca com filtros e alertas, compatibilidade explicada, linha do tempo da candidatura com datas, cancelamento e cursos recomendados. |
| **Empresa** | Vagas com perguntas de triagem, processo seletivo, ATS com quadro arrastável, scorecards com avaliação cega, comparação de candidatos, banco de talentos com consentimento, equipe com papéis e relatórios CSV/PDF. |
| **Recrutador** | O painel da empresa, limitado às permissões do seu vínculo. |
| **Administrador** | Usuários e empresas com filtros, arquivamento e desativação de acesso, denúncias, catálogo de cursos e idiomas, mensagens de contato e evolução semanal. |
| **Todos** | Verificação em duas etapas, sessões ativas, mensagens, notificações, agenda de entrevistas, modo escuro, alto contraste e aplicativo instalável (PWA). |

Descrição completa: [docs/FUNCIONALIDADES.md](docs/FUNCIONALIDADES.md).

## Tecnologias

| Parte | Tecnologia |
|---|---|
| Site | HTML, CSS e JavaScript puros, sem framework; PWA com service worker |
| API | Python 3.12, FastAPI e Uvicorn |
| Banco | MySQL 8 com SQL escrito à mão (aiomysql) e migrations versionadas |
| Tarefas em segundo plano | Três workers em Python (compatibilidade, currículos e plataforma) |
| Testes | pytest, Playwright, Axe, Bandit, pip-audit e npm audit |
| Automação | GitHub Actions, CodeQL e Dependabot; Docker Compose opcional |

Como as partes se conectam: [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Como rodar

Requisitos: Python 3.12, MySQL 8 (o do WAMP serve) e um navegador.

```bash
# 1. Banco (somente em instalação nova)
mysql -u root -p < sql/talentix_db.sql

# 2. API
cd python
python -m venv .venv
source .venv/bin/activate          # no Windows: .venv\Scripts\activate
pip install -r requirements-ia.txt
python configure_dev.py            # cria python/.env com chaves aleatórias
# edite python/.env e preencha DB_USER e DB_PASSWORD
python migrate.py                  # cria as tabelas novas (conta com permissão de DDL)
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 3. Site (em outro terminal, na raiz do repositório)
python serve_frontend.py
```

Abra <http://127.0.0.1:5500/html/index.html>. O passo a passo completo, com os workers,
o primeiro administrador, o Docker Compose e as integrações opcionais (e-mail e push),
está em [docs/INSTALACAO.md](docs/INSTALACAO.md).

> Use o WAMP apenas para o MySQL. Não sirva a pasta do projeto pelo Apache: ele
> entregaria arquivos privados como o `python/.env`. O `serve_frontend.py` só entrega as
> pastas públicas do site.

## Testes

```bash
cd python
pip install -r requirements-dev.txt
python -m pytest tests -q
```

Os testes com MySQL real e navegador, e o que cada job do CI faz, estão em
[docs/TESTES.md](docs/TESTES.md).

## Segurança

Senhas com bcrypt, sessões revogáveis, verificação em duas etapas, proteção CSRF,
cabeçalhos de segurança (CSP), validação de arquivos enviados, limite de tentativas e
isolamento de dados entre usuários e empresas testado automaticamente.

- Encontrou uma falha? Siga a [política de segurança](SECURITY.md) e relate de forma
  privada, sem abrir issue pública.
- Controles, riscos conhecidos e limites: [docs/SEGURANCA.md](docs/SEGURANCA.md).

## Estrutura do repositório

```text
html/  css/  js/     site (uma página por tela)
img/  icons/  fonts/ imagens, ícones do PWA e fontes locais
python/              API FastAPI, workers, scripts de instalação e testes
sql/                 banco completo e migrations
web-tests/           testes no navegador (Playwright e Axe)
security/            alertas do Bandit revisados
docs/                documentação
.github/             CI, CodeQL, Dependabot e modelos de issue e pull request
```

Cada arquivo explicado: [docs/GUIA-DE-ARQUIVOS.md](docs/GUIA-DE-ARQUIVOS.md).

## Documentação

| Documento | Conteúdo |
|---|---|
| [Instalação](docs/INSTALACAO.md) | Com e sem Docker, migrations, workers e integrações |
| [Funcionalidades](docs/FUNCIONALIDADES.md) | O que cada perfil consegue fazer |
| [Arquitetura](docs/ARQUITETURA.md) | Camadas, fluxo de uma requisição e banco de dados |
| [Guia de arquivos](docs/GUIA-DE-ARQUIVOS.md) | Para que serve cada pasta e arquivo |
| [Testes](docs/TESTES.md) | Suítes, CI e quando uma tarefa está pronta |
| [Segurança](docs/SEGURANCA.md) | Controles implementados e limites |
| [Operação](docs/OPERACAO.md) | Central de processos e roteiro da apresentação |
| [Roadmap](docs/ROADMAP.md) | Os 23 updates de outubro/2026 a maio/2027 |
| [Como contribuir](CONTRIBUTING.md) | Branches, commits, testes e pull requests |

A [Wiki](https://github.com/PROJETO-SENAC-MINAS/Talentix/wiki) resume estes documentos
para consulta rápida, e os [marcos](https://github.com/PROJETO-SENAC-MINAS/Talentix/milestones)
acompanham cada mês do roadmap.

## Equipe

Projeto Integrador desenvolvido por estudantes do SENAC-MG. Contribuições registradas no
GitHub:

- [@ArthurHenrique-eng](https://github.com/ArthurHenrique-eng)
- [@nataifreitas2025](https://github.com/nataifreitas2025)
- [@ZackDevSys](https://github.com/ZackDevSys)

## Licença

Copyright © 2026 Equipe Talentix. Todos os direitos reservados. O código está público
para consulta e avaliação acadêmica; veja [LICENSE](LICENSE).
