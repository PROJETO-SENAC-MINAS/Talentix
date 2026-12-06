# Talentix

Plataforma full stack de recrutamento com HTML, CSS, JavaScript, FastAPI e MySQL 8.
A API inclui cadastro, autenticação, perfis, currículos, vagas, candidaturas,
entrevistas, mensagens, painéis por papel, contatos persistidos, compatibilidade local
e endpoints protegidos para serviços de IA e pagamentos.

## Segurança e credenciais anteriormente expostas

O `.env` e os currículos de demonstração foram removidos da versão atual desta
branch. Uma remoção em um commit **não apaga versões anteriores nem outras
branches**. Os valores antigos devem ser considerados comprometidos.

Antes de executar uma instalação que usava esse `.env`:

1. Revogue a senha de aplicativo SMTP na conta do provedor de e-mail e gere outra.
2. Execute `python configure_dev.py --rotate-keys`, dentro de `python/`, para
   substituir `SECRET_KEY`, `IA_WORKER_TOKEN` e `PAYMENT_WEBHOOK_TOKEN` no `.env`
   local. Isso invalida cookies e links de recuperação assinados com a chave antiga.
3. Configure a senha SMTP nova no `.env` local; não reutilize a senha publicada.
4. Para remover os arquivos do histórico de todo o repositório, coordene com os
   mantenedores uma limpeza de histórico e dos demais branches. Esta correção
   preserva o histórico compartilhado e trabalha somente na branch solicitada.

Nunca versione `.env`, credenciais, currículos de pessoas reais ou arquivos de
upload. O único arquivo de configuração distribuído é `python/.env.example`,
com os campos secretos vazios. `configure_dev.py` gera chaves aleatórias distintas,
sem exibi-las no terminal. A API recusa uma chave de sessão com menos de 64
caracteres; a chave antiga publicada não atende a esse requisito.

## Executar localmente

Requisitos: Python 3.12, MySQL 8 e um servidor HTTP para o frontend.

Na raiz do repositório, importe o banco:

```bash
mysql -u root -p < sql/talentix_db.sql
```

O script cria e usa o banco `talentix`. Crie no MySQL um usuário exclusivo para a
aplicação, com permissões `SELECT`, `INSERT`, `UPDATE` e `DELETE` nesse banco;
informe seu usuário e sua senha no `.env` em vez de usar a conta root.

Prepare a API:

```bash
cd python
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-ia.txt
python configure_dev.py
```

No Windows, não é preciso ativar scripts do PowerShell: use `.venv\Scripts\python.exe -m pip install -r requirements-ia.txt` e o mesmo interpretador para os comandos seguintes.
Edite `python/.env` para preencher `DB_USER` e `DB_PASSWORD`. O configurador não
sobrescreve um arquivo existente sem `--rotate-keys`.

Ainda dentro de `python/`, inicie a API:

```bash
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Em outro terminal, na raiz do repositório:

```bash
python serve_frontend.py
```

Abra `http://127.0.0.1:5500/html/index.html`. A documentação interativa da API fica
em `http://127.0.0.1:8000/docs`. Use o mesmo host definido em `FRONTEND_ORIGIN`;
`localhost` e `127.0.0.1` são origens diferentes.

## Sessões, arquivos e integrações

- Cookies usam `HttpOnly` e `SameSite=Lax`. `SESSION_COOKIE_SECURE` é `true` por
  padrão. Em produção, use HTTPS e mantenha esse valor. O configurador de
  desenvolvimento define `false` somente para o ambiente HTTP local.
  Em configurações locais antigas que não possuem esse campo, acrescente
  `SESSION_COOKIE_SECURE=false` se estiver usando HTTP, depois de rotacionar as chaves.
- Candidaturas, análises e entrevistas são limitadas ao candidato responsável,
  à empresa dona da vaga ou ao administrador, conforme a operação.
- Fotos e logos possuem rotas públicas. Currículos não possuem rota estática:
  `/uploads/curriculos/{arquivo}` exige sessão e só permite o dono, um
  administrador ou a empresa à qual o arquivo foi anexado em uma candidatura.
  Uma empresa não tem acesso a todo o acervo de currículos de um candidato.
