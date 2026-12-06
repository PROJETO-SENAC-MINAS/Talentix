# Como contribuir

Este guia vale para quem faz parte da equipe do Projeto Integrador. Antes de mudar algo,
leia o [guia de arquivos](docs/GUIA-DE-ARQUIVOS.md) para saber onde cada coisa fica e não
recriar uma funcionalidade que já existe.

## Branches

| Branch | Uso |
|---|---|
| `arthur` | Onde o desenvolvimento acontece. Todo commit novo vai para cá. |
| `main` | Branch padrão do GitHub. Só recebe mudanças por pull request autorizado. |
| `kaua`, `zack`, `nattaí` | Versões antigas de cada integrante, mantidas como registro. |

- Não crie nem apague branches sem combinar com a equipe.
- Pull requests para a `main` só são abertos com a autorização do responsável pelo
  projeto. A `main` é protegida: não aceita push direto, force push nem exclusão.

## Commits

Mensagens em português, curtas, com um prefixo que diz o tipo da mudança:

| Prefixo | Quando usar | Exemplo |
|---|---|---|
| `feat:` | Funcionalidade nova | `feat: perguntas de triagem na vaga` |
| `fix:` | Correção de bug | `fix: sincroniza status da candidatura com o ATS` |
| `docs:` | Só documentação | `docs: explica as migrations na instalação` |
| `style:` | Visual, sem mudar comportamento | `style: cores de status no modo escuro` |
| `test:` | Testes novos ou ajustados | `test: espera o pipeline antes de arrastar` |
| `chore:` | Manutenção (dependências, CI, organização) | `chore: atualiza Pillow e pypdf` |

Cada commit deve ser uma unidade que faz sentido sozinha. Nunca coloque no commit o
`.env`, senhas, currículos de pessoas reais, uploads ou caches; o CI recusa esses arquivos.

## Padrões do código

- **Site:** HTML, CSS e JavaScript separados, sem framework. Cores, fontes e espaçamentos
  vêm de `css/tokens.css`. Funções compartilhadas ficam em `js/config.js` e
  `js/painel-comum.js`.
- **API:** um router por assunto em `python/app/routers/`. Rotas que gravam usam o
  `AtomicRouter`, que coloca a escrita, a auditoria e as notificações na mesma transação.
  SQL sempre com parâmetros (`%s`), nunca montando texto com dados do usuário.
- **Permissões:** toda rota confere na API quem é o usuário e de qual empresa ele faz
  parte. Esconder um botão na tela não é proteção.
- **Banco:** mudança de estrutura entra como uma migration nova em `sql/migrations/`,
  com o próximo número. Nunca edite uma migration que já foi aplicada.
- **Acessibilidade:** tudo precisa funcionar pelo teclado, ter foco visível e passar no
  Axe no desktop e no celular.

Mais detalhes em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Testes

Rode pelo menos os testes rápidos antes de enviar:

```bash
cd python
python -m pytest tests -q
python check_sast.py
```

O CI "Testes e segurança" roda todas as suítes a cada push. Se ele falhar, corrija antes
de seguir. Nunca desligue um teste ou uma checagem para deixar o CI verde. Veja
[docs/TESTES.md](docs/TESTES.md) para rodar os testes com MySQL e navegador e para a
lista do que uma tarefa precisa ter para ser considerada pronta.

## Issues

- **Bug:** use o modelo "Relatar um bug" e diga como reproduzir.
- **Melhoria:** use o modelo "Sugerir melhoria" e explique o problema que ela resolve.
- **Falha de segurança:** não abra issue pública. Siga a [política de segurança](SECURITY.md).

Cada issue recebe rótulos (área e tipo) e, quando faz parte do roadmap, o marco do mês
correspondente.

## Conduta

Todos os participantes seguem o [código de conduta](.github/CODE_OF_CONDUCT.md).
