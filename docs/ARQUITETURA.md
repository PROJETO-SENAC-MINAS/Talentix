# Arquitetura

## Visão geral

```mermaid
flowchart LR
  subgraph Navegador
    P[Páginas HTML + CSS] --> J[JavaScript<br/>js/config.js]
    SW[Service worker<br/>offline e PWA]
  end
  J -- "fetch com cookie de sessão<br/>e token CSRF" --> API
  subgraph Servidor
    F[serve_frontend.py<br/>porta 5500] -. entrega .-> P
    API[API FastAPI<br/>python/app<br/>porta 8000]
    W1[worker_ia<br/>compatibilidade]
    W2[worker_profissional<br/>currículos e alertas]
    W3[worker_platform<br/>e-mails, lembretes,<br/>automações]
  end
  API --> DB[(MySQL 8<br/>sql/)]
  W1 --> DB
  W2 --> DB
  W3 --> DB
  W3 -- SMTP --> E[Provedor de e-mail]
```

O site é **HTML, CSS e JavaScript puros**, sem framework, para rodar em qualquer computador.
Toda regra de negócio e toda permissão ficam na **API em Python (FastAPI)**, que é a única
parte que acessa o banco. Tarefas demoradas (calcular compatibilidade, ler currículos, enviar
e-mails) rodam em **workers**, processos separados que leem filas no próprio MySQL.

## Stack

| Camada | Tecnologia | Por quê |
|---|---|---|
| Frontend | HTML, CSS e JavaScript separados | Simples de explicar e de rodar sem build |
| API | Python 3.12 + FastAPI + Pydantic | Validação automática e documentação em `/docs` |
| Banco | MySQL 8 com SQL escrito à mão (aiomysql/PyMySQL), sem ORM | Controle total das consultas e do isolamento de dados |
| Compatibilidade | scikit-learn (TF-IDF) local | Funciona sem internet e é explicável |
| PDF e imagens | reportlab, pypdf, python-docx e Pillow | Currículos e relatórios |
| Testes | pytest, Playwright, Axe | API, navegador e acessibilidade |
| CI | GitHub Actions | Roda todos os testes a cada push |

As versões exatas estão em `python/requirements.txt` e `web-tests/package.json`.

## Como uma requisição funciona

1. A página chama `Talentix.api()` (em `js/config.js`), que envia o cookie de sessão e o
   token CSRF.
2. Na API, os middlewares (`core/middleware.py`) dão um `X-Request-ID`, aplicam o limite de
   requisições e o tamanho máximo do corpo.
3. A rota (em `routers/`) usa `usuario_atual` ou `exigir_tipo(...)` (`core/deps.py`), que
   leem a sessão e os papéis **do banco**, nunca do que o navegador diz.
4. As regras de acesso (`core/access.py`, `core/organizations.py`) conferem se aquela pessoa
   ou empresa pode ver ou alterar o registro.
5. Rotas de escrita usam o `AtomicRouter` (`core/routes.py`): tudo acontece em **uma
   transação**. Se algo falhar, nada é gravado. Notificações e auditoria entram na mesma
   transação; e-mails só saem depois do commit, pela outbox.
6. A resposta volta em JSON. Erros têm formato padrão e trazem o `X-Request-ID`.

## Perfis e o que cada um acessa

| Perfil | Escopo |
|---|---|
| Candidato | O próprio perfil, versões do currículo, candidaturas, consentimentos e mensagens |
| Empresa | As próprias vagas e processos; o responsável administra equipe e publicação |
| Recrutador | A empresa do vínculo ativo; se o vínculo for revogado, o acesso cai na hora |
| Administrador | Gestão da plataforma, sempre auditada |

Regras que nunca mudam:

- O currículo anexado a uma candidatura pertence ao candidato.
- A empresa só acessa a versão do currículo enviada para a vaga dela.
- Salário confidencial nunca aparece em listas ou páginas públicas.
- Vaga em rascunho é privada.
- No ATS, avaliações cegas ficam ocultas até a pessoa enviar a própria avaliação.
- O consentimento para o banco de talentos é dado empresa por empresa.
- A IA ajuda, mas nunca decide.

## Banco de dados

- `sql/talentix_db.sql` cria um banco novo completo.
- `sql/migrations/NNN_nome.sql` são as mudanças incrementais, aplicadas pelo `python/migrate.py`,
  que guarda quais já rodaram na tabela `Schema_Migrations`.
- A API usa uma conta com **privilégio mínimo** (só SELECT, INSERT, UPDATE e DELETE). DDL só
  com a conta de migração.
