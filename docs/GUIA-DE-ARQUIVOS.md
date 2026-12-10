# Guia de arquivos

Este guia explica para que serve cada pasta e cada arquivo do Talentix. Ele segue a
ordem em que uma requisição percorre o sistema: a página no navegador (`html/`, `css/`,
`js/`), a API em Python (`python/app/`), o banco MySQL (`sql/`) e, por fim, os testes
e a automação do GitHub.

```text
Talentix/
├── html/            páginas do site (uma por tela)
├── css/             estilos; tokens.css guarda cores, fontes e espaçamentos
├── js/              comportamento das páginas; conversa com a API
├── img/             imagens usadas pela página inicial
├── icons/           logo e ícones do aplicativo instalável (PWA)
├── python/          API FastAPI, workers, scripts de instalação e testes
├── sql/             banco completo e migrations incrementais
├── web-tests/       testes no navegador (Playwright + Axe)
├── security/        revisão dos alertas do Bandit
├── scripts/         utilitários de manutenção (versão dos arquivos do site)
├── docs/            documentação do projeto
└── .github/         CI, Dependabot, modelos de issue e de pull request
```

## Arquivos da raiz

| Arquivo | Para que serve |
|---|---|
| `README.md` | Apresentação do projeto, como rodar e links para a documentação. |
| `SECURITY.md` | Política de segurança: como relatar uma falha e o que é protegido. |
| `LICENSE` | Aviso de direitos autorais: todos os direitos reservados, com o código público só para consulta e avaliação acadêmica. |
| `CONTRIBUTING.md` | Como a equipe trabalha: branches, commits, testes e pull requests. |
| `serve_frontend.py` | Servidor local do site na porta 5500. Só entrega `html/`, `css/`, `js/`, `img/`, e `icons/`, e nunca `.env`, Python ou SQL. Também aplica os cabeçalhos de segurança (CSP). |
| `service-worker.js` | Service worker do PWA: guarda as páginas públicas para uso offline e mostra `offline.html` sem internet. Nunca guarda dados privados. |
| `scripts/versionar-assets.py` | Sobe de uma vez o `?v=` de todo CSS/JS nos HTML e nos `@import`, e o nome do cache do service worker. Rode depois de mudar qualquer `.css` ou `.js`, para ninguém ver o visual antigo guardado no navegador. `--check` só confere. |
| `manifest.webmanifest` | Nome, cores e ícones do aplicativo instalável. |
| `docker-compose.yml` | Sobe MySQL, API, workers e site com um comando (opcional, para desenvolvimento). |
| `.env.example` | Modelo das variáveis do Docker Compose (senhas do MySQL e do demo). O `.env` real nunca vai para o Git. |
| `.gitignore` / `.dockerignore` | O que o Git e o Docker devem ignorar (configurações privadas, caches, uploads). |

## `html/`: páginas

| Página | Tela |
|---|---|
| `index.html` | Página inicial pública: apresentação, números reais e "Sobre o projeto". |
| `login.html` | Entrar e criar conta (candidato, empresa ou recrutador) e recuperar senha. |
| `dashboard-candidato.html` | Painel do candidato: início, perfil, vagas, candidaturas e desenvolvimento. |
| `dashboard-empresa.html` | Painel da empresa: início, dados, vagas, candidaturas e equipe. |
| `dashboard-recrutador.html` | Painel do recrutador vinculado a uma empresa. |
| `dashboard-admin.html` | Administração: usuários, empresas, denúncias, contatos e catálogos. |
| `dashboard.html` | "Minha conta" para administradores que entram no modo usuário. |
| `ats.html` | ATS: pipeline por vaga (kanban), scorecards e banco de talentos. |
| `central.html` | Central de processos: agenda, comunicação, equipe e automações. |
| `contato.html`, `termos.html`, `privacidade.html` | Páginas institucionais. |
| `offline.html` | Mostrada pelo service worker quando não há internet. |

## `css/`: estilos

