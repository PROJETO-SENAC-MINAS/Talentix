# Política de segurança

O Talentix é o Projeto Integrador do curso Técnico em Desenvolvimento de Sistemas do
SENAC-MG. Ele lida com dados pessoais de candidatos (currículos, contatos, histórico
profissional), por isso a segurança faz parte de cada entrega.

## Versões com suporte

| Versão | Suporte |
|---|---|
| Branch `arthur` (desenvolvimento atual) | Recebe correções de segurança |
| Branch `main` (branch padrão) | Recebe as correções quando a `arthur` é integrada a ela |
| Branches antigas da equipe (`kaua`, `zack`, `nattaí`) | Sem suporte: são registros históricos |

## Como relatar uma vulnerabilidade

**Não abra uma issue pública** para relatar uma falha de segurança.

1. Na aba **Security** deste repositório, clique em **Report a vulnerability**
   (relato privado de vulnerabilidade do GitHub).
2. Descreva o problema, os passos para reproduzir, o impacto esperado e, se possível,
   uma sugestão de correção.
3. Não inclua dados pessoais reais. Use contas e dados fictícios nos testes.

A equipe confirma o recebimento pelo próprio relato, avalia o impacto e combina com
você quando a correção e o aviso público serão feitos.

## Testes de segurança permitidos

- Use somente uma instalação local ou de testes. Não teste contra instalações de outras pessoas.
- Não acesse, altere nem apague dados que não sejam seus.
- Não faça testes de negação de serviço nem envie spam pelos formulários.

## O que o projeto já protege

- Senhas com hash bcrypt; sessões assinadas, registradas no servidor e revogáveis.
- Proteção contra CSRF nas operações com cookie, CORS restrito e cookies `HttpOnly`.
- Autorização central na API: cada pessoa e cada empresa só acessa os próprios dados
  (testado contra IDOR entre usuários e entre empresas).
- SQL sempre parametrizado e conta do banco com privilégio mínimo.
- Upload com verificação do tipo real do arquivo; currículos só pela API, com permissão.
- Proteção contra SSRF, limite de requisições e cabeçalhos de segurança (CSP, nosniff, frames).
- Nenhum segredo no repositório: o `.env` é gerado localmente por `python/configure_dev.py`.

Os detalhes técnicos, os limites conhecidos e o histórico de revisões estão em
[docs/SEGURANCA.md](docs/SEGURANCA.md).

## Verificações automáticas

A cada push, o CI **Testes e segurança** executa:

- testes de segurança da API (isolamento, CSRF, sessões e permissões);
- Bandit (análise estática do Python), com revisão obrigatória de cada alerta;
- `pip-audit` e `npm audit` (vulnerabilidades conhecidas nas dependências);
- verificação de que nenhum arquivo privado (`.env`, uploads, caches) foi versionado.

No GitHub também ficam ativos: alertas do Dependabot sobre dependências vulneráveis,
varredura de segredos com bloqueio no push (o GitHub recusa um push que contenha uma
senha ou chave conhecida) e análise de código com CodeQL.
