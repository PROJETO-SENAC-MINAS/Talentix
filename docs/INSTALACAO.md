# Instalação e execução

Há dois caminhos: **sem Docker** (o que roda no computador do SENAC) e **com Docker
Compose** (opcional, para desenvolvimento). Nos dois, nenhuma senha fica no Git: cada
máquina gera o próprio `.env`.

## Sem Docker

Requisitos: Python 3.12, MySQL 8 (o MySQL do WAMP serve) e um navegador.

### 1. Banco de dados

Na raiz do repositório, crie o banco (só em uma instalação nova):

```bash
mysql -u root -p < sql/talentix_db.sql
```

O script cria e usa o banco `talentix`. Crie no MySQL um usuário só para a aplicação, com
permissões `SELECT`, `INSERT`, `UPDATE` e `DELETE` nesse banco (veja
`sql/operations/runtime_privileges.sql`), e use esse usuário no `.env` em vez do root.

### 2. API

```bash
cd python
python -m venv .venv
source .venv/bin/activate          # no Windows: .venv\Scripts\activate
pip install -r requirements-ia.txt
python configure_dev.py
```

No Windows também dá para não ativar o ambiente: use `.venv\Scripts\python.exe -m pip ...`
e o mesmo interpretador nos comandos seguintes.

`configure_dev.py` cria o `python/.env` com chaves aleatórias, sem mostrá-las na tela, e não
sobrescreve um arquivo existente (use `--rotate-keys` para trocar as chaves). Depois, edite
`python/.env` e preencha `DB_USER` e `DB_PASSWORD`.

Ainda dentro de `python/`, aplique as migrations. O `talentix_db.sql` não traz todas as
tabelas novas, então este passo é obrigatório também em instalação nova:

```bash
python migrate.py
```