| Arquivo | Conteúdo |
|---|---|
| `tokens.css` | Variáveis de design usadas por todas as páginas (sistema "Padrão 3d"): cores, cores de status, fontes, raios e sombras. Inclui o modo escuro. |
| `marca.css` | Identidade visual própria: logotipo (`.brand`), palco 3D (`.stage`, `.slab` com a letra T em camadas), cartões com inclinação e animações de entrada. Respeita "reduzir movimento". |
| `site.css` | Base compartilhada pelas páginas públicas: botões, cabeçalho, menu móvel, rodapé e aviso de cookies. |
| `style.css` | Página inicial (importa `site.css`). |
| `login.css` | Tela de login, cadastro e recuperação de senha, com painel 3D de apresentação. |
| `institucional.css` | Contato, termos e privacidade: cabeçalho de página, sumário lateral e cartões de contato. |
| `painel.css` | Base de todos os painéis: menu lateral, cartões, tabelas, diálogos, abas e telas de início. No fim, a seção "Navegação": menu lateral a partir de 768 px e, no celular, barra de abas embaixo com "Mais". |
| `dashboard-candidato.css` | Ajustes próprios do painel do candidato. |
| `perfil-profissional.css` | Formulários e revisão do currículo no perfil do candidato, cartões de certificado (com visualizador da foto) e cartões de sites/projetos. |
| `ats.css` | Kanban, cartões e comparação de candidatos do ATS. |
| `central.css` | Central de processos. |
| `publico.css` | Páginas públicas geradas pela API (vagas e empresas) e tela offline. |
| `acessibilidade.css` | Alto contraste, texto ampliado, foco visível e link "pular para o conteúdo". |
| `componentes.css` | Componentes do sistema de design do protótipo 2026, usados por todos os painéis: números (`.kpi`), listas (`.lrow`, `.tasks`, `.adm-lista`), tabelas (`.tbl`), selos de situação (`.st`), botões (`.btn-p`, `.btn-o`, `.btn-s`, `.btn-t`, `.ebtn`), menu "⋯" das linhas, capa de perfil e layouts em duas colunas (`.home`). |
| `identidade.css` | Marca d'água (o T do Talentix em ladrilho no fundo de todas as páginas, some no alto contraste) e o desenho do Tix, o ajudante. Carregado em todas as páginas. |

## `js/`: comportamento das páginas

| Arquivo | O que faz |
|---|---|
| `config.js` | Endereço da API e utilitários compartilhados: chamadas à API com CSRF, formatação de datas, campo de arquivo em português (com arrastar e soltar) e geração do arquivo `.ics` da agenda. |
| `painel-comum.js` | Funções dos painéis: abas, menu, sair, avisos (toasts) e escape de HTML. `montarMenuCelular` monta a barra de baixo do celular (4 primeiras abas + "Mais" com as demais e os atalhos). |
| `acessibilidade.js` | Botão "Acessibilidade" com alto contraste e texto ampliado; respeita a preferência do sistema por menos movimento. |
| `componentes.js` | `window.TalentixUI`: ícones (`ic`), selos (`selo` para a situação da candidatura, `seloTom` para os demais), logo da empresa (`logo`) e avatar com iniciais (`av`). Só monta HTML; não chama a API. |
| `perfil-secoes.js` | Perfil do candidato em modo de leitura: os formulários grandes (dados do perfil, projetos, experiências, formação) abrem por seção, e os dados principais aparecem num resumo. Só abre e fecha; o salvamento continua em `dashboard-candidato.js` e `perfil-profissional.js`. |
| `perfil-capa.js` | Perfil do candidato no layout do protótipo: cartão de capa (foto, nome, título, cidade, links, "Sobre") montado com os campos já carregados, coluna lateral com completude e índice das seções. Não chama a API. |
| `ajudante.js` | Tix, o ajudante: o T em 3D, com olhos, no canto da tela. Dá uma dica na primeira visita a cada página ou aba, responde às dúvidas comuns da tela e avisa quais campos faltam quando um formulário dá erro. Conteúdo fixo, escrito à mão (sem IA). Liga e desliga no menu "Acessibilidade". |
| `script.js` | Página inicial: menu no celular e aviso de cookies. |
| `numeros-publicos.js` | Busca os números reais da plataforma para a página inicial e o login. |
| `login.js` | Login, cadastros, recuperação de senha e redirecionamento por perfil. |
| `dashboard-candidato.js` | Todo o painel do candidato: perfil, vagas com compatibilidade, candidaturas com linha do tempo, cancelamento e perguntas de triagem. |
| `perfil-profissional.js` | Perfil profissional em uma tela (experiências, formações, projetos). |
| `curriculo-versoes.js` | Prévia do perfil salvo, histórico de versões do currículo e nome de cada versão. |
| `ats-consentimentos.js` | Cartão em que o candidato escolhe quais empresas podem guardá-lo no banco de talentos. |
| `dashboard-empresa.js` | Painéis da empresa e do recrutador: vagas, perguntas de triagem, processos, relatórios e equipe. |
| `dashboard-admin.js` | Administração: visão geral (números, filas, últimas ações), usuários e empresas (com menu "⋯"), denúncias e contato em lista, catálogo de cursos e idiomas. |
| `dashboard-conta.js` | Página "Minha conta" do administrador em modo usuário. |
| `ats.js` | ATS: pipeline, mover candidatos (arrastando ou pelo teclado), scorecards, pools e comparação. |
| `central.js` | Central de processos: agenda, mensagens, equipe e automações. |
| `seguranca-conta.js` | Aba "Segurança" dos painéis: sessões ativas, troca de senha e verificação em duas etapas. |
| `institucional.js` | Menu, sumário com item ativo e formulário das páginas institucionais. |
| `marca.js` | Animações da identidade visual: entrada dos blocos ao rolar, inclinação 3D dos cartões e do palco. Não anima quando o usuário reduz o movimento. |
| `pwa.js` | Registra o service worker e oferece a instalação do aplicativo. Remove service workers de outros projetos abertos antes no mesmo endereço (ex.: `localhost`). |

