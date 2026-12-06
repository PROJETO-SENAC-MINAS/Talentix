# Segurança: controles e limites

Este documento explica **como** o Talentix protege os dados. A política para relatar uma
falha está em [SECURITY.md](../SECURITY.md).

## Regras que todo código do projeto segue

- **Senhas:** sempre com hash bcrypt; nunca reversíveis nem em texto puro.
- **Segredos:** só no `.env` local ou em variáveis de ambiente. Nada de tokens, cookies,
  senhas, currículos ou dados pessoais em logs ou no Git.
- **Isolamento de dados:** o MySQL não tem RLS (Row Level Security), então o isolamento é
  feito por autorização central na API, consultas sempre filtradas pelo dono dos dados e uma
  conta de banco com privilégio mínimo. Os testes cobrem usuário A × B, empresa A × B, IDOR e
  ações administrativas.
- **Entradas:** validação no frontend e no backend, schemas com limites, SQL parametrizado e
  saída escapada. Isso evita mass assignment, SQL injection, XSS, command injection e path traversal.
- **Uploads:** conferência do tipo real, extensão, tamanho e conteúdo; arquivos privados sem cache público.
- **Abuso:** limite de requisições geral e limites mais rígidos em login, uploads, IA e comunicação.
- **Navegador:** CSRF nas mutações com cookie, origem validada, CORS sem curinga, cookies
  `HttpOnly`/`SameSite` (e `Secure` em produção), CSP, `nosniff`, política de referrer e proibição de frames.
- **Chamadas externas:** bloqueio de SSRF (loopback, redes privadas, metadata e redirects perigosos).
- **Privacidade:** dados usados só para a finalidade, consentimento registrado, acesso
  administrativo auditado e dados de teste sempre fictícios.

## Sessões, arquivos e integrações

- Cookies usam `HttpOnly` e `SameSite=Lax`. `SESSION_COOKIE_SECURE` é `true` por padrão; o
  configurador de desenvolvimento define `false` só para o ambiente HTTP local. Em produção,
  use HTTPS e mantenha `true` (a API recusa iniciar em produção com `false`).
- Trocar a senha invalida as sessões anteriores.
- Candidaturas, análises e entrevistas ficam limitadas ao candidato, à empresa dona da vaga
  ou ao administrador, conforme a operação.
- Fotos e logos têm rota pública. Currículos não: `/uploads/curriculos/{arquivo}` exige
  sessão e só libera o dono, um administrador ou a empresa que recebeu aquele currículo em uma
  candidatura. A empresa não acessa o acervo inteiro do candidato.
- A candidatura só aceita um currículo que pertence ao próprio candidato.
- As rotas do worker de IA exigem o cabeçalho `X-IA-Worker-Token` (`IA_WORKER_TOKEN`).
- A confirmação de pagamento exige `X-Payment-Webhook-Token` (`PAYMENT_WEBHOOK_TOKEN`).
  Os tokens de IA, pagamento e sessão são diferentes entre si. Com o token vazio, a integração
  fica desligada (`503`); com token errado, a resposta é `401`.
- Só o administrador cria ou renova assinaturas; a empresa não consegue se dar um plano ativo.
- Vagas em rascunho são privadas e o salário confidencial nunca aparece em respostas públicas.

## Credenciais expostas no passado

Versões antigas do repositório tiveram um `.env` com credenciais. Ele foi removido, mas um
commit novo **não apaga o histórico** nem outras branches, então os valores antigos são
considerados comprometidos:

1. A senha SMTP antiga foi revogada no provedor; nunca reutilize a senha publicada.
2. Instalações que usaram aquele `.env` devem rodar `python configure_dev.py --rotate-keys`
   dentro de `python/`, que troca `SECRET_KEY`, `IA_WORKER_TOKEN` e `PAYMENT_WEBHOOK_TOKEN`
   (isso invalida sessões e links de recuperação antigos).
3. Limpar o histórico do Git exige combinar com toda a equipe, porque reescreve as branches de todos.

A API recusa chaves de sessão com menos de 64 caracteres; a chave antiga não atende a isso.

## Verificações automáticas

| Verificação | Onde | O que faz |
|---|---|---|
| Testes de segurança | `python/tests/test_security*.py` e suítes MySQL | Isolamento, CSRF, sessões, permissões, concorrência |
| Bandit | `python/check_sast.py` | Análise estática; cada alerta precisa de revisão registrada em `security/bandit-reviewed.json` |
| `pip-audit` / `npm audit` | CI | Vulnerabilidades conhecidas nas dependências |
| Arquivos privados | CI | Falha se `.env`, uploads ou caches forem versionados |
| Dependabot | GitHub | Alertas e pull requests de atualização de segurança |
| CodeQL | GitHub | Análise de código Python e JavaScript |
| Secret scanning | GitHub | Bloqueia o push de senhas e tokens conhecidos |

O Bandit roda em `python/app`. Os alertas aceitos são do tipo B608 (SQL montado com nomes
de coluna vindos de mapas fixos e valores sempre parametrizados). Cada aceite guarda o motivo,
a linha e o SHA-256 do arquivo, então qualquer mudança no arquivo exige uma nova revisão.

## Riscos cobertos

| Risco | Controle |
|---|---|
| IDOR entre pessoas e empresas | Regras de acesso compartilhadas, sessão revalidada e testes A/B em SQLite e MySQL |
| Escalada de privilégio | Papéis lidos do banco, revogação imediata, último owner da empresa protegido |
| CSRF e sessões | Cookie `HttpOnly`/`SameSite`, token CSRF e origem nas mutações, revogação persistida |
| SQL injection | Valores parametrizados e nomes de coluna vindos de mapas fixos |
| XSS e injeção em exportações | HTML escapado; CSV neutraliza fórmulas; PDF escapa texto |
| SSRF | Push só para provedores de navegador, HTTPS, DNS público e sem redirects |
| Upload e leitura privada | PDF validado, armazenamento separado e autorização por processo |
| Concorrência | Transações, locks, versões e chaves de repetição |
| Vazamento por cache ou log | API com `no-store`; service worker só guarda páginas públicas; logs sem segredos |
| IA tomando decisões | Cálculo local e informativo; nada é publicado, aprovado ou reprovado automaticamente |

## Limites conhecidos

- O limite de requisições é por processo; várias réplicas precisariam de um limite compartilhado.
- A entrega de e-mail e push é "pelo menos uma vez": uma falha no meio pode repetir um aviso.
- SMTP e push reais, backup e restauração, carga, HTTPS e domínio próprio ainda precisam de homologação.
- Acessibilidade, privacidade e retenção ainda precisam de revisão humana.
- Texto livre (como o resumo do perfil) pode conter dados pessoais digitados pelo usuário.
- Testes automáticos não substituem um pentest independente.

A revisão completa de outubro de 2026 está em
[historico/revisao-seguranca-2026-10.md](historico/revisao-seguranca-2026-10.md).
