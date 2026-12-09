# Testes

O Talentix tem três camadas de teste. A primeira roda em segundos e não precisa de
banco; as outras duas usam um MySQL 8 de verdade e um navegador. Todas rodam no CI
**Testes e segurança** (`.github/workflows/security-checks.yml`) a cada push.

| Camada | Onde fica | Precisa de | O que garante |
|---|---|---|---|
| Testes rápidos da API | `python/tests/test_*.py` | Só Python | Regras de segurança, permissões e regras de negócio em um banco SQLite isolado. |
| API contra MySQL real | `python/tests/mysql/` | MySQL 8 descartável e a API rodando | Cada operação da API com o banco de verdade: transações, rollback, concorrência e migrations. |
| Navegador | `web-tests/` | Node 24, Chromium, API e site rodando | Telas, teclado, acessibilidade (Axe) e o fluxo completo com os quatro perfis. |

## 1. Testes rápidos (pytest)

```bash
cd python
pip install -r requirements-dev.txt
python -m pytest tests -q
```

O `conftest.py` cria um banco SQLite em memória e sessões reais. Nenhum teste rápido
toca no seu banco MySQL. Arquivos principais:

| Arquivo | Assunto |
|---|---|
| `test_security.py` | Login, CSRF, IDOR (acessar dado de outra pessoa) e isolamento entre empresas. |
| `test_security_accounts.py` | Sessões, verificação em duas etapas e troca de senha. |
| `test_site_fixes.py` | Correções de dezembro: ATS × status, perguntas de triagem, histórico e cancelamento. |
| `test_ats.py` | ATS: avaliação cega, consentimento e isolamento por empresa. |
| `test_platform.py` | Central, permissões da equipe e páginas públicas. |
| `test_perfil_curriculo.py` | Perfil profissional, completude e importação de currículo. |
| `test_matching.py`, `test_resume_parser.py` | Cálculo de compatibilidade e leitura de currículos. |
| `test_email_templates.py`, `test_push.py` | E-mails sem HTML do usuário e push sem SSRF. |
| `test_migration_discovery.py` | Ordem e validação das migrations. |

## 2. Análise estática e dependências

```bash
python python/check_sast.py                        # Bandit
python -m pip_audit -r python/requirements-dev.txt # vulnerabilidades no Python
npm audit --prefix web-tests --audit-level=low     # vulnerabilidades no Node
```

O `check_sast.py` roda o Bandit e compara com `security/bandit-reviewed.json`, a lista
de alertas que já foram revisados à mão e têm justificativa. Um alerta novo, ou uma
mudança em código já revisado, faz o CI falhar até alguém revisar de novo.

## 3. API contra MySQL real

Estes scripts **criam e alteram muitos dados**. Use somente um banco descartável, nunca
o banco do WAMP nem um banco com dados de verdade. Por segurança eles se recusam a rodar
sem `TALENTIX_ISOLATED_TESTS=1` e com um banco cujo nome não comece por `talentix_test`.

```bash
cd python
export CI=true TALENTIX_ISOLATED_TESTS=1   # e as variáveis DB_* do banco descartável
python tests/mysql/prepare_ci.py   # instala o banco vazio e aplica as migrations
python -m uvicorn app.main:app --port 8000 &
python tests/mysql/run_scenarios.py
python tests/mysql/run_regressions.py
python tests/mysql/run_perfil_curriculo.py
python tests/mysql/run_ats.py
python tests/mysql/run_platform.py
```

As variáveis completas estão no job "MySQL real, navegador e dependências" do workflow.
`run_scenarios.py` exige banco vazio. Os resultados vão para `test-results/`, que o Git
ignora.

## 4. Navegador (Playwright + Axe)

```bash
npm ci --prefix web-tests --ignore-scripts
(cd web-tests && npx playwright install chromium)
python serve_frontend.py &          # site em http://127.0.0.1:5500
npm run check --prefix web-tests    # diagrama, arquivos e acessibilidade das páginas públicas
npm test --prefix web-tests         # painéis, ATS e o fluxo completo
```

| Script | O que verifica |
|---|---|
| `validate.mjs` | Diagrama Mermaid válido, IDs únicos e nenhum arquivo referenciado faltando. |
| `accessibility.mjs` | Axe nas páginas públicas em desktop, celular e zoom de 200%. |
| `profile-import.cjs` | Perfil e importação de currículo em quatro larguras de tela. |
| `dashboard-layout.cjs` | Todos os painéis, abas e diálogos, inclusive no celular. |
| `ats-layout.cjs` | ATS: teclado, arrastar cartões, avaliação cega e comparação. |
| `flow.cjs` | Fluxo da apresentação com candidato, empresa, recrutador e administrador. |
| `ats-e2e.cjs`, `platform-e2e.cjs` | ATS e Central de ponta a ponta com API e MySQL reais. |
| `abrir-aba.cjs` | Função usada pelos testes para abrir qualquer aba: no celular, abre "Mais" antes quando a aba não está na barra de baixo. |

`npm test` precisa da API ligada a um banco descartável. O `flow.cjs` usa a conta de
administrador do CI; em outro banco, informe `TEST_ADMIN_EMAIL` e `TEST_ADMIN_PASSWORD`
e cadastre pelo menos um idioma no catálogo antes de rodar.

Qualquer violação WCAG 2.2 nível A ou AA encontrada pelo Axe faz o teste falhar. Regras
de contraste e de tamanho de área clicável não são desligadas. O Axe não substitui a
revisão humana: leitor de tela (NVDA ou VoiceOver), textos alternativos e zoom real do
navegador continuam sendo conferidos à mão.

## O CI "Testes e segurança"

| Job | O que faz |
|---|---|
| Instalação do zero com Docker Compose | Sobe tudo com `docker compose`, confere migrations, privilégio mínimo da conta da API, login dos perfis de demonstração e repete a instalação para garantir que nada se duplica. |
| Testes rápidos e análise estática | Recusa segredos, uploads e caches versionados, compila o Python, roda o Bandit e o pytest. |
| MySQL real, navegador e dependências | Roda as suítes MySQL e de navegador e audita as dependências Python e Node. |
| CodeQL (`codeql.yml`) | Análise de segurança do código Python e JavaScript feita pelo GitHub. |

As senhas que aparecem no workflow são fictícias e servem só para os serviços
descartáveis criados durante a execução.

## Quando uma tarefa está pronta

Uma mudança só é considerada pronta quando:

1. O fluxo funciona de ponta a ponta para o perfil envolvido.
2. A API confere permissão e empresa, e existe teste mostrando que outro usuário não
   consegue acessar.
3. Os dados são validados no navegador e na API, com mensagens de erro claras.
4. Mudanças no banco vêm em uma migration nova (nunca editando uma já aplicada).
5. A tela tem estados de carregando, vazio, erro e sucesso, funciona pelo teclado, tem
   foco visível e passa no Axe no desktop e no celular.
6. pytest, Bandit e a auditoria de dependências passam, e o CI fica verde.

Nunca desligue um teste ou uma checagem de segurança para deixar o CI verde.