## `img/` e `icons/`

- `img/`: ícones das redes sociais do rodapé (`instagramIndex.png`, `githubIndex.png`).
- `icons/`: logo do Talentix (quadrado marinho com o T creme) em SVG e PNG, usado como favicon, ícone do PWA e nos PDFs. A API também serve a pasta em `/icons` para as páginas públicas. `marca-dagua.svg` e `marca-dagua-escura.svg` são os ladrilhos da marca d'água (tema claro e escuro).
- O site usa só a fonte Arial (decisão de 08/12/2026), que já vem no sistema; por isso não há pasta de fontes.

## `python/`: API e scripts

### Scripts de uso direto

| Arquivo | Quando usar |
|---|---|
| `configure_dev.py` | Uma vez, para criar o `python/.env` local com chaves aleatórias. `--rotate-keys` troca as chaves. |
| `migrate.py` | Para atualizar um banco existente: aplica só as migrations novas de `sql/migrations/`. |
| `create_admin.py` | Para criar o primeiro administrador (a senha é pedida no terminal). |
| `seed_demo.py` | Cria contas fictícias de demonstração (usado pelo Docker com `SEED_DEMO=true`). |
| `bootstrap.py` | Usado pelo Docker: espera o banco, roda migrations, cria a conta restrita e o seed. |
| `configure_push.py` | Opcional: gera as chaves de notificação push (VAPID). |
| `check_sast.py` | Roda o Bandit e falha se aparecer um alerta novo sem revisão em `security/bandit-reviewed.json`. |
| `requirements.txt` | Dependências da API com versões fixas. |
| `requirements-ia.txt` | API + scikit-learn, usado pelo cálculo de compatibilidade. É o arquivo instalado na prática. |
| `requirements-dev.txt` | Tudo acima + pytest, Bandit e pip-audit, para testes. |
| `Dockerfile` | Imagem da API usada pelo Docker Compose. |
| `.env.example` | Modelo do `python/.env`, com os campos secretos vazios. |
| `uploads/` | Pastas vazias (`.gitkeep`) onde a API grava fotos, logos, currículos e fotos de certificados. O conteúdo nunca vai para o Git. |
| `app/assets/fontes/` | Newsreader e Inter em TTF estático, usados só nos PDFs gerados pela API. `LEIA-ME.md` traz origem e licença. |

### `python/app/`: a API

| Arquivo | Papel |
|---|---|
| `main.py` | Ponto de entrada do FastAPI: registra os routers, os middlewares e o CORS. |
| `db/database.py` | Conexão com o MySQL (pool) e transação única por requisição. |
| `worker_ia.py` | Processo separado que calcula a compatibilidade candidato × vaga (TF-IDF local). |
| `worker_profissional.py` | Processo separado que importa currículos e envia alertas de busca. |
| `worker_platform.py` | Processo separado para automações, lembretes, e-mails (outbox) e anonimização. |

