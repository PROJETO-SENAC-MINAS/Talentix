"""
Endpoints de métricas agregadas para os dashboards de Candidato, Empresa e Admin.
"""
from datetime import datetime, timedelta, timezone

from app.core.routes import AtomicRouter as APIRouter

from fastapi import Depends, HTTPException, status

from app.db.database import fetch_one, fetch_all
from app.core.deps import usuario_atual, exigir_tipo
from app.core.access import checar_empresa

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/candidato")
async def metricas_candidato(sessao: dict = Depends(usuario_atual)):
    candidato = await fetch_one("SELECT ID_Candidatos FROM Candidatos WHERE ID_Usuarios=%s AND Ativo=1", (sessao["id_usuario"],))
    if not candidato:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Apenas candidatos.")
    id_c = candidato["ID_Candidatos"]

    total_candidaturas = await fetch_one(
        "SELECT COUNT(*) AS total FROM Candidaturas WHERE ID_Candidatos=%s AND Ativo=1", (id_c,)
    )
    por_status = await fetch_all(
        """SELECT sc.Descricao, COUNT(*) AS total
           FROM Candidaturas c JOIN Status_Candidatura sc ON sc.ID_Status_Candidatura = c.ID_Status_Candidatura
           WHERE c.ID_Candidatos=%s AND c.Ativo=1 GROUP BY sc.Descricao""",
        (id_c,),
    )
    entrevistas_agendadas = await fetch_one(
        """SELECT COUNT(*) AS total FROM Entrevistas e
           JOIN Candidaturas c ON c.ID_Candidaturas = e.ID_Candidaturas
           WHERE c.ID_Candidatos=%s AND e.ID_Status_Entrevista=1""",
        (id_c,),
    )
    favoritos = await fetch_one("SELECT COUNT(*) AS total FROM Favoritos_Vaga WHERE ID_Candidatos=%s", (id_c,))

    return {
        "total_candidaturas": total_candidaturas["total"],
        "candidaturas_por_status": por_status,
        "entrevistas_agendadas": entrevistas_agendadas["total"],
        "vagas_favoritadas": favoritos["total"],
    }


@router.get("/empresa/{id_empresa}")
async def metricas_empresa(id_empresa: str, sessao: dict = Depends(usuario_atual)):
    await checar_empresa(id_empresa, sessao)

    total_vagas = await fetch_one(
        "SELECT COUNT(*) AS total FROM Vagas WHERE ID_Empresas=%s AND Ativo=1", (id_empresa,)
    )
    vagas_publicadas = await fetch_one(
        "SELECT COUNT(*) AS total FROM Vagas WHERE ID_Empresas=%s AND ID_Status_Vaga=2 AND Ativo=1", (id_empresa,)
    )
    total_candidaturas = await fetch_one(
        """SELECT COUNT(*) AS total FROM Candidaturas c
           JOIN Vagas v ON v.ID_Vagas = c.ID_Vagas
           WHERE v.ID_Empresas=%s AND c.Ativo=1""",
        (id_empresa,),
    )
    candidaturas_por_vaga = await fetch_all(
        """SELECT v.ID_Vagas, v.Titulo, COUNT(c.ID_Candidaturas) AS total,
                  CAST(COALESCE(SUM(c.ID_Status_Candidatura = 1), 0) AS UNSIGNED) AS novas
           FROM Vagas v LEFT JOIN Candidaturas c ON c.ID_Vagas = v.ID_Vagas AND c.Ativo=1
           WHERE v.ID_Empresas=%s AND v.Ativo=1
           GROUP BY v.ID_Vagas, v.Titulo""",
        (id_empresa,),
    )

    return {
        "total_vagas": total_vagas["total"],
        "vagas_publicadas": vagas_publicadas["total"],
        "total_candidaturas_recebidas": total_candidaturas["total"],
        "candidaturas_por_vaga": candidaturas_por_vaga,
    }


