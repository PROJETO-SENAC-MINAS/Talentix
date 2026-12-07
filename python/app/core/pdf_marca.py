"""Identidade visual do Talentix nos PDFs (currículo e relatórios).

Cores e fontes seguem o sistema "Padrão 3d" do site: base neutra quente, terracota só como
destaque, títulos em Newsreader e texto em Inter. O ícone é desenhado como vetor (sem imagens
externas). Se os arquivos de fonte faltarem, usa Times e Helvetica como reserva.
"""
from functools import lru_cache
from pathlib import Path
from html import escape

from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import BaseDocTemplate, Flowable, Frame, PageTemplate

PASTA_FONTES = Path(__file__).resolve().parents[1] / "assets" / "fontes"

# Paleta (mesmos valores de css/tokens.css)
TINTA = HexColor("#24211E")
TINTA_2 = HexColor("#3B3631")
SUAVE = HexColor("#665F58")
BORDA = HexColor("#D8D0C7")
FUNDO = HexColor("#F8F5F0")
SUPERFICIE = HexColor("#FFFDF9")
ACENTO = HexColor("#2E7D6B")
MARINHO = HexColor("#172B36")
CREME = HexColor("#F1EDE3")
ESCURO = HexColor("#171614")
TEXTO_ESCURO = HexColor("#F5F0E8")
TEXTO_ESCURO_2 = HexColor("#C7BFB5")

MARGEM_X = 20 * mm
TOPO_CABECALHO = 14 * mm


@lru_cache(maxsize=1)
def fontes():
    """Registra Newsreader e Inter (se existirem) e devolve os nomes a usar."""
    nomes = {"titulo": "Times-Bold", "texto": "Helvetica", "negrito": "Helvetica-Bold"}
    try:
        arquivos = {
            "Talentix-Titulo": "Newsreader-SemiBold.ttf",
            "Talentix-Texto": "Inter-Regular.ttf",
            "Talentix-Negrito": "Inter-SemiBold.ttf",
        }
        for nome, arquivo in arquivos.items():
            caminho = PASTA_FONTES / arquivo
            if not caminho.is_file():
                raise FileNotFoundError(caminho)
            pdfmetrics.registerFont(TTFont(nome, str(caminho)))
        pdfmetrics.registerFontFamily(
            "Talentix-Texto", normal="Talentix-Texto", bold="Talentix-Negrito",
            italic="Talentix-Texto", boldItalic="Talentix-Negrito",
        )
        nomes = {"titulo": "Talentix-Titulo", "texto": "Talentix-Texto", "negrito": "Talentix-Negrito"}
    except Exception:  # noqa: BLE001 - fonte ausente não pode impedir o PDF
        pdfmetrics.registerFontFamily("Helvetica", normal="Helvetica", bold="Helvetica-Bold",
                                      italic="Helvetica-Oblique", boldItalic="Helvetica-BoldOblique")
    return nomes


def estilos():
    f = fontes()
    base = dict(fontName=f["texto"], textColor=TINTA_2, fontSize=9.6, leading=14.4, alignment=TA_LEFT)
    return {
        "nome": ParagraphStyle("nome", fontName=f["titulo"], fontSize=30, leading=33, textColor=TINTA, spaceAfter=3),
        "cargo": ParagraphStyle("cargo", fontName=f["negrito"], fontSize=12.5, leading=17, textColor=ACENTO, spaceAfter=5),
        "contato": ParagraphStyle("contato", **{**base, "fontSize": 9.4, "leading": 14, "textColor": SUAVE}),
        "resumo": ParagraphStyle("resumo", **{**base, "fontSize": 10, "leading": 15.2, "spaceBefore": 10}),
        "item_titulo": ParagraphStyle("item_titulo", **{**base, "fontName": f["negrito"], "fontSize": 10.4, "leading": 14, "textColor": TINTA}),
        "item_data": ParagraphStyle("item_data", **{**base, "fontSize": 8.8, "leading": 14, "textColor": SUAVE, "alignment": TA_RIGHT}),
        "item_corpo": ParagraphStyle("item_corpo", **{**base, "spaceBefore": 2}),
        "item_link": ParagraphStyle("item_link", **{**base, "fontSize": 8.8, "leading": 12.5, "textColor": ACENTO, "spaceBefore": 1}),
        "chips": ParagraphStyle("chips", **{**base, "leading": 15.5}),
        "doc_titulo": ParagraphStyle("doc_titulo", fontName=f["titulo"], fontSize=26, leading=30, textColor=TINTA, spaceAfter=2),
        "doc_sub": ParagraphStyle("doc_sub", **{**base, "fontName": f["negrito"], "fontSize": 12, "leading": 16, "textColor": ACENTO}),
        "tabela": ParagraphStyle("tabela", **{**base, "fontSize": 9.4, "leading": 13}),
        "tabela_cab": ParagraphStyle("tabela_cab", **{**base, "fontName": f["negrito"], "fontSize": 8.4, "leading": 11, "textColor": SUAVE}),
        "tabela_num": ParagraphStyle("tabela_num", **{**base, "fontName": f["negrito"], "fontSize": 9.8, "leading": 13, "textColor": TINTA, "alignment": TA_RIGHT}),
        "def_termo": ParagraphStyle("def_termo", **{**base, "fontName": f["negrito"], "textColor": TINTA, "spaceBefore": 7}),
        "def_texto": ParagraphStyle("def_texto", **{**base, "fontSize": 9.2, "leading": 13.6}),
    }