#### `python/app/core/`: regras compartilhadas

| Arquivo | Responsabilidade |
|---|---|
| `config.py` | Lê o `.env` e valida as configurações (por exemplo, recusa chave de sessão curta). |
| `deps.py` | Quem está logado e com qual papel; bloqueia rotas por perfil. |
| `session.py` | Sessões assinadas, registradas no banco e revogáveis. |
| `security.py` | Hash de senha com bcrypt, geração de IDs e tokens. |
| `security_accounts.py` | Verificação em duas etapas (TOTP), tokens de e-mail e dados sensíveis. |
| `service_auth.py` | Tokens exclusivos do worker de IA e do webhook de pagamentos. |
| `access.py` | Quem pode ver currículos, candidaturas e vagas privadas. |
| `organizations.py` | Papéis dentro da empresa (owner, RH, recrutador, entrevistador). |
| `routes.py` | `AtomicRouter`: cada operação de escrita é uma transação (tudo ou nada). |
| `middleware.py` | ID de requisição (`X-Request-ID`), limite de requisições por cliente, tamanho máximo do corpo e cabeçalhos de segurança. |
| `logging_config.py` | Logs em JSON, sem senhas, cookies nem tokens. |
| `audit.py` | Registro de ações sensíveis para auditoria. |
| `validation.py` | Tipos de entrada com limites (tamanho, formato). |
| `upload.py` | Upload seguro: confere tipo real, tamanho e reprocessa imagens (fotos, logos e fotos de certificados). |
| `certificados.py` | Apaga o arquivo da foto de um certificado quando nenhuma formação o usa mais (os arquivos são compartilhados por hash). |
| `ssrf.py` | Impede que o servidor acesse endereços internos ao fazer chamadas externas. |
| `matching.py` | Cálculo de compatibilidade explicável (habilidades + TF-IDF). |
| `resume_parser.py`, `resume_extract.py` | Leitura de currículos PDF/DOCX em um subprocesso isolado. |
| `nomes_habilidades.py` | Compara nomes de habilidades: "Linguagem: HTML", "html" e "HTML" contam como a mesma, para não repetir no perfil. |
| `pdf_marca.py` | Identidade visual dos PDFs: cores, fontes, ícone desenhado em vetor, cabeçalho e rodapé. Usa Times/Helvetica se as fontes faltarem. |
| `resume_pdf.py` | Gera o currículo Talentix em PDF a partir dos dados do perfil. |
| `report_pdf.py` | Gera o relatório de analytics em PDF (indicadores, funil por etapa e definições). |
| `historico_status.py` | Guarda a data de cada mudança de status da candidatura (linha do tempo). |
| `notificar.py` | Cria a notificação no site e agenda o e-mail para depois do commit. |
| `email_service.py` | Monta e envia e-mails por SMTP, com o layout da marca (cabeçalho com o ícone "T", cartão e rodapé em HTML de tabelas com estilos inline, sem imagens externas) e versão em texto simples. |
| `delivery.py`, `push_delivery.py` | Fila de envios (e-mail e push) com deduplicação e preferências do usuário. |
| `agenda.py` | Fusos horários e conflito de horários das entrevistas. |
| `privacy.py` | Retenção de dados e anonimização a pedido do usuário (LGPD). |
| `crud_helper.py` | Atalho para rotas de leitura de tabelas de domínio. |

#### `python/app/routers/`: as rotas da API

Cada arquivo agrupa as rotas de um assunto. A documentação interativa de todas elas
fica em `http://127.0.0.1:8000/docs` com a API rodando.

