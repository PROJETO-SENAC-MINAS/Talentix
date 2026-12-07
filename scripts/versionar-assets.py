#!/usr/bin/env python3
"""Sobe a versão (?v=) de todos os CSS/JS locais do site de uma só vez.

Por que existe: o navegador (e o Live Server) guarda CSS/JS por um tempo. Sem um número de versão
no endereço, quem já visitou o site continua vendo o visual antigo misturado com o HTML novo
(cabeçalho quebrado, ícone errado, 3D gigante). Mudou um .css ou .js? Rode este script.

Uso (na raiz do projeto):
    python scripts/versionar-assets.py            # usa a data de hoje (AAAAMMDD)
    python scripts/versionar-assets.py 20261208   # ou uma versão escolhida
    python scripts/versionar-assets.py --check    # só confere se tudo está na mesma versão

O que ele atualiza:
  * html/*.html: <link rel="stylesheet" href="../css/x.css?v=..."> e <script src="../js/x.js?v=...">;
  * css/*.css: os @import url('x.css?v=...') (a cadeia style -> site -> tokens -> marca);
  * service-worker.js: o nome do cache (talentix-shell-<versão>), para trocar o cache antigo.
"""
import re
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ASSET_HTML = re.compile(r'''((?:href|src)=["'])((?:\.\./)?(?:css|js)/[A-Za-z0-9._/-]+\.(?:css|js))(?:\?v=[^"'#]*)?(["'])''')
IMPORT_CSS = re.compile(r'''(@import\s+url\(\s*["'])([A-Za-z0-9._/-]+\.css)(?:\?v=[^"')]*)?(["']\s*\))''')
CACHE_SW = re.compile(r"(const CACHE=')talentix-shell-[A-Za-z0-9._-]+(')")


def aplicar(versao):
    mudados = []
    for arq in sorted((RAIZ / 'html').glob('*.html')):
        txt = arq.read_text(encoding='utf-8')
        novo = ASSET_HTML.sub(lambda m: f'{m.group(1)}{m.group(2)}?v={versao}{m.group(3)}', txt)
        if novo != txt:
            arq.write_text(novo, encoding='utf-8'); mudados.append(arq)
    for arq in sorted((RAIZ / 'css').glob('*.css')):
        txt = arq.read_text(encoding='utf-8')
        novo = IMPORT_CSS.sub(lambda m: f'{m.group(1)}{m.group(2)}?v={versao}{m.group(3)}', txt)
        if novo != txt:
            arq.write_text(novo, encoding='utf-8'); mudados.append(arq)
    sw = RAIZ / 'service-worker.js'
    txt = sw.read_text(encoding='utf-8')
    novo = CACHE_SW.sub(lambda m: f'{m.group(1)}talentix-shell-{versao}{m.group(2)}', txt)
    if novo != txt:
        sw.write_text(novo, encoding='utf-8'); mudados.append(sw)
    return mudados


def conferir():
    versoes = {}
    for arq in sorted((RAIZ / 'html').glob('*.html')):
        for m in re.finditer(r'''(?:href|src)=["']((?:\.\./)?(?:css|js)/[A-Za-z0-9._/-]+\.(?:css|js))(\?v=[^"'#]*)?["']''', arq.read_text(encoding='utf-8')):
            versoes.setdefault(m.group(2) or '(sem versão)', []).append(f'{arq.name}: {m.group(1)}')
    for arq in sorted((RAIZ / 'css').glob('*.css')):
        for m in re.finditer(r'''@import\s+url\(\s*["']([A-Za-z0-9._/-]+\.css)(\?v=[^"')]*)?["']''', arq.read_text(encoding='utf-8')):
            versoes.setdefault(m.group(2) or '(sem versão)', []).append(f'{arq.name}: @import {m.group(1)}')
    if len(versoes) == 1 and '(sem versão)' not in versoes:
        print('Tudo na mesma versão:', next(iter(versoes)).lstrip('?v='))
        return 0
    print('Versões diferentes encontradas:')
    for v, lista in versoes.items():
        print(f'  {v}: {len(lista)} referências (ex.: {lista[0]})')
    return 1


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--check' in sys.argv:
        sys.exit(conferir())
    versao = args[0] if args else date.today().strftime('%Y%m%d')
    if not re.fullmatch(r'[A-Za-z0-9._-]{4,40}', versao):
        sys.exit('Versão inválida: use só letras, números, ponto, hífen ou sublinhado.')
    mudados = aplicar(versao)
    print(f'Versão {versao}: {len(mudados)} arquivo(s) atualizado(s).')
    for arq in mudados:
        print('  ', arq.relative_to(RAIZ))
    print('Depois de publicar, quem já abriu o site pega os arquivos novos sozinho.')