def texto(valor):
    """Texto de usuário seguro para Paragraph (aceita markup): sempre escapado."""
    return escape(str(valor)).replace("\n", "<br/>")


def link_seguro(url, rotulo=None):
    """Link clicável apenas para http(s); qualquer outro valor vira texto simples."""
    url = str(url).strip()
    visivel = texto(rotulo or url)
    if url.lower().startswith(("http://", "https://")):
        return f'<a href="{escape(url, quote=True)}" color="#2E7D6B">{visivel}</a>'
    return visivel


def desenhar_icone(canvas, x, y, tamanho):
    """Ícone do Talentix: quadrado marinho de cantos arredondados com o T creme (viewBox 512)."""
    k = tamanho / 512.0
    canvas.saveState()
    canvas.translate(x, y)
    canvas.scale(k, k)
    canvas.setFillColor(MARINHO)
    canvas.roundRect(0, 0, 512, 512, 96, stroke=0, fill=1)
    canvas.setFillColor(CREME)
    p = canvas.beginPath()
    # M108 132 h296 v72 H296 v200 h-80 V204 H108 z, com o eixo Y invertido (origem embaixo)
    for i, (px, py) in enumerate([(108, 132), (404, 132), (404, 204), (296, 204), (296, 404), (216, 404), (216, 204), (108, 204)]):
        (p.moveTo if i == 0 else p.lineTo)(px, 512 - py)
    p.close()
    canvas.drawPath(p, stroke=0, fill=1)
    canvas.restoreState()


class TituloSecao(Flowable):
    """Título de seção: barra terracota, nome em Newsreader e filete na base."""

    def __init__(self, titulo, largura=None):
        super().__init__()
        self.titulo = titulo
        self.largura = largura
        self.altura = 30

    def wrap(self, disp_largura, disp_altura):
        self.largura = disp_largura
        return disp_largura, self.altura

    def draw(self):
        c = self.canv
        f = fontes()
        c.setFillColor(ACENTO)
        c.roundRect(0, 11, 3, 14, 1.5, stroke=0, fill=1)
        c.setFillColor(TINTA)
        c.setFont(f["titulo"], 15)
        c.drawString(11, 12, self.titulo)
        c.setStrokeColor(BORDA)
        c.setLineWidth(0.6)
        c.line(0, 3, self.largura, 3)


def documento(saida, rotulo, titulo_arquivo, rodape):
    """Cria o documento A4 com cabeçalho da marca e rodapé com a página."""
    f = fontes()
    largura, altura = A4

    def decorar(canvas, doc):
        canvas.saveState()
        topo = altura - TOPO_CABECALHO
        desenhar_icone(canvas, MARGEM_X, topo - 20, 20)
        canvas.setFillColor(TINTA)
        canvas.setFont(f["titulo"], 14)
        canvas.drawString(MARGEM_X + 26, topo - 15, "Talentix")
        canvas.setFillColor(SUAVE)
        canvas.setFont(f["negrito"], 7.6)
        canvas.drawRightString(largura - MARGEM_X, topo - 14, rotulo.upper())
        canvas.setStrokeColor(BORDA)
        canvas.setLineWidth(0.6)
        canvas.line(MARGEM_X, topo - 28, largura - MARGEM_X, topo - 28)
        canvas.line(MARGEM_X, 15 * mm, largura - MARGEM_X, 15 * mm)
        canvas.setFillColor(SUAVE)
        canvas.setFont(f["texto"], 7.8)
        canvas.drawString(MARGEM_X, 10.5 * mm, rodape)
        canvas.drawRightString(largura - MARGEM_X, 10.5 * mm, f"Página {doc.page}")
        canvas.restoreState()

    doc = BaseDocTemplate(
        saida, pagesize=A4, title=titulo_arquivo, author="Talentix", creator="Talentix", subject=rotulo,
        leftMargin=MARGEM_X, rightMargin=MARGEM_X, topMargin=TOPO_CABECALHO + 12 * mm, bottomMargin=20 * mm,
    )
    quadro = Frame(MARGEM_X, 20 * mm, largura - 2 * MARGEM_X, altura - (TOPO_CABECALHO + 12 * mm) - 20 * mm,
                   leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0, id="corpo")
    doc.addPageTemplates([PageTemplate(id="marca", frames=[quadro], onPage=decorar)])
    return doc
