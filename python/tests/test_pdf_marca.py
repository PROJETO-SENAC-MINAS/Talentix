"""PDFs com a identidade do Talentix: conteúdo correto e nada de markup vindo do usuário."""
from io import BytesIO

from pypdf import PdfReader

from app.core.report_pdf import gerar_relatorio
from app.core.resume_pdf import gerar_pdf


def _texto(pdf):
    return "\n".join(p.extract_text() for p in PdfReader(BytesIO(pdf)).pages)


def test_curriculo_escapa_markup_e_so_cria_links_http():
    dados = {
        "perfil": {"TituloProfissional": "Dev <b>x</b>", "PortfolioUrl": "javascript:alert(1)", "GithubUrl": "https://github.com/exemplo"},
        "experiencias": [{"Cargo": "Analista", "Empresa": "Empresa & Cia", "DataInicio": "2022-03-01", "DataFim": None, "Descricao": "linha 1\nlinha 2"}],
        "formacoes": [], "habilidades": [{"Nome": "SQL"}], "idiomas": [{"Nome": "Inglês", "Nivel": "Avançado"}], "itens": [],
    }
    pdf = gerar_pdf(dados, {"Nome": "Pessoa <i>de</i> teste", "Email": "a@b.co"})
    assert pdf.startswith(b"%PDF")
    texto = _texto(pdf)
    assert "Pessoa <i>de</i> teste" in texto and "Dev <b>x</b>" in texto
    assert "Empresa & Cia" in texto and "03/2022 – atual" in texto
    assert "Inglês — Avançado" in texto
    anotacoes = [a.get_object().get("/A", {}).get("/URI") for p in PdfReader(BytesIO(pdf)).pages for a in (p.get("/Annots") or [])]
    assert anotacoes == ["https://github.com/exemplo"]


def test_relatorio_analytics_tem_marca_indicadores_e_valores_ausentes():
    data = {
        "empresa": "Empresa <Exemplo>", "total_candidaturas": 10, "aprovadas": 2, "recusadas": 3, "desistencias": 1,
        "conversao_aprovacao_percentual": 20.0, "taxa_desistencia_percentual": 10.0, "entrevistas": 4, "entrevistas_realizadas": 3,
        "dias_ate_aprovacao_media": None, "amostra_tempo_contratacao": 0,
        "etapas": [{"nome": "Triagem", "candidatos_que_passaram": 10, "horas_media_finalizadas": None, "amostra_tempo": 0}],
        "definicoes": {"coorte": "Texto da definição."},
    }
    pdf = gerar_relatorio(data)
    assert pdf.startswith(b"%PDF")
    texto = _texto(pdf)
    for esperado in ("Talentix", "Relatório de analytics", "Empresa <Exemplo>", "Candidaturas no período", "20%", "Sem amostra", "Triagem", "Texto da definição."):
        assert esperado in texto