@router.get("/admin")
async def metricas_admin(sessao: dict = Depends(exigir_tipo("administrador"))):
    total_usuarios = await fetch_one("SELECT COUNT(*) AS total FROM Usuarios WHERE Ativo=1")
    total_candidatos = await fetch_one("SELECT COUNT(*) AS total FROM Candidatos WHERE Ativo=1")
    total_empresas = await fetch_one("SELECT COUNT(*) AS total FROM Empresas WHERE Ativo=1")
    total_vagas_ativas = await fetch_one(
        "SELECT COUNT(*) AS total FROM Vagas WHERE ID_Status_Vaga=2 AND Ativo=1"
    )
    total_candidaturas = await fetch_one("SELECT COUNT(*) AS total FROM Candidaturas WHERE Ativo=1")
    denuncias_abertas = await fetch_one(
        "SELECT COUNT(*) AS total FROM Denuncias WHERE ID_Status_Denuncia=1"
    )
    assinaturas_ativas = await fetch_one(
        "SELECT COUNT(*) AS total FROM Assinaturas WHERE ID_Status_Assinatura=1"
    )

    return {
        "total_usuarios": total_usuarios["total"],
        "total_candidatos": total_candidatos["total"],
        "total_empresas": total_empresas["total"],
        "total_vagas_ativas": total_vagas_ativas["total"],
        "total_candidaturas": total_candidaturas["total"],
        "denuncias_abertas": denuncias_abertas["total"],
        "assinaturas_ativas": assinaturas_ativas["total"],
    }

# ---------------------------------------------------------------------------
# Telas de Início: um resumo do que importa hoje para cada perfil.
# Os cortes de data são calculados em Python (UTC, como o banco grava) e
# enviados como parâmetro, para as mesmas consultas rodarem no MySQL e nos testes.
# ---------------------------------------------------------------------------
def _agora() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)


@router.get("/inicio/candidato")
async def inicio_candidato(sessao: dict = Depends(usuario_atual)):
    candidato = await fetch_one("SELECT ID_Candidatos FROM Candidatos WHERE ID_Usuarios=%s AND Ativo=1", (sessao["id_usuario"],))
    if not candidato:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Apenas candidatos.")
    id_c = candidato["ID_Candidatos"]
    agora = _agora()
    candidaturas = await fetch_all(
        """SELECT c.ID_Candidaturas, c.ID_Status_Candidatura, sc.Descricao AS StatusDescricao, c.CriadaEm,
                  v.Titulo AS TituloVaga, e.NomeFantasia AS NomeEmpresa, e.LogoUrl AS LogoEmpresa
           FROM Candidaturas c
           JOIN Status_Candidatura sc ON sc.ID_Status_Candidatura = c.ID_Status_Candidatura
           JOIN Vagas v ON v.ID_Vagas = c.ID_Vagas
           JOIN Empresas e ON e.ID_Empresas = v.ID_Empresas
           WHERE c.ID_Candidatos=%s AND c.Ativo=1 AND c.ID_Status_Candidatura NOT IN (6, 7)
           ORDER BY c.CriadaEm DESC LIMIT 5""",
        (id_c,),
    )
    proxima = await fetch_one(
        """SELECT en.ID_Entrevistas, en.DataHora, en.Tipo, en.LocalOuLink, v.Titulo AS TituloVaga,
                  e.NomeFantasia AS NomeEmpresa
           FROM Entrevistas en
           JOIN Candidaturas c ON c.ID_Candidaturas = en.ID_Candidaturas
           JOIN Vagas v ON v.ID_Vagas = c.ID_Vagas
           JOIN Empresas e ON e.ID_Empresas = v.ID_Empresas
           WHERE c.ID_Candidatos=%s AND c.Ativo=1 AND en.ID_Status_Entrevista IN (1, 3) AND en.DataHora >= %s
           ORDER BY en.DataHora LIMIT 1""",
        (id_c, agora),
    )
    recomendadas = await fetch_all(
        """SELECT r.ID_Vagas, r.Score, v.Titulo, v.Modalidade, v.Localizacao, e.NomeFantasia AS NomeEmpresa, e.LogoUrl AS LogoEmpresa
           FROM Recomendacoes_Vaga r
           JOIN Vagas v ON v.ID_Vagas = r.ID_Vagas AND v.Ativo=1 AND v.ID_Status_Vaga=2
           JOIN Empresas e ON e.ID_Empresas = v.ID_Empresas AND e.Ativo=1
           WHERE r.ID_Candidatos=%s AND r.ID_Status_Processamento_IA=3
             AND NOT EXISTS (SELECT 1 FROM Candidaturas c WHERE c.ID_Candidatos=r.ID_Candidatos AND c.ID_Vagas=r.ID_Vagas AND c.Ativo=1)
           ORDER BY r.Score DESC LIMIT 3""",
        (id_c,),
    )
    return {"candidaturas_ativas": candidaturas, "proxima_entrevista": proxima, "vagas_recomendadas": recomendadas}


