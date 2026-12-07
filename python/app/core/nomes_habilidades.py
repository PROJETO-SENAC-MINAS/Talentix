"""Regras para comparar nomes de habilidades técnicas.

"Linguagem: HTML", "html" e "HTML" são a mesma habilidade: o rótulo antes
dos dois-pontos é só a categoria que o currículo usou para agrupar itens.
"""
import re
import unicodedata

# Rótulo curto seguido de dois-pontos ("Linguagens: HTML"), sem pegar URLs ("https://").
_ROTULO = re.compile(r"^[^:,;|/]{1,40}:(?!//)\s*(?=\S)")


def limpar_nome_habilidade(nome: str | None) -> str:
    """Remove espaços extras e o rótulo de categoria do início do nome."""
    nome = re.sub(r"\s+", " ", nome or "").strip()
    return _ROTULO.sub("", nome, count=1).strip() or nome


def chave_habilidade(nome: str | None) -> str:
    """Chave de comparação: sem rótulo, sem acentos e sem diferença de maiúsculas."""
    texto = unicodedata.normalize("NFKD", limpar_nome_habilidade(nome)).casefold()
    return "".join(c for c in texto if not unicodedata.combining(c))