- A criação de uma candidatura valida que o currículo anexado pertence ao candidato.
- Todas as rotas de processamento/falha de IA exigem o cabeçalho
  `X-IA-Worker-Token`, correspondente a `IA_WORKER_TOKEN`.
- A confirmação de pagamentos exige `X-Payment-Webhook-Token`, correspondente a
  `PAYMENT_WEBHOOK_TOKEN`. Os tokens de IA, pagamento e sessão devem ser distintos
  e enviados somente por serviços confiáveis, através de HTTPS.
- Uma integração com token vazio permanece desativada (`503`). Um token ausente
  ou incorreto em uma integração configurada retorna `401`. Cookies de usuários
  não substituem esses tokens.
- A criação e a renovação manual de assinaturas são exclusivas do administrador;
  uma empresa não pode atribuir a si própria uma assinatura ativa.

## Atualizar um banco existente

Faça um backup e, dentro de `python/`, execute `python migrate.py` com uma conta
MySQL autorizada a executar DDL. O script consulta a configuração local e aplica
somente as alterações incrementais. Depois, volte a executar a API com o usuário
restrito a `SELECT`, `INSERT`, `UPDATE` e `DELETE`.

A migração pode ser repetida e não apaga registros de negócio. Ela verifica
transações de pagamento duplicadas, avaliações repetidas e múltiplas assinaturas
ativas antes de executar DDL. Se encontrar um conflito, interrompe a atualização
para revisão dos dados. O SQL de instalação deve ser usado somente em banco novo;
reimportá-lo sobre uma instalação existente não substitui uma migração.

## Administrador e worker de compatibilidade

Crie o primeiro administrador local, informando a senha de forma interativa:

```bash
cd python
python create_admin.py --nome "Administrador" --email "seu-email@exemplo.com"
```

Com `requirements-ia.txt` instalado e `IA_WORKER_TOKEN` configurado, execute em
outro terminal dentro de `python/`:

```bash
python -m app.worker_ia
```