- Identificadores são UUID (`CHAR(36)`); datas são gravadas em UTC e formatadas no navegador
  para o horário de Brasília.
- Registros importantes não são apagados: usuários e empresas são **arquivados** (`Ativo=0`),
  para preservar o histórico de candidaturas e auditoria.

O diagrama de classes está em [diagrama_talentix.mmd](diagrama_talentix.mmd). Ele é
conceitual: os métodos mostram responsabilidades de negócio, que na API viram funções
FastAPI com schemas Pydantic e SQL.

## Frontend

- `css/tokens.css` concentra cores, fontes, raios e sombras; as demais folhas usam essas variáveis.
- `js/config.js` e `js/painel-comum.js` têm as funções compartilhadas; cada página tem o próprio script.
- O site usa só Arial, fonte do sistema: nada de fonte para baixar, então funciona sem internet (por exemplo, no laboratório).
- O service worker guarda só páginas públicas; dados privados nunca vão para o cache.
- Acessibilidade: navegação por teclado, foco visível, alto contraste, texto ampliado e respeito à preferência por menos movimento.
- Redesign de 2026 (aprovado em 08/12/2026), feito em lotes sem mudar rotas nem banco:
  marca d'água e Tix em `css/identidade.css` e `js/ajudante.js`; navegação com menu lateral
  a partir de 768 px e barra de abas embaixo no celular (`montarMenuCelular` em
  `js/painel-comum.js`); perfil em modo de leitura (`js/perfil-secoes.js`); detalhe da vaga e
  edição do administrador em painel lateral no computador. Os testes abrem abas e seções com
  `web-tests/abrir-aba.cjs`.
- Barra de cima dos painéis (a partir de 768 px, `montarTopo` em `js/painel-comum.js`): busca
  (candidato: vagas; administrador: usuários), sino de notificações e menu da pessoa (perfil,
  segurança, acessibilidade, sair). Notificações, desenvolvimento e segurança ficam em "Mais"
  no menu lateral.
- Telas no visual do protótipo (09/12/2026), com os dados que a API já devolve: Início em duas
  colunas, perfil com capa (`js/perfil-capa.js`), abas por situação (`.segmentos`) em
  candidaturas, vagas da empresa e denúncias, mensagens agrupadas por pessoa, agenda por dia
  (`js/central.js`) e visão geral do admin com filas e últimas ações (`/admin/auditoria`).
  `?aba=` abre uma aba pelo endereço. Leituras ganharam só colunas novas no SELECT
  (`LogoEmpresa` em `/candidaturas`; `NomeCandidato` e `NomeEmpresa` em `/agenda`).
- Segunda rodada do visual do protótipo (10/12/2026), em todos os perfis: ícones, selos e
  botões de `js/componentes.js` e `css/componentes.css`; empresa e RH com números, tabela de
  vagas com menu "⋯", lista de candidatos em tabela, agenda com selos, equipe em tabela e
  perfil da empresa com capa e troca de logo (`POST /uploads/logo-empresa/{id}`, rota que já
  existia); administração com selos e logos nas tabelas, denúncias e contato em lista e catálogo
  em duas partes. Leitura nova só no SELECT de `/dashboard/empresa/{id}` (candidaturas novas
  por vaga). O que o protótipo mostrava sem dado real (tempo médio,
  responsável por vaga, vagas salvas) ficou de fora.
- Funções que o backend ainda guarda em dois lugares foram unificadas só na tela (lote 6):
  a aba "Equipe" do painel da empresa reúne quem conduz entrevistas (tabela `Recrutadores`) e
  leva às permissões e convites da central (`Org_Membros`); no processo, a seção "Etapas que o
  candidato vê" (`/candidaturas/{id}/etapas`) fica separada das etapas internas do pipeline
  (ATS). Análise de IA: o candidato usa `/analises-ia` e a empresa, `/inteligencia/analises`, cada
  um num só lugar. Qualquer painel abre uma aba pelo endereço com `?aba=nome`
  (`Talentix.abrirAbaDaUrl`).

## Ambientes, logs e rastreabilidade

A API reconhece três ambientes em `APP_ENV`: `development`, `test` e `production`. Em produção,
`SESSION_COOKIE_SECURE=false` é recusado na inicialização.

Toda requisição recebe um `X-Request-ID`. Um valor enviado pelo cliente só é reutilizado se
tiver formato seguro; senão a API gera um UUID. O mesmo ID aparece nos logs JSON e nos erros
HTTP. Os logs registram método, caminho, status e duração, nunca senhas, cookies, corpos de
requisição ou tokens.
