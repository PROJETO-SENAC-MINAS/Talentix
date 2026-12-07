"""Relatório de analytics em PDF com a identidade visual do Talentix."""
from datetime import datetime
from io import BytesIO

from reportlab.lib.units import mm
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import KeepTogether, Paragraph, Spacer, Table, TableStyle

from app.core.pdf_marca import (
    BORDA, FUNDO, SUPERFICIE, documento, estilos, fontes, texto, TituloSecao,
)

# (chave, rótulo, sufixo)
INDICADORES = (
    ("total_candidaturas", "Candidaturas no período", ""),
    ("aprovadas", "Aprovadas", ""),
    ("recusadas", "Recusadas", ""),
    ("desistencias", "Desistências", ""),
    ("conversao_aprovacao_percentual", "Conversão em aprovação", "%"),
    ("taxa_desistencia_percentual", "Taxa de desistência", "%"),
    ("entrevistas", "Entrevistas agendadas", ""),
    ("entrevistas_realizadas", "Entrevistas realizadas", ""),
    ("dias_ate_aprovacao_media", "Dias até a aprovação (média)", ""),
)


def _numero(valor, sufixo=""):
    if valor is None:
        return "Sem amostra"
    if isinstance(valor, float):
        valor = f"{valor:.1f}".rstrip("0").rstrip(".").replace(".", ",")
    return f"{valor}{sufixo}"


def gerar_relatorio(data, gerado_em=None):
    saida = BytesIO()
    st = estilos()
    f = fontes()
    largura = 210 * mm - 40 * mm
    gerado_em = gerado_em or datetime.now()
    kpi_valor = ParagraphStyle("kpi_valor", fontName=f["titulo"], fontSize=22, leading=25, textColor=st["doc_titulo"].textColor, alignment=TA_LEFT)
    kpi_rotulo = ParagraphStyle("kpi_rotulo", parent=st["tabela_cab"], fontSize=8.2, leading=11)

    story = [
        Spacer(1, 4),
        Paragraph("Relatório de analytics", st["doc_titulo"]),
        Paragraph(texto(data.get("empresa") or "Empresa"), st["doc_sub"]),
        Spacer(1, 3),
        Paragraph(f"Gerado em {gerado_em:%d/%m/%Y às %H:%M}", st["contato"]),
        Spacer(1, 14),
    ]

    # Cartões dos indicadores (3 por linha)
    celulas = []
    for chave, rotulo, sufixo in INDICADORES:
        celulas.append([Paragraph(texto(_numero(data.get(chave), sufixo)), kpi_valor), Paragraph(texto(rotulo), kpi_rotulo)])
    linhas = [celulas[i:i + 3] for i in range(0, len(celulas), 3)]
    for linha in linhas:
        while len(linha) < 3:
            linha.append("")
    largura_celula = largura / 3
    # Cada célula tem valor + rótulo: empilha em uma tabela interna por célula.
    miolo = []
    for linha in linhas:
        nova = []
        for c in linha:
            if c == "":
                nova.append("")
                continue
            interna = Table([[c[0]], [c[1]]], colWidths=[largura_celula - 18])
            interna.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                                         ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 1)]))
            nova.append(interna)
        miolo.append(nova)
    grade = Table(miolo, colWidths=[largura_celula] * 3, rowHeights=[20 * mm] * len(miolo), hAlign="LEFT")
    grade.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 12), ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("BACKGROUND", (0, 0), (-1, -1), SUPERFICIE),
        ("BOX", (0, 0), (-1, -1), 0.6, BORDA),
        ("INNERGRID", (0, 0), (-1, -1), 0.6, BORDA),
    ]))
    story += [KeepTogether([TituloSecao("Indicadores"), Spacer(1, 6), grade])]
    story.append(Spacer(1, 6))
    story.append(Paragraph(
        f"Amostra do tempo de contratação: {_numero(data.get('amostra_tempo_contratacao'))} processo(s).", st["contato"]))

    # Funil por etapa
    etapas = data.get("etapas") or []
    if etapas:
        cabecalho = [Paragraph(t, st["tabela_cab"]) for t in ("ETAPA", "PESSOAS", "HORAS MÉDIAS (FINALIZADAS)", "AMOSTRA")]
        corpo = [[
            Paragraph(texto(e.get("nome", "")), st["tabela"]),
            Paragraph(texto(_numero(e.get("candidatos_que_passaram"))), st["tabela_num"]),
            Paragraph(texto(_numero(e.get("horas_media_finalizadas"))), st["tabela_num"]),
            Paragraph(texto(_numero(e.get("amostra_tempo"))), st["tabela_num"]),
        ] for e in etapas]
        tabela = Table([cabecalho] + corpo, colWidths=[largura * 0.4, largura * 0.14, largura * 0.30, largura * 0.16], repeatRows=1)
        tabela.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), FUNDO),
            ("LINEBELOW", (0, 0), (-1, 0), 0.8, BORDA),
            ("LINEBELOW", (0, 1), (-1, -1), 0.5, BORDA),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING", (0, 0), (-1, -1), 8), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ]))
        # Cabeçalhos numéricos alinhados à direita como os valores
        for col in (1, 2, 3):
            cabecalho[col].style = ParagraphStyle("cab_num", parent=st["tabela_cab"], alignment=TA_RIGHT)
        story += [Spacer(1, 12), TituloSecao("Funil por etapa"), Spacer(1, 6), tabela]

    # Definições
    definicoes = data.get("definicoes") or {}
    if definicoes:
        rotulos = {
            "coorte": "Coorte", "aprovacao": "Aprovação", "etapas": "Etapas",
            "tempo_contratacao": "Tempo de contratação", "origem_departamento": "Origem e departamento",
        }
        bloco = [Spacer(1, 12), TituloSecao("Como ler estes números")]
        for chave, valor in definicoes.items():
            bloco.append(Paragraph(texto(rotulos.get(chave, chave.replace("_", " ").capitalize())), st["def_termo"]))
            bloco.append(Paragraph(texto(valor), st["def_texto"]))
        story += bloco

    documento(saida, "Analytics", "Relatório de analytics — Talentix", "Relatório gerado na Talentix").build(story)
    return saida.getvalue()