@router.get("/inicio/empresa/{id_empresa}")
async def inicio_empresa(id_empresa: str, sessao: dict = Depends(usuario_atual)):
    await checar_empresa(id_empresa, sessao)
    agora = _agora()
    semana_passada, proxima_semana = agora - timedelta(days=7), agora + timedelta(days=7)
    novas = await fetch_one(
        """SELECT COUNT(*) AS total FROM Candidaturas c JOIN Vagas v ON v.ID_Vagas = c.ID_Vagas
           WHERE v.ID_Empresas=%s AND c.Ativo=1 AND c.CriadaEm >= %s""",
        (id_empresa, semana_passada),
    )
    contratacoes = await fetch_one(
        """SELECT COUNT(*) AS total FROM Candidaturas c JOIN Vagas v ON v.ID_Vagas = c.ID_Vagas
           WHERE v.ID_Empresas=%s AND c.Ativo=1 AND c.ID_Status_Candidatura=5""",
        (id_empresa,),
    )
    recentes = await fetch_all(
        """SELECT c.ID_Candidaturas, c.ID_Status_Candidatura, sc.Descricao AS StatusDescricao, c.CriadaEm,
                  v.Titulo AS TituloVaga, u.Nome AS NomeCandidato
           FROM Candidaturas c
           JOIN Status_Candidatura sc ON sc.ID_Status_Candidatura = c.ID_Status_Candidatura
           JOIN Vagas v ON v.ID_Vagas = c.ID_Vagas
           JOIN Candidatos p ON p.ID_Candidatos = c.ID_Candidatos
           JOIN Usuarios u ON u.ID_Usuarios = p.ID_Usuarios
           WHERE v.ID_Empresas=%s AND c.Ativo=1
           ORDER BY c.CriadaEm DESC LIMIT 5""",
        (id_empresa,),
    )
    entrevistas = await fetch_all(
        """SELECT en.ID_Entrevistas, en.ID_Candidaturas, en.DataHora, en.Tipo, en.LocalOuLink,
                  v.Titulo AS TituloVaga, u.Nome AS NomeCandidato, r.ID_Usuarios AS ID_Usuario_Recrutador
           FROM Entrevistas en
           JOIN Candidaturas c ON c.ID_Candidaturas = en.ID_Candidaturas AND c.Ativo=1
           JOIN Vagas v ON v.ID_Vagas = c.ID_Vagas
           JOIN Candidatos p ON p.ID_Candidatos = c.ID_Candidatos
           JOIN Usuarios u ON u.ID_Usuarios = p.ID_Usuarios
           LEFT JOIN Recrutadores r ON r.ID_Recrutadores = en.ID_Recrutadores
           WHERE v.ID_Empresas=%s AND en.ID_Status_Entrevista IN (1, 3) AND en.DataHora >= %s AND en.DataHora < %s
           ORDER BY en.DataHora LIMIT 10""",
        (id_empresa, agora, proxima_semana),
    )
    vagas = await fetch_all(
        """SELECT sv.ID_Status_Vaga, sv.Descricao, COUNT(v.ID_Vagas) AS total
           FROM Vagas v JOIN Status_Vaga sv ON sv.ID_Status_Vaga = v.ID_Status_Vaga
           WHERE v.ID_Empresas=%s AND v.Ativo=1
           GROUP BY sv.ID_Status_Vaga, sv.Descricao ORDER BY sv.ID_Status_Vaga""",
        (id_empresa,),
    )
    parados = await fetch_all(
        """SELECT a.ID_Candidaturas, a.EntradaEm, a.ID_Responsavel, t.Nome AS NomeEtapa, c.ID_Vagas,
                  v.Titulo AS TituloVaga, u.Nome AS NomeCandidato
           FROM ATS_Cards a
           JOIN ATS_Etapas t ON t.ID_Etapa = a.ID_Etapa
           JOIN Candidaturas c ON c.ID_Candidaturas = a.ID_Candidaturas AND c.Ativo=1
           JOIN Vagas v ON v.ID_Vagas = c.ID_Vagas
           JOIN Candidatos p ON p.ID_Candidatos = c.ID_Candidatos
           JOIN Usuarios u ON u.ID_Usuarios = p.ID_Usuarios
           WHERE v.ID_Empresas=%s AND a.Estado='ativo' AND a.EntradaEm < %s
           ORDER BY a.EntradaEm LIMIT 10""",
        (id_empresa, semana_passada),
    )
    tarefas = await fetch_all(
        """SELECT ID_Tarefa, ID_Candidaturas, Titulo, CriadoEm FROM Tarefas
           WHERE ID_Empresas=%s AND ID_Responsavel=%s AND Concluida=0
           ORDER BY CriadoEm DESC LIMIT 10""",
        (id_empresa, sessao["id_usuario"]),
    )
    publicadas = next((v["total"] for v in vagas if v["ID_Status_Vaga"] == 2), 0)
    return {
        "resumo": {
            "candidaturas_novas_7d": novas["total"],
            "entrevistas_7d": len(entrevistas),
            "vagas_publicadas": publicadas,
            "contratacoes": contratacoes["total"],
        },
        "candidaturas_recentes": recentes,
        "proximas_entrevistas": entrevistas,
        "vagas_por_situacao": vagas,
        "candidatos_parados": parados,
        "minhas_tarefas": tarefas,
    }