Para processar a fila existente e sair, use `python -m app.worker_ia --once`.
O worker usa o mesmo banco, não envia dados a serviços externos e não precisa de
chave de provedor de IA. O modelo TF-IDF e as habilidades fornecem um índice
explicável; não são uma previsão de contratação. A metodologia e o roteiro estão
em [TALENTIX.md — fluxo inicial](TALENTIX.md#fluxo-inicial).

As empresas e os candidatos fazem cadastro na interface. Recrutadores têm uma
conta própria e aguardam o vínculo concedido no painel da empresa. Os painéis
validam o papel na API; a autorização nunca depende apenas do redirecionamento.
Mudança de senha invalida sessões anteriores. Vagas em rascunho são privadas,
e o salário confidencial não aparece na resposta pública da API.

## Testes

```bash
cd python
pip install -r requirements-dev.txt
python -m pytest tests -q
```

A suíte rápida verifica segurança HTTP em SQLite isolado e propriedades do índice
de compatibilidade. Os testes completos usam MySQL 8 com isolamento padrão e
Chromium, incluindo falha no segundo INSERT do cadastro, rollback, concorrência,
revogação, migração de esquema anterior e worker real.

O workflow `.github/workflows/security-checks.yml` executa essas suítes, o roteiro
no navegador, a validação Mermaid/HTML, `pip-audit` e `npm audit`. Também impede que
configurações privadas, caches ou uploads sejam versionados. Os dados e as senhas
do CI são fictícios e exclusivos de serviços descartáveis.

Para verificar os arquivos e o diagrama localmente (Node 24):

```bash
npm ci --prefix web-tests --ignore-scripts
npm run check --prefix web-tests
```

Os scripts `python/tests/mysql/run_scenarios.py`, `run_regressions.py` e
`web-tests/flow.cjs` são destinados **somente a banco descartável de testes**.
Exigem `TALENTIX_ISOLATED_TESTS=1`, variáveis de conexão e uma API de teste em
execução. A preparação reproduzível completa está no workflow; não execute esses
scripts no banco pessoal ou compartilhado. `run_scenarios.py` exige banco vazio e
não o apaga. Os resultados ficam em `test-results/`, fora do controle de versão.
No `flow.cjs`, `TEST_PYTHON` aponta o Python com as dependências da API e
`TEST_ADMIN_EMAIL`/`TEST_ADMIN_PASSWORD` permitem usar o administrador criado no
banco descartável (o padrão é a conta de auditoria do CI).

## Serviços externos

O contato é gravado no banco e aparece para o administrador. As notificações são
persistidas junto à operação; SMTP ocorre após o commit. Para entrega de e-mail,
habilite e configure SMTP com credenciais atuais no seu `.env`.

Os pagamentos continuam sendo registros internos: não há checkout nem estorno
financeiro real. Uma integração com um provedor deve validar assinatura de webhook,
valor, identidade da transação e executar a movimentação financeira. Os testes de
callback usam tokens isolados e não movimentam dinheiro.


## Execução com Docker Compose

Updates 4–6 (perfil profissional, currículo inteligente e busca profissional):
consulte [o contrato das APIs e a atualização segura](TALENTIX.md#historico-novembro).
O Compose inicia os workers profissional, IA e plataforma e aplica as migrations pendentes, incluindo a 007, sem apagar os dados existentes.

O ambiente local usa Docker Compose v2 com MySQL 8.4, bootstrap, FastAPI e frontend.
Na raiz, faça a configuração inicial uma única vez:

```bash
python python/configure_dev.py
cp .env.example .env
```

No PowerShell, use `Copy-Item .env.example .env`. Se `python/.env` já existe,
preserve-o e pule `configure_dev.py`. Preencha no `.env` **da raiz**
`MYSQL_ROOT_PASSWORD` e `MYSQL_APP_PASSWORD` com senhas diferentes e novas.
Para criar as três contas de apresentação, defina também `SEED_DEMO=true` e
`DEMO_PASSWORD` com pelo menos 12 caracteres. Não versione nenhum `.env`.
Depois execute:

```bash
docker compose up --build --wait
```

A sequência automática é: banco saudável → migrations → conta de runtime com
somente SELECT/INSERT/UPDATE/DELETE → seed opcional → API saudável → frontend.
Qualquer falha do bootstrap impede o início da API. A conta administrativa do
banco só entra no serviço de bootstrap; não é repassada à API.
O MySQL não publica porta no host. API e frontend escutam somente em localhost.
O frontend usa `serve_frontend.py`, com allowlist de páginas, estilos, scripts, ícones e imagens de documentação. Não expõe `.env`, SQL, código Python, documentação interna ou Git.
Abra `http://127.0.0.1:5500/html/index.html`; API em `http://127.0.0.1:8000`.

Contas fictícias (senha definida em `DEMO_PASSWORD`):

- `candidato@demo.talentix.com`
- `empresa@demo.talentix.com`
- `admin@demo.talentix.com`

O seed não redefine senhas nem duplica usuários ao repetir. Ele recusa colisões
com contas não pertencentes ao demo e é bloqueado em produção. Sem seed, deixe
`SEED_DEMO=false`. Para atualizar uma instalação Compose existente, preserve o
volume e a senha root original, pare os serviços com `docker compose down`
(**sem `--volumes`**) e execute novamente `docker compose up --build --wait`.
Não use este Compose de desenvolvimento como configuração de produção.

### Contrato das migrations

`migrate.py` descobre `sql/migrations/NNN_nome.sql`, ordena pela versão, registra
checksum SHA-256 e só grava sucesso após concluir o arquivo. As versões 001/002
mantêm os adaptadores legados para compatibilidade com bancos existentes; 003/004
e futuras versões entram automaticamente. Alterações em arquivos já registrados
são rejeitadas: crie uma nova versão. O runner usa lock MySQL para serializar DDL.
Arquivos SQL devem ser idempotentes para retomada após falha; DDL no MySQL faz
commit implícito e não pode ser desfeito por rollback. Não use comandos do cliente
`DELIMITER`/`SOURCE` nem `USE` para trocar de banco nas migrations.

A 003 agora mantém as responsabilidades de DBA fora da fila automática e remove
a promoção implícita por e-mail. O bootstrap aplica privilégios reais à conta
runtime; instalações manuais usam `sql/operations/runtime_privileges.sql` com DBA.
Administradores são criados explicitamente via `create_admin.py` ou seed demo.
Faça backup do seu banco WAMP antes de aplicar migrations como DBA; o Compose
usa volume próprio e não altera esse banco local.

### Evidências de acessibilidade

`npm run check --prefix web-tests` executa verificações estáticas e Axe/Playwright
nas páginas públicas em desktop, mobile e viewport equivalente ao reflow em 200%.
`npm test --prefix web-tests` acrescenta painéis autenticados, abas e diálogos com
dados reais do ambiente isolado. Violações A/AA até WCAG 2.2 e boas práticas falham
o CI. Os artefatos incluem regras aprovadas, violações e itens `incomplete` para
revisão humana. Regras de contraste e áreas clicáveis não são desativadas.
Auditoria automática não certifica conformidade integral: leitura com NVDA/VoiceOver,
qualidade dos textos alternativos e zoom real do navegador requerem revisão manual.

## Ambientes, logs e rastreabilidade

`APP_ENV` aceita `development`, `test` ou `production`. Em produção a API
exige cookie seguro. Cada requisição recebe um `X-Request-ID`, também incluído
nos logs JSON da API e nas respostas de erro, permitindo correlacionar falhas sem
expor dados sensíveis.

### ATS de dezembro

Pipeline por vaga, scorecards com avaliação cega e Talent CRM por empresa.
Acesse **ATS / Banco de talentos** nos painéis de empresa, recrutador e administrador.
Instalação, funcionamento e controles: [TALENTIX.md — histórico de dezembro](TALENTIX.md#historico-dezembro).


## Central integrada e plataforma

Nos painéis, abra **Central integrada** (`html/central.html`). O contexto empresarial
é selecionável para contas com vários vínculos e é sempre revalidado na API.
A migration `007_integrated_platform.sql` acrescenta equipes, agenda, preferências,
comunicação, automações, publicação, IA explicável e privacidade; 001–006 foram preservadas.

- Agenda manual com fuso IANA, duração, conflitos e reagendamento/cancelamento com versão.
- Conversas por processo, PDFs privados, modelos e lotes autorizados com consentimento.
- Regras determinísticas de mudança de etapa/inatividade, tarefas e lembretes; nenhuma decisão automática de seleção.
- Orientações locais V2 com fatores, lacunas, histórico e perguntas para entrevistas. TF-IDF e aliases; sem modelo generativo/embeddings treinados.
- Publicação explícita de empresa/vaga em `/p/empresa/{slug}` e `/p/vaga/{slug}`, SEO, sitemap, expiração e moderação de avaliações.
- Analytics por coorte, exportações CSV/PDF, equipes Owner/RH Admin/Recrutador/Hiring Manager/Entrevistador e trilha de auditoria.
- Exportação de dados próprios, consentimentos, exclusão cancelável e anonimização pelo worker.
- Aplicativo instalável com tela offline pública; push opcional, sem conteúdo privado no aviso externo.

Inicie mais este processo dentro de `python/`, usando o mesmo ambiente da API:

```bash
python -m app.worker_platform
```

`--once` executa um ciclo e retorna erro se houver falha. Sem o worker, a API continua
atendendo, mas filas, lembretes, anonimização e retenção não avançam. E-mail exige SMTP
ativo, endereço confirmado e preferência habilitada. Entrega externa SMTP/push não
foi homologada com provedores reais nesta entrega.

Para push opcional, execute `python configure_push.py` dentro de `python/`, revise
`VAPID_SUBJECT` com o contato do responsável e reinicie API/worker. A chave privada
permanece no `.env`. A ativação ocorre por ação do usuário na Central e requer HTTPS
ou localhost. Desativar na Central interrompe as inscrições de toda a conta.
Configure `PUBLIC_SITE_URL` com a URL pública da API; a primeira origem de
`FRONTEND_ORIGIN` é usada para links de login. O servidor estático incluído é para
localhost/demonstração; produção precisa de HTTPS e CSP compatível com seus domínios.

Contratos, operação e ensaio: [plataforma integrada](TALENTIX.md#plataforma-integrada).
Evidências e pendências por update: [agenda oficial](TALENTIX.md#estado-roadmap).
Revisão de segurança: [controles e limites](TALENTIX.md#revisao-seguranca).
As instruções para agentes estão somente em [TALENTIX.md](TALENTIX.md).

## Melhorias de site de dezembro de 2026

Correções e ideias da análise de UX de 06/12/2026, aplicadas em lotes na branch `arthur`.

- **ATS e status sincronizados:** mover o candidato no pipeline atualiza o status da
  candidatura (Triagem → 3, Entrevista RH/técnica/Proposta → 4, Contratado → 5) e mudar
  o status pelo painel move o cartão para a etapa correspondente.
- **Administração:** "Excluir" usuário/empresa passou a arquivar (mantém o histórico);
  aba própria de Usuários com filtros e paginação; evolução semanal de cadastros e
  candidaturas na tela de Início.
- **Telas de Início** para candidato, empresa, recrutador e administrador
  (`/dashboard/inicio/candidato`, `/dashboard/inicio/empresa/{id}`, `/dashboard/admin/semanal`),
  com primeiros passos da empresa e relatório CSV/PDF por vaga.
- **Vagas para o candidato:** salário ("a combinar" quando vazio), data de publicação,
  compatibilidade explicada habilidade por habilidade (campo `Atende` em `/vagas/busca`),
  filtros principais sempre visíveis e detalhe da vaga completo.
- **Minhas candidaturas:** linha do tempo Enviada → Em análise → Triagem → Entrevista →
  resultado e botão "Adicionar à agenda" (arquivo `.ics` gerado no navegador).
- **Perguntas de triagem:** a empresa define até 5 perguntas (sim/não ou resposta curta);
  o candidato responde ao se candidatar e a empresa vê as respostas no processo e na
  comparação do ATS. Depois da primeira resposta, as perguntas da vaga ficam fixas.
- **ATS:** quadro horizontal, cartões enxutos com dias na etapa, abertura direta da vaga
  e comparação lado a lado de 2 ou 3 candidatos.
- **Retorno ao candidato recusado:** ao marcar "Recusada", a conversa abre com uma
  mensagem pronta e respeitosa, que a empresa revisa antes de enviar.
- **Páginas públicas:** vitrine `/p/vagas`, números reais (`/publico/numeros`) na home e
  no login no lugar dos números fictícios, seção "Sobre o projeto" no lugar dos
  depoimentos e Open Graph completo nas páginas de vaga.
- **Identidade visual:** `css/tokens.css` único, fontes Fraunces e Inter servidas de
  `fonts/` (funcionam sem internet), favicon, ícones SVG no menu, cores fixas por status,
  menu compacto no celular e modo escuro com cores de status próprias.

Migrations novas: `008_idiomas_padrao.sql` (catálogo inicial de idiomas) e
`009_perguntas_triagem.sql` (tabelas `Vaga_Perguntas` e `Candidatura_Respostas`) e
`010_historico_status_candidatura.sql` (tabela `Candidatura_Status_Historico`).
Em um banco existente, rode `python migrate.py` dentro de `python/`.

Segunda rodada (também de dezembro de 2026):

- **Linha do tempo com datas:** cada passo da candidatura mostra o dia em que aconteceu.
  As mudanças de status ficam em `Candidatura_Status_Historico` (migration 010); para
  candidaturas antigas só a data de envio é conhecida.
- **Cancelar candidatura:** o candidato desiste pela própria lista (enquanto o processo
  está em andamento), com confirmação; a empresa recebe uma notificação.
- **Logo da empresa** nos cards e no detalhe da vaga, ou a inicial do nome quando não há logo.
- **Admin:** "Desativar acesso" fica no menu "⋯" de cada linha e pede confirmação; no
  celular as tabelas viram cartões.
- **Envio de arquivos:** além do botão, dá para arrastar o arquivo para a caixa.