| Arquivo | Rotas |
|---|---|
| `auth.py` | Login, cadastro, sessões, troca e recuperação de senha, duas etapas. |
| `perfis.py` | Perfis de candidato, empresa, recrutador e administrador. |
| `profissional.py` | Perfil profissional completo e cálculo de completude. |
| `curriculo.py` | Currículos, importação inteligente, experiências e formações. |
| `habilidades.py` | Catálogos de habilidades e idiomas e vínculo com o candidato. |
| `vagas.py` | Vagas e mudanças de situação (publicar, pausar, encerrar). |
| `perguntas.py` | Perguntas de triagem da vaga e respostas do candidato. |
| `busca.py` | Busca de vagas com filtros, compatibilidade, buscas salvas e alertas. |
| `candidaturas.py` | Candidaturas, cancelamento, etapas do processo e entrevistas. |
| `ats.py` | Pipeline, movimentação de cartões, scorecards, pools e banco de talentos. |
| `agenda.py` | Agenda de entrevistas com fuso, conflito e reagendamento. |
| `communication.py` | Linha do tempo do processo, modelos, envios em lote e anexos. |
| `mensagens.py` | Mensagens diretas entre usuários. |
| `notificacoes.py` | Notificações do usuário. |
| `automations.py` | Regras automáticas (lembretes e tarefas), sem decisões de seleção. |
| `ia.py`, `intelligence.py` | Pedidos de análise de compatibilidade e orientações explicadas. |
| `cursos.py` | Catálogo de cursos e recomendações. |
| `favoritos.py` | Vagas favoritas do candidato. |
| `avaliacoes_denuncias.py` | Avaliações de empresas e denúncias para moderação. |
| `dashboard.py` | Números das telas de início de cada perfil. |
| `analytics.py` | Métricas da empresa e relatórios CSV/PDF. |
| `organizations.py` | Equipes, convites e papéis da empresa. |
| `governance.py` | Exportação dos próprios dados, consentimentos e pedidos de exclusão. |
| `public_pages.py` | Páginas públicas de vagas e empresas, vitrine `/p/vagas`, sitemap e números públicos. |
| `push.py` | Inscrição em notificações push. |
| `uploads.py` | Envio de foto de perfil, logo da empresa e foto de certificado (visível só ao dono, à administração e a empresas com candidatura dele). |
| `admin.py` | Gestão de usuários e empresas pela administração. |
| `contato.py` | Formulário de contato e caixa de entrada do administrador. |
| `financeiro.py` | Assinaturas e pagamentos internos (sem cobrança real). |
| `dominios.py` | Listas fixas (status, modalidades) usadas pelos formulários. |

### `python/tests/`: testes da API

| Arquivo | O que testa |
|---|---|
| `conftest.py` | Prepara um banco SQLite isolado e sessões reais para os testes rápidos. |
| `test_security.py` | Autenticação, CSRF, IDOR e isolamento entre usuários e empresas. |
| `test_security_accounts.py` | Sessões, duas etapas e troca de senha. |
| `test_perfil_curriculo.py` | Perfil, completude, currículos, importação e fotos de certificados (privacidade, limpeza de arquivos). |
| `test_pdf_marca.py` | PDFs do currículo e do relatório: fontes e identidade, texto escapado e links só http(s). |
| `test_ats.py` | ATS: isolamento por empresa, avaliação cega e consentimento. |
| `test_platform.py` | Fluxo integrado, permissões e páginas públicas. |
| `test_site_fixes.py` | Correções de dezembro: ATS × status, perguntas de triagem, histórico e cancelamento. |
| `test_matching.py` | Propriedades do cálculo de compatibilidade. |
| `test_resume_parser.py` | Leitura de currículos. |
| `test_email_templates.py` | E-mails não executam HTML enviado pelo usuário. |
| `test_push.py` | Notificações push e proteção contra SSRF. |
| `test_migration_discovery.py` | Ordem e validação das migrations. |
| `fixtures/` | Esquemas SQLite e um currículo de exemplo usados pelos testes. |
| `mysql/` | Suítes que rodam contra um MySQL 8 real e descartável (`prepare_ci.py` instala o banco; `run_scenarios.py`, `run_regressions.py`, `run_perfil_curriculo.py`, `run_ats.py` e `run_platform.py` testam a API de verdade). |

## `sql/`: banco de dados

| Arquivo | Para que serve |
|---|---|
| `talentix_db.sql` | Cria o banco completo do zero (só para instalação nova). |
| `migrations/001` a `011` | Alterações incrementais, aplicadas em ordem pelo `migrate.py`. Uma migration aplicada nunca é editada; cada mudança vira um arquivo novo. |
| `operations/runtime_privileges.sql` | Dá à conta da API somente SELECT, INSERT, UPDATE e DELETE (privilégio mínimo). |

