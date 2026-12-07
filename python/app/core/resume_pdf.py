"""PDF Talentix gerado só a partir dos dados oficiais, sem buscar recursos externos."""
import re
from io import BytesIO

from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, Spacer, Table, TableStyle

from app.core.pdf_marca import documento, estilos, fontes, link_seguro, texto, TituloSecao

_DATA_ISO = re.compile(r"^(\d{4})-(\d{2})(?:-\d{2})?")


def _data(valor):
    """Mês/ano legível; devolve o texto original se não for uma data conhecida."""
    if not valor:
        return ""
    if hasattr(valor, "strftime"):
        return valor.strftime("%m/%Y")
    m = _DATA_ISO.match(str(valor))
    return f"{m.group(2)}/{m.group(1)}" if m else str(valor)


def _periodo(inicio, fim, atual=False):
    a, b = _data(inicio), _data(fim)
    if a and b:
        return f"{a} – {b}"
    if a:
        return f"{a} – atual" if atual else a
    return b


def gerar_pdf(dados, contato):
    saida = BytesIO()
    st = estilos()
    story = []
    p = dados["perfil"]
    largura_util = 210 * mm - 40 * mm

    def par(valor, estilo):
        # Paragraph aceita markup; toda informação do candidato é escapada.
        story.append(Paragraph(texto(valor), st[estilo]))

    def item(titulo, subtitulo="", periodo="", descricao="", url=""):
        # O estilo do título já é Inter SemiBold; o subtítulo volta ao peso normal e à cor suave.
        titulo_html = texto(titulo) if titulo else ""
        if subtitulo:
            titulo_html += (" · " if titulo_html else "") + (
                f'<font name="{fontes()["texto"]}" color="#665F58">{texto(subtitulo)}</font>'
            )
        linha = Table(
            [[Paragraph(titulo_html, st["item_titulo"]), Paragraph(texto(periodo), st["item_data"])]],
            colWidths=[largura_util * 0.74, largura_util * 0.26],
        )
        linha.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
        ]))
        bloco = [linha]
        if descricao:
            bloco.append(Paragraph(texto(descricao), st["item_corpo"]))
        if url:
            bloco.append(Paragraph(link_seguro(url), st["item_link"]))
        bloco.append(Spacer(1, 9))
        return bloco

    def secao(titulo, itens):
        if not itens:
            return
        primeiro, resto = itens[0], itens[1:]
        story.append(KeepTogether([Spacer(1, 6), TituloSecao(titulo), Spacer(1, 4)] + primeiro))
        for bloco in resto:
            story.append(KeepTogether(bloco))

    # Cabeçalho do currículo
    par(contato["Nome"], "nome")
    if p.get("TituloProfissional"):
        par(p["TituloProfissional"], "cargo")
    linha_contato = "  ·  ".join(
        texto(v) for v in (contato.get("Email"), contato.get("Telefone"), p.get("Cidade"), p.get("Estado")) if v
    )
    if linha_contato:
        story.append(Paragraph(linha_contato, st["contato"]))
    links = [link_seguro(p[k]) for k in ("GithubUrl", "LinkedinUrl", "PortfolioUrl") if p.get(k)]
    if links:
        story.append(Paragraph("  ·  ".join(links), st["contato"]))
    if p.get("Resumo"):
        par(p["Resumo"], "resumo")

    estudos = [f for f in dados["formacoes"] if f.get("Nivel") != "Certificado"]
    estudos += [{**i, "Curso": i["Titulo"], "DataConclusao": i.get("DataFim")} for i in dados["itens"] if i["Tipo"] == "curso"]

    secao("Experiências", [
        item(e.get("Cargo"), e.get("Empresa"), _periodo(e.get("DataInicio"), e.get("DataFim"), atual=True), e.get("Descricao"))
        for e in dados["experiencias"]
    ])
    secao("Formação acadêmica e cursos", [
        item(f.get("Curso"), " · ".join(str(f[c]) for c in ("Instituicao", "Nivel") if f.get(c)),
             _data(f.get("DataConclusao")), f.get("Descricao"), f.get("Url"))
        for f in estudos
    ])
    secao("Certificados", [
        item(f.get("Curso"), f.get("Instituicao"), _data(f.get("DataConclusao")))
        for f in dados["formacoes"] if f.get("Nivel") == "Certificado"
    ])
    secao("Projetos", [
        item(i.get("Titulo"), i.get("Instituicao"), "", i.get("Descricao"), i.get("Url"))
        for i in dados["itens"] if i["Tipo"] == "projeto"
    ])
    if dados["habilidades"]:
        secao("Habilidades técnicas", [[Paragraph("  ·  ".join(texto(h["Nome"]) for h in dados["habilidades"] if h.get("Nome")), st["chips"]), Spacer(1, 6)]])
    if dados["idiomas"]:
        secao("Idiomas", [[Paragraph("  ·  ".join(
            texto(" — ".join(str(i[c]) for c in ("Nome", "Nivel") if i.get(c))) for i in dados["idiomas"] if i.get("Nome")), st["chips"]), Spacer(1, 6)]])
    if p.get("HabilidadesComportamentais"):
        secao("Habilidades comportamentais", [[Paragraph("  ·  ".join(texto(h) for h in p["HabilidadesComportamentais"]), st["chips"]), Spacer(1, 6)]])

    documento(saida, "Currículo", "Currículo Talentix", "Currículo gerado pelo candidato na Talentix").build(story)
    return saida.getvalue()
