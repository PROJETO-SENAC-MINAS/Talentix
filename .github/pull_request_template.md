## O que muda

<!-- Descreva a mudança em poucas linhas e por que ela é necessária. -->

Issue relacionada: #

## Tipo

- [ ] Correção de bug
- [ ] Funcionalidade nova
- [ ] Visual ou acessibilidade
- [ ] Documentação
- [ ] Manutenção (dependências, CI, organização)

## Como foi testado

- [ ] `python -m pytest tests -q` (dentro de `python/`)
- [ ] `python python/check_sast.py`
- [ ] Testei na tela, pelo teclado e no celular
- [ ] O CI "Testes e segurança" está verde

## Checklist

- [ ] A API confere permissão e empresa nas rotas novas ou alteradas
- [ ] Mudança no banco vem em uma migration nova (nenhuma migration antiga foi editada)
- [ ] Nenhuma senha, `.env`, upload ou dado de pessoa real foi incluído
- [ ] A documentação em `docs/` foi atualizada, quando necessário
- [ ] O pull request foi autorizado pelo responsável pelo projeto