@router.get("/admin/semanal")
async def evolucao_semanal_admin(semanas: int = 8, sessao: dict = Depends(exigir_tipo("administrador"))):
    semanas = max(1, min(semanas, 26))
    agora = _agora()
    inicio_semana = (agora - timedelta(days=agora.weekday())).replace(hour=0, minute=0, second=0)
    corte = inicio_semana - timedelta(weeks=semanas - 1)
    usuarios = await fetch_all("SELECT CriadoEm AS Data FROM Usuarios WHERE CriadoEm >= %s", (corte,))
    candidaturas = await fetch_all("SELECT CriadaEm AS Data FROM Candidaturas WHERE CriadaEm >= %s", (corte,))

    def por_semana(linhas):
        contagem = [0] * semanas
        for linha in linhas:
            data = linha["Data"]
            if isinstance(data, str):
                data = datetime.fromisoformat(data.replace(" ", "T"))
            indice = (data - corte).days // 7
            if 0 <= indice < semanas:
                contagem[indice] += 1
        return contagem

    cadastros, envios = por_semana(usuarios), por_semana(candidaturas)
    return [
        {"semana": (corte + timedelta(weeks=i)).date().isoformat(), "cadastros": cadastros[i], "candidaturas": envios[i]}
        for i in range(semanas)
    ]