| Migration | Conteúdo |
|---|---|
| `001_contatos` | Mensagens do formulário de contato. |
| `002_security_accounts` | Sessões, tokens de e-mail e duas etapas. |
| `003_security_hardening` | Índices e restrições de segurança; separa tarefas de DBA. |
| `004_curriculo_importacoes` | Fila de importação de currículos. |
| `005_professional_platform` | Perfil profissional, buscas salvas e alertas. |
| `006_ats` | Pipeline, eventos, scorecards e banco de talentos. |
| `007_integrated_platform` | Equipes, agenda, comunicação, automações, publicação e privacidade. |
| `008_idiomas_padrao` | Catálogo inicial de idiomas. |
| `009_perguntas_triagem` | Perguntas de triagem da vaga e respostas. |
| `010_historico_status_candidatura` | Data de cada mudança de status da candidatura. |
| `011_certificado_imagem` | Coluna `CertificadoUrl` em `Formacoes`, para a foto do certificado. |

## `web-tests/`: testes no navegador

| Arquivo | O que verifica |
|---|---|
| `validate.mjs` | O diagrama Mermaid é válido e as páginas não têm IDs repetidos nem arquivos faltando. |
| `accessibility.mjs` | Axe (WCAG 2.2 A/AA), teclado e reflow nas páginas públicas. |
| `axe.cjs` | Função compartilhada que roda o Axe e falha em qualquer violação. |
| `profile-import.cjs` | Perfil do candidato e importação de currículo em quatro larguras de tela. |
| `dashboard-layout.cjs` | Todos os painéis, abas, diálogos e telas de celular. |
| `ats-layout.cjs` | ATS: layout, teclado, arrastar, avaliação cega, pools e comparação. |
| `flow.cjs` | O fluxo completo da apresentação com os quatro perfis (33 casos). |
| `ats-e2e.cjs` | ATS de ponta a ponta com API e MySQL reais. |
| `platform-e2e.cjs` | Central, consentimentos, mensagens e arquivos privados. |
| `package.json`, `package-lock.json` | Versões fixas do Playwright, Axe, Mermaid e jsdom. |

## `security/`

`bandit-reviewed.json` lista cada alerta do Bandit que foi revisado à mão, com o motivo
de ser seguro. O CI falha se aparecer um alerta novo ou se um arquivo revisado mudar.

## `docs/`

| Arquivo | Conteúdo |
|---|---|
| `README.md` | Índice da documentação. |
| `INSTALACAO.md` | Instalação completa, com e sem Docker, migrations, workers e integrações. |
| `ARQUITETURA.md` | Como as partes se conectam, padrões do código e decisões técnicas. |
| `FUNCIONALIDADES.md` | O que cada perfil consegue fazer. |
| `TESTES.md` | Suítes de teste e como rodá-las. |
| `SEGURANCA.md` | Controles de segurança implementados e limites conhecidos. |
| `OPERACAO.md` | Operação da plataforma integrada e roteiro da apresentação. |
| `ROADMAP.md` | Os 23 updates de outubro/2026 a maio/2027 e o estado de cada um. |
| `GUIA-DE-ARQUIVOS.md` | Este guia. |
| `diagrama_talentix.mmd` | Diagrama de classes em Mermaid (validado pelo CI). |
| `historico/` | Registro técnico de cada mês, a revisão de segurança de outubro e o planejamento original. |

## `.github/`

| Arquivo | Para que serve |
|---|---|
| `workflows/security-checks.yml` | CI "Testes e segurança": testes rápidos, Bandit, MySQL real, navegador, Docker e auditoria de dependências em cada push. |
| `workflows/codeql.yml` | Análise de segurança do código Python, JavaScript e dos workflows pelo CodeQL do GitHub. Os alertas aparecem em Security → Code scanning. |
| `dependabot.yml` | Pede ao GitHub pull requests semanais de atualização de dependências (Python, Node e Actions) para a branch `arthur`. Só começa a valer quando estiver na `main`. |
| `ISSUE_TEMPLATE/` | Formulários para relatar bug ou sugerir melhoria. |
| `pull_request_template.md` | Checklist que aparece ao abrir um pull request. |
| `CODE_OF_CONDUCT.md` | Código de conduta da equipe. |