O `migrate.py` usa o usuário do `.env`, e criar tabelas exige permissão de DDL. Se o `.env`
já usa a conta restrita, rode este comando uma vez com uma conta de administrador do MySQL
(veja [Atualizar um banco existente](#atualizar-um-banco-existente)).

Depois, inicie a API:

```bash
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Site

Em outro terminal, na raiz do repositório:

```bash
python serve_frontend.py
```

Abra `http://127.0.0.1:5500/html/index.html`. A documentação interativa da API fica em
`http://127.0.0.1:8000/docs`. Use sempre o mesmo host definido em `FRONTEND_ORIGIN`:
`localhost` e `127.0.0.1` são origens diferentes para o navegador.

**Visual antigo ou "quebrado" depois de atualizar o código?** O navegador (e extensões como o Live Server) guarda
CSS e JS. Se o HTML novo abrir com o CSS antigo, o cabeçalho, os botões e o 3D saem do lugar. Resolva uma vez com
`Ctrl+Shift+R` (ou F12 → Application → Storage → *Clear site data*). Para não depender disso, todo CSS/JS do site
leva um número de versão (`style.css?v=20261208`). Ao mudar qualquer `.css` ou `.js`, suba a versão de todos de uma vez:

```bash
python scripts/versionar-assets.py            # usa a data de hoje
python scripts/versionar-assets.py --check    # confere se tudo está na mesma versão
```

### 4. Primeiro administrador

```bash
cd python
python create_admin.py --nome "Administrador" --email "seu-email@exemplo.com"
```

A senha é pedida no terminal e nunca fica no código. Empresas e candidatos se cadastram
pela tela de login. Recrutadores criam a própria conta e aguardam o vínculo dado pela empresa.

### 5. Workers (processos em segundo plano)

Cada worker roda em um terminal próprio, dentro de `python/`, com o mesmo ambiente da API:

| Comando | Para que serve |
|---|---|
| `python -m app.worker_ia` | Calcula a compatibilidade candidato × vaga (exige `IA_WORKER_TOKEN`). |
| `python -m app.worker_profissional` | Importa currículos e envia alertas de busca. |
| `python -m app.worker_platform` | Automações, lembretes, e-mails e anonimização. |

Com `--once`, o worker processa uma vez e termina. Sem os workers a API continua
funcionando, mas filas, lembretes e cálculos não avançam. O worker de IA não envia dados
para fora: usa TF-IDF e as habilidades declaradas, e o resultado é um índice explicável,
não uma previsão de contratação.

## Atualizar um banco existente

Faça backup e, dentro de `python/`, rode:

```bash
python migrate.py
```

Use uma conta MySQL com permissão de DDL só para esse comando; depois volte a rodar a API com a
conta restrita. Variáveis do terminal têm prioridade sobre o `.env`, então não é preciso editar
o arquivo. No PowerShell:

```powershell
$env:DB_USER = "root"; $env:DB_PASSWORD = Read-Host "Senha do root do MySQL"
python migrate.py
Remove-Item Env:DB_USER, Env:DB_PASSWORD
```

No Linux ou macOS:

```bash
read -rsp "Senha do root do MySQL: " SENHA_ROOT; echo
DB_USER=root DB_PASSWORD="$SENHA_ROOT" python migrate.py; unset SENHA_ROOT
``` O script aplica apenas as migrations novas, pode ser repetido e não apaga
registros. Antes de alterar a estrutura, ele confere dados conflitantes (como pagamentos
duplicados ou mais de uma assinatura ativa) e para se encontrar algum. **Nunca** reimporte o
`talentix_db.sql` sobre um banco em uso.

### Como as migrations funcionam

`migrate.py` encontra `sql/migrations/NNN_nome.sql`, aplica em ordem, guarda o SHA-256 de cada
arquivo e só marca sucesso no fim. Um arquivo já aplicado não pode ser alterado: qualquer
mudança vira uma migration nova. O script usa um lock do MySQL para que duas execuções não
rodem juntas. Como DDL no MySQL não tem rollback, cada migration precisa ser idempotente
(pode rodar de novo sem erro). Não use `DELIMITER`, `SOURCE` nem `USE` dentro delas.

## Com Docker Compose

Requisitos: Docker com Compose v2. Na raiz, uma única vez:

```bash
python python/configure_dev.py
cp .env.example .env               # no PowerShell: Copy-Item .env.example .env
```

No `.env` **da raiz**, preencha `MYSQL_ROOT_PASSWORD` e `MYSQL_APP_PASSWORD` com senhas novas
e diferentes. Para criar as contas de demonstração, defina `SEED_DEMO=true` e
`DEMO_PASSWORD` (12 caracteres ou mais). Depois:

```bash
docker compose up --build --wait
```

A sequência é: banco saudável → migrations → conta da API só com SELECT/INSERT/UPDATE/DELETE
→ seed opcional → API → site. Se o bootstrap falhar, a API não sobe. O MySQL não publica porta
no computador; API e site escutam só em localhost. Abra `http://127.0.0.1:5500/html/index.html`.

Contas de demonstração (senha definida em `DEMO_PASSWORD`): `candidato@demo.talentix.com`,
`empresa@demo.talentix.com` e `admin@demo.talentix.com`. O seed não duplica usuários, não troca
senhas e é bloqueado em produção.

Para atualizar, pare com `docker compose down` (**sem** `--volumes`, que apagaria o banco) e rode
`docker compose up --build --wait` de novo. Este Compose é de desenvolvimento, não de produção.

## Integrações opcionais

- **E-mail (SMTP):** preencha as variáveis `SMTP_*` no `python/.env`. Sem SMTP, as
  notificações continuam no site, mas a recuperação de senha não envia e-mail.
- **Notificações push:** rode `python configure_push.py` dentro de `python/`, revise
  `VAPID_SUBJECT` e reinicie a API e o worker. A ativação é feita pelo usuário na Central e
  exige HTTPS ou localhost.
- **Pagamentos:** são apenas registros internos; não há checkout nem cobrança real.
- **Endereço público:** `PUBLIC_SITE_URL` é a URL pública da API (páginas de vaga e sitemap);
  a primeira origem de `FRONTEND_ORIGIN` é usada nos links de login.

## Ambientes

`APP_ENV` aceita `development`, `test` ou `production`. Em produção a API exige cookie seguro.
Cada requisição recebe um `X-Request-ID`, que aparece nos logs JSON e nas respostas de erro,
para encontrar uma falha sem expor dados sensíveis.
