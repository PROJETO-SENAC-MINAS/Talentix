"""
CRUD de Candidaturas, Etapas do Processo Seletivo e Entrevistas.
"""
from app.core.routes import AtomicRouter as APIRouter

from fastapi import Depends, HTTPException, status, Query, Request
from pydantic import BaseModel, Field
from datetime import datetime

from app.db.database import fetch_one, fetch_all, execute
from app.core.security import novo_uuid
from app.core.deps import usuario_atual, exigir_tipo
from app.core.access import checar_empresa, empresa_da_sessao
from app.core.notificar import notificar_usuario
from app.core.historico_status import registrar_status, historico_da_candidatura
from app.core.email_service import (
    email_nova_candidatura,
    email_status_candidatura_atualizado,
    email_entrevista_agendada,
    email_entrevista_reagendada,
    email_entrevista_cancelada,
)

from app.routers.perguntas import Resposta, gravar_respostas, respostas_da_candidatura, validar_respostas

router = APIRouter(tags=["Candidaturas"])

_ID_STATUS_ENVIADA = 1


# ==================== CANDIDATURAS ====================

class CandidaturaCreate(BaseModel):
    id_vaga: str
    curriculo_url: str | None = Field(default=None, max_length=500)
    carta_apresentacao: str | None = Field(default=None, max_length=20000)
    respostas: list[Resposta] = Field(default_factory=list, max_length=5)


async def _obter_id_candidato_da_sessao(sessao: dict) -> str:
    candidato = await fetch_one("SELECT ID_Candidatos FROM Candidatos WHERE ID_Usuarios=%s AND Ativo=1", (sessao["id_usuario"],))
    if not candidato:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Apenas candidatos podem realizar esta ação.")
    return candidato["ID_Candidatos"]


@router.post("/candidaturas", status_code=201, tags=["Candidaturas"])
async def criar_candidatura(dados: CandidaturaCreate, sessao: dict = Depends(exigir_tipo("candidato"))):
    id_candidato = await _obter_id_candidato_da_sessao(sessao)

    vaga = await fetch_one("SELECT * FROM Vagas WHERE ID_Vagas=%s AND Ativo=1 FOR UPDATE", (dados.id_vaga,))
    if not vaga:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vaga não encontrada.")
    if vaga["ID_Status_Vaga"] != 2 or not await fetch_one(
        "SELECT ID_Empresas FROM Empresas WHERE ID_Empresas=%s AND Ativo=1", (vaga["ID_Empresas"],)
    ):
        raise HTTPException(status.HTTP_409_CONFLICT, "A vaga não está aberta para candidaturas.")

    if dados.curriculo_url:
        curriculo = await fetch_one(
            "SELECT ID_Curriculos FROM Curriculos WHERE ArquivoUrl=%s AND ID_Candidatos=%s AND Ativo=1",
            (dados.curriculo_url, id_candidato),
        )
        if not curriculo:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "O currículo deve pertencer ao candidato.")

    existente = await fetch_one(
        "SELECT * FROM Candidaturas WHERE ID_Candidatos=%s AND ID_Vagas=%s",
        (id_candidato, dados.id_vaga),
    )
    if existente:
        raise HTTPException(status.HTTP_409_CONFLICT, "Você já se candidatou a esta vaga.")
    respostas = await validar_respostas(dados.id_vaga, dados.respostas)

    id_candidatura = novo_uuid()
    await execute(
        """INSERT INTO Candidaturas (ID_Candidaturas, ID_Candidatos, ID_Vagas, ID_Status_Candidatura, CurriculoUrl, CartaApresentacao)
           VALUES (%s, %s, %s, %s, %s, %s)""",
        (id_candidatura, id_candidato, dados.id_vaga, _ID_STATUS_ENVIADA,
         dados.curriculo_url, dados.carta_apresentacao),
    )
    await gravar_respostas(id_candidatura, respostas)
    await registrar_status(id_candidatura, None, _ID_STATUS_ENVIADA)

    # cria a primeira etapa do processo automaticamente
    id_etapa = novo_uuid()
    await execute(
        """INSERT INTO Etapas_Processo (ID_Etapas_Processo, ID_Candidaturas, ID_Status_Etapa, Nome, Ordem, InicioEm)
           VALUES (%s, %s, 1, 'Triagem inicial', 1, NOW())""",
        (id_etapa, id_candidatura),
    )

    # notifica a empresa dona da vaga (in-app + e-mail)
    empresa = await fetch_one("SELECT * FROM Empresas WHERE ID_Empresas=%s", (vaga["ID_Empresas"],))
    candidato_usuario = await fetch_one("SELECT Nome FROM Usuarios WHERE ID_Usuarios=%s", (sessao["id_usuario"],))
    if empresa:
        nome_candidato = candidato_usuario["Nome"] if candidato_usuario else "Um candidato"
        from app.core.organizations import responsaveis_empresa
        for owner in await responsaveis_empresa(empresa['ID_Empresas']):
            await notificar_usuario(
                id_usuario=owner,
                titulo="Nova candidatura recebida",
                mensagem=f"{nome_candidato} se candidatou à vaga '{vaga['Titulo']}'.",
                tipo="candidatura",
                enviar_email_fn=lambda email: email_nova_candidatura(
                    email, empresa["NomeFantasia"] or empresa["RazaoSocial"], vaga["Titulo"], nome_candidato
                ),
            )

    return await fetch_one("SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (id_candidatura,))


@router.get("/candidaturas", tags=["Candidaturas"])
async def listar_candidaturas(
    id_vaga: str | None = None,
    id_candidato: str | None = None,
    sessao: dict = Depends(exigir_tipo("candidato", "empresa", "recrutador", "administrador")),
):
    query = """
        SELECT c.*, v.Titulo AS TituloVaga, v.Localizacao AS LocalizacaoVaga,
               v.Modalidade AS ModalidadeVaga, COALESCE(e.NomeFantasia, e.RazaoSocial) AS NomeEmpresa,
               e.LogoUrl AS LogoEmpresa,
               e.ID_Usuarios AS ID_Usuario_Empresa, u.Nome AS NomeCandidato,
               u.ID_Usuarios AS ID_Usuario_Candidato
        FROM Candidaturas c
        JOIN Vagas v ON v.ID_Vagas = c.ID_Vagas
        JOIN Empresas e ON e.ID_Empresas = v.ID_Empresas
        JOIN Candidatos perfil ON perfil.ID_Candidatos = c.ID_Candidatos AND perfil.Ativo=1
        JOIN Usuarios u ON u.ID_Usuarios = perfil.ID_Usuarios AND u.Ativo=1
        WHERE c.Ativo=1
    """
    params: list = []

    if sessao["tipo_usuario"] == "candidato":
        meu_id = await _obter_id_candidato_da_sessao(sessao)
        query += " AND c.ID_Candidatos=%s"
        params.append(meu_id)
    elif sessao["tipo_usuario"] in {"empresa", "recrutador"}:
        empresa = await empresa_da_sessao(sessao)
        query += " AND e.ID_Empresas=%s AND e.Ativo=1"
        params.append(empresa["ID_Empresas"])

    if id_candidato and sessao["tipo_usuario"] != "candidato":
        query += " AND c.ID_Candidatos=%s"
        params.append(id_candidato)

    if id_vaga:
        query += " AND c.ID_Vagas=%s"
        params.append(id_vaga)

    query += " ORDER BY c.CriadaEm DESC"
    candidaturas = await fetch_all(query, tuple(params))
    if sessao["tipo_usuario"] == "candidato" and candidaturas:
        # datas de cada passo, para a linha do tempo de "Minhas candidaturas"
        historico = await fetch_all(
            """SELECT h.ID_Candidaturas, h.ID_Status_Candidatura, h.CriadoEm
               FROM Candidatura_Status_Historico h
               JOIN Candidaturas c ON c.ID_Candidaturas = h.ID_Candidaturas
               WHERE c.ID_Candidatos=%s ORDER BY h.Sequencia""",
            (meu_id,),
        )
        for candidatura in candidaturas:
            candidatura["historico_status"] = [
                {"ID_Status_Candidatura": h["ID_Status_Candidatura"], "CriadoEm": h["CriadoEm"]}
                for h in historico if h["ID_Candidaturas"] == candidatura["ID_Candidaturas"]
            ]
    return candidaturas


async def _checar_acesso_candidatura(candidatura: dict, sessao: dict) -> None:
    if sessao["tipo_usuario"] == "administrador":
        return
    if sessao["tipo_usuario"] == "candidato":
        candidato = await fetch_one("SELECT * FROM Candidatos WHERE ID_Candidatos=%s", (candidatura["ID_Candidatos"],))
        if candidato and candidato["ID_Usuarios"] == sessao["id_usuario"]:
            return
    if sessao["tipo_usuario"] in {"empresa", "recrutador"}:
        vaga = await fetch_one("SELECT * FROM Vagas WHERE ID_Vagas=%s", (candidatura["ID_Vagas"],))
        if vaga:
            await checar_empresa(vaga["ID_Empresas"], sessao)
            return
    raise HTTPException(status.HTTP_403_FORBIDDEN, "Sem permissão sobre esta candidatura.")


@router.get("/candidaturas/{id_candidatura}", tags=["Candidaturas"])
async def obter_candidatura(id_candidatura: str, sessao: dict = Depends(usuario_atual)):
    candidatura = await fetch_one(
        """SELECT c.*, u.Nome AS NomeCandidato, u.ID_Usuarios AS ID_Usuario_Candidato, v.Titulo AS TituloVaga
           FROM Candidaturas c
           JOIN Candidatos perfil ON perfil.ID_Candidatos = c.ID_Candidatos
           JOIN Usuarios u ON u.ID_Usuarios = perfil.ID_Usuarios
           JOIN Vagas v ON v.ID_Vagas = c.ID_Vagas
           WHERE c.ID_Candidaturas=%s AND c.Ativo=1""",
        (id_candidatura,),
    )
    if not candidatura:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Candidatura não encontrada.")
    await _checar_acesso_candidatura(candidatura, sessao)
    etapas = await fetch_all(
        "SELECT * FROM Etapas_Processo WHERE ID_Candidaturas=%s ORDER BY Ordem", (id_candidatura,)
    )
    entrevistas = await fetch_all(
        "SELECT * FROM Entrevistas WHERE ID_Candidaturas=%s ORDER BY DataHora", (id_candidatura,)
    )
    from app.core.agenda import projetar_entrevistas
    entrevistas = await projetar_entrevistas(entrevistas)
    if sessao["tipo_usuario"] == "candidato":
        for entrevista in entrevistas:
            entrevista.pop("Observacoes",None)
    return {**candidatura, "etapas": etapas, "entrevistas": entrevistas, "respostas": await respostas_da_candidatura(id_candidatura),
            "historico_status": await historico_da_candidatura(id_candidatura)}


@router.patch("/candidaturas/{id_candidatura}/status", tags=["Candidaturas"])
async def atualizar_status_candidatura(
    id_candidatura: str, request: Request, id_status_candidatura: int = Query(ge=1, le=7), sessao: dict = Depends(exigir_tipo("empresa", "recrutador", "administrador"))
):
    candidatura = await fetch_one("SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (id_candidatura,))
    if not candidatura:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Candidatura não encontrada.")
    await _checar_acesso_candidatura(candidatura, sessao)
    await execute(
        "UPDATE Candidaturas SET ID_Status_Candidatura=%s WHERE ID_Candidaturas=%s",
        (id_status_candidatura, id_candidatura),
    )
    await registrar_status(id_candidatura, candidatura["ID_Status_Candidatura"], id_status_candidatura)

    from app.routers.ats import sync_legacy
    await sync_legacy(id_candidatura,id_status_candidatura,sessao,request)

    # notifica o candidato sobre a mudança de status (in-app + e-mail)
    novo_status = await fetch_one(
        "SELECT Descricao FROM Status_Candidatura WHERE ID_Status_Candidatura=%s", (id_status_candidatura,)
    )
    candidato = await fetch_one("SELECT * FROM Candidatos WHERE ID_Candidatos=%s", (candidatura["ID_Candidatos"],))
    vaga = await fetch_one("SELECT Titulo FROM Vagas WHERE ID_Vagas=%s", (candidatura["ID_Vagas"],))
    if candidato and novo_status and vaga:
        candidato_usuario = await fetch_one("SELECT Nome FROM Usuarios WHERE ID_Usuarios=%s", (candidato["ID_Usuarios"],))
        nome_candidato = candidato_usuario["Nome"] if candidato_usuario else "Candidato"
        await notificar_usuario(
            id_usuario=candidato["ID_Usuarios"],
            titulo="Status da candidatura atualizado",
            mensagem=f"Sua candidatura para '{vaga['Titulo']}' agora está: {novo_status['Descricao']}.",
            tipo="candidatura",
            enviar_email_fn=lambda email: email_status_candidatura_atualizado(
                email, nome_candidato, vaga["Titulo"], novo_status["Descricao"]
            ),
        )

    return await fetch_one("SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (id_candidatura,))


@router.delete("/candidaturas/{id_candidatura}", tags=["Candidaturas"])
async def cancelar_candidatura(id_candidatura: str, request: Request, sessao: dict = Depends(usuario_atual)):
    candidatura = await fetch_one("SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (id_candidatura,))
    if not candidatura:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Candidatura não encontrada.")
    await _checar_acesso_candidatura(candidatura, sessao)
    await execute(
        "UPDATE Candidaturas SET Ativo=0, DeletadoEm=NOW(), ID_Status_Candidatura=7 WHERE ID_Candidaturas=%s",
        (id_candidatura,),
    )
    await registrar_status(id_candidatura, candidatura["ID_Status_Candidatura"], 7)
    from app.routers.ats import sync_legacy
    await sync_legacy(id_candidatura,7,sessao,request)

    # quando o próprio candidato desiste, a empresa fica sabendo
    if sessao["tipo_usuario"] == "candidato" and candidatura["Ativo"]:
        vaga = await fetch_one("SELECT Titulo, ID_Empresas FROM Vagas WHERE ID_Vagas=%s", (candidatura["ID_Vagas"],))
        usuario = await fetch_one("SELECT Nome FROM Usuarios WHERE ID_Usuarios=%s", (sessao["id_usuario"],))
        if vaga:
            from app.core.organizations import responsaveis_empresa
            for responsavel in await responsaveis_empresa(vaga["ID_Empresas"]):
                await notificar_usuario(
                    id_usuario=responsavel,
                    titulo="Candidatura cancelada",
                    mensagem=f"{usuario['Nome'] if usuario else 'Um candidato'} cancelou a candidatura para '{vaga['Titulo']}'.",
                    tipo="candidatura",
                )
    return {"mensagem": "Candidatura cancelada."}


# ==================== ETAPAS DO PROCESSO ====================

class EtapaCreate(BaseModel):
    nome: str = Field(min_length=1, max_length=150)
    ordem: int = Field(ge=1, le=255)


@router.post("/candidaturas/{id_candidatura}/etapas", status_code=201, tags=["Etapas do Processo"])
async def criar_etapa(
    id_candidatura: str, dados: EtapaCreate, sessao: dict = Depends(exigir_tipo("empresa", "recrutador", "administrador"))
):
    candidatura = await fetch_one("SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (id_candidatura,))
    if not candidatura:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Candidatura não encontrada.")
    await _checar_acesso_candidatura(candidatura, sessao)

    # Avançar para uma nova etapa encerra as anteriores que ainda estavam abertas,
    # para o candidato nunca ver duas etapas "Em andamento" ao mesmo tempo.
    await execute(
        """UPDATE Etapas_Processo SET ID_Status_Etapa=3, FimEm=COALESCE(FimEm, NOW())
           WHERE ID_Candidaturas=%s AND Ordem<%s AND ID_Status_Etapa IN (1, 2)""",
        (id_candidatura, dados.ordem),
    )
    id_etapa = novo_uuid()
    await execute(
        """INSERT INTO Etapas_Processo (ID_Etapas_Processo, ID_Candidaturas, ID_Status_Etapa, Nome, Ordem, InicioEm)
           VALUES (%s, %s, 2, %s, %s, NOW())""",
        (id_etapa, id_candidatura, dados.nome, dados.ordem),
    )
    return await fetch_one("SELECT * FROM Etapas_Processo WHERE ID_Etapas_Processo=%s", (id_etapa,))


@router.patch("/etapas/{id_etapa}/concluir", tags=["Etapas do Processo"])
async def concluir_etapa(id_etapa: str, sessao: dict = Depends(exigir_tipo("empresa", "recrutador", "administrador"))):
    etapa = await fetch_one("SELECT * FROM Etapas_Processo WHERE ID_Etapas_Processo=%s", (id_etapa,))
    if not etapa:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Etapa não encontrada.")
    candidatura = await fetch_one("SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (etapa["ID_Candidaturas"],))
    await _checar_acesso_candidatura(candidatura, sessao)
    await execute(
        "UPDATE Etapas_Processo SET ID_Status_Etapa=3, FimEm=NOW() WHERE ID_Etapas_Processo=%s", (id_etapa,)
    )
    return {"mensagem": "Etapa concluída."}


@router.patch("/etapas/{id_etapa}/reabrir", tags=["Etapas do Processo"])
async def reabrir_etapa(id_etapa: str, sessao: dict = Depends(exigir_tipo("empresa", "recrutador", "administrador"))):
    etapa = await fetch_one("SELECT * FROM Etapas_Processo WHERE ID_Etapas_Processo=%s", (id_etapa,))
    if not etapa:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Etapa não encontrada.")
    candidatura = await fetch_one("SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (etapa["ID_Candidaturas"],))
    if not candidatura:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Candidatura não encontrada.")
    await _checar_acesso_candidatura(candidatura, sessao)
    await execute(
        "UPDATE Etapas_Processo SET ID_Status_Etapa=2, FimEm=NULL WHERE ID_Etapas_Processo=%s", (id_etapa,)
    )
    return {"mensagem": "Etapa reaberta."}


# ==================== ENTREVISTAS ====================

class EntrevistaCreate(BaseModel):
    id_recrutador: str
    data_hora: datetime
    tipo: str | None = Field(default=None, max_length=50)
    local_ou_link: str | None = Field(default=None, max_length=300)
    observacoes: str | None = Field(default=None, max_length=20000)


@router.post("/candidaturas/{id_candidatura}/entrevistas", status_code=201, tags=["Entrevistas"])
async def agendar_entrevista(
    id_candidatura: str, dados: EntrevistaCreate, sessao: dict = Depends(exigir_tipo("empresa", "recrutador", "administrador"))
):
    candidatura = await fetch_one("SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (id_candidatura,))
    if not candidatura:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Candidatura não encontrada.")
    await _checar_acesso_candidatura(candidatura, sessao)

    id_entrevista = novo_uuid()
    vaga = await fetch_one("SELECT ID_Empresas FROM Vagas WHERE ID_Vagas=%s", (candidatura["ID_Vagas"],))
    recrutador = await fetch_one("""SELECT r.ID_Recrutadores FROM Recrutadores r
        JOIN Usuarios u ON u.ID_Usuarios=r.ID_Usuarios AND u.Ativo=1
        WHERE r.ID_Recrutadores=%s AND r.ID_Empresas=%s AND r.Ativo=1""",
        (dados.id_recrutador, vaga["ID_Empresas"]))
    if not recrutador:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Recrutador deve estar ativo e vinculado à empresa da vaga.")
    from app.core.agenda import horario_utc, validar_conflito
    start=horario_utc(dados.data_hora)
    await validar_conflito(candidatura,dados.id_recrutador,start)
    await execute(
        """INSERT INTO Entrevistas (ID_Entrevistas, ID_Candidaturas, ID_Recrutadores, ID_Status_Entrevista,
               DataHora, Tipo, LocalOuLink, Observacoes)
           VALUES (%s, %s, %s, 1, %s, %s, %s, %s)""",
        (id_entrevista, id_candidatura, dados.id_recrutador, start,
         dados.tipo, dados.local_ou_link, dados.observacoes),
    )
    await execute("INSERT INTO Agenda_Detalhes(ID_Entrevistas,Fuso,DuracaoMin,Chave,PayloadHash) VALUES (%s,'America/Sao_Paulo',30,%s,%s)",(id_entrevista,'legado:'+id_entrevista,'0'*64))

    # notifica o candidato sobre a entrevista agendada (in-app + e-mail)
    candidato = await fetch_one("SELECT * FROM Candidatos WHERE ID_Candidatos=%s", (candidatura["ID_Candidatos"],))
    vaga = await fetch_one("SELECT Titulo FROM Vagas WHERE ID_Vagas=%s", (candidatura["ID_Vagas"],))
    if candidato and vaga:
        candidato_usuario = await fetch_one("SELECT Nome FROM Usuarios WHERE ID_Usuarios=%s", (candidato["ID_Usuarios"],))
        nome_candidato = candidato_usuario["Nome"] if candidato_usuario else "Candidato"
        data_formatada = dados.data_hora.strftime("%d/%m/%Y às %H:%M")
        await notificar_usuario(
            id_usuario=candidato["ID_Usuarios"],
            titulo="Entrevista agendada",
            mensagem=f"Uma entrevista foi agendada para a vaga '{vaga['Titulo']}' em {data_formatada}.",
            tipo="entrevista",
            enviar_email_fn=lambda email: email_entrevista_agendada(
                email, nome_candidato, vaga["Titulo"], data_formatada, dados.local_ou_link
            ),
        )

    from app.core.agenda import projetar_entrevistas
    rows=await projetar_entrevistas([await fetch_one("SELECT * FROM Entrevistas WHERE ID_Entrevistas=%s", (id_entrevista,))])
    return rows[0]


@router.get("/candidaturas/{id_candidatura}/entrevistas", tags=["Entrevistas"])
async def listar_entrevistas(id_candidatura: str, sessao: dict = Depends(usuario_atual)):
    candidatura = await fetch_one("SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (id_candidatura,))
    if not candidatura:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Candidatura não encontrada.")
    await _checar_acesso_candidatura(candidatura, sessao)
    entrevistas = await fetch_all(
        "SELECT * FROM Entrevistas WHERE ID_Candidaturas=%s ORDER BY DataHora", (id_candidatura,)
    )
    from app.core.agenda import projetar_entrevistas
    entrevistas = await projetar_entrevistas(entrevistas)
    if sessao["tipo_usuario"] == "candidato":
        for entrevista in entrevistas:
            entrevista.pop("Observacoes",None)
    return entrevistas


async def _obter_contexto_entrevista(id_entrevista: str) -> tuple[dict, dict, dict] | None:
    """Busca candidatura, candidato e vaga associados a uma entrevista, para fins de notificação."""
    entrevista = await fetch_one("SELECT * FROM Entrevistas WHERE ID_Entrevistas=%s", (id_entrevista,))
    if not entrevista:
        return None
    candidatura = await fetch_one("SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (entrevista["ID_Candidaturas"],))
    if not candidatura:
        return None
    candidato = await fetch_one("SELECT * FROM Candidatos WHERE ID_Candidatos=%s", (candidatura["ID_Candidatos"],))
    vaga = await fetch_one("SELECT Titulo FROM Vagas WHERE ID_Vagas=%s", (candidatura["ID_Vagas"],))
    if not candidato or not vaga:
        return None
    return candidato, vaga, entrevista


@router.patch("/entrevistas/{id_entrevista}/reagendar", tags=["Entrevistas"])
async def reagendar_entrevista(
    id_entrevista: str, nova_data_hora: datetime, sessao: dict = Depends(exigir_tipo("empresa", "recrutador", "administrador"))
):
    await _checar_acesso_entrevista(id_entrevista, sessao)
    from app.core.agenda import horario_utc, validar_conflito
    old = await fetch_one('SELECT * FROM Entrevistas WHERE ID_Entrevistas=%s FOR UPDATE',(id_entrevista,))
    application = await fetch_one('SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s',(old['ID_Candidaturas'],))
    detail = await fetch_one('SELECT * FROM Agenda_Detalhes WHERE ID_Entrevistas=%s FOR UPDATE',(id_entrevista,))
    await validar_conflito(application,old['ID_Recrutadores'],horario_utc(nova_data_hora),detail['DuracaoMin'] if detail else 30,id_entrevista)
    if detail:
        nova_data_hora = horario_utc(nova_data_hora)
        await execute('UPDATE Agenda_Detalhes SET Versao=Versao+1 WHERE ID_Entrevistas=%s',(id_entrevista,))
    await execute(
        "UPDATE Entrevistas SET DataHora=%s, ID_Status_Entrevista=3 WHERE ID_Entrevistas=%s",
        (nova_data_hora, id_entrevista),
    )

    contexto = await _obter_contexto_entrevista(id_entrevista)
    if contexto:
        candidato, vaga, _ = contexto
        candidato_usuario = await fetch_one("SELECT Nome FROM Usuarios WHERE ID_Usuarios=%s", (candidato["ID_Usuarios"],))
        nome_candidato = candidato_usuario["Nome"] if candidato_usuario else "Candidato"
        data_formatada = nova_data_hora.strftime("%d/%m/%Y às %H:%M")
        await notificar_usuario(
            id_usuario=candidato["ID_Usuarios"],
            titulo="Entrevista reagendada",
            mensagem=f"Sua entrevista para '{vaga['Titulo']}' foi reagendada para {data_formatada}.",
            tipo="entrevista",
            enviar_email_fn=lambda email: email_entrevista_reagendada(
                email, nome_candidato, vaga["Titulo"], data_formatada
            ),
        )

    return {"mensagem": "Entrevista reagendada."}


@router.patch("/entrevistas/{id_entrevista}/cancelar", tags=["Entrevistas"])
async def cancelar_entrevista(id_entrevista: str, sessao: dict = Depends(exigir_tipo("empresa", "recrutador", "administrador"))):
    await _checar_acesso_entrevista(id_entrevista, sessao)
    contexto = await _obter_contexto_entrevista(id_entrevista)

    await execute("UPDATE Entrevistas SET ID_Status_Entrevista=4 WHERE ID_Entrevistas=%s", (id_entrevista,))

    if contexto:
        candidato, vaga, _ = contexto
        candidato_usuario = await fetch_one("SELECT Nome FROM Usuarios WHERE ID_Usuarios=%s", (candidato["ID_Usuarios"],))
        nome_candidato = candidato_usuario["Nome"] if candidato_usuario else "Candidato"
        await notificar_usuario(
            id_usuario=candidato["ID_Usuarios"],
            titulo="Entrevista cancelada",
            mensagem=f"Sua entrevista para '{vaga['Titulo']}' foi cancelada.",
            tipo="entrevista",
            enviar_email_fn=lambda email: email_entrevista_cancelada(email, nome_candidato, vaga["Titulo"]),
        )

    return {"mensagem": "Entrevista cancelada."}


@router.patch("/entrevistas/{id_entrevista}/realizar", tags=["Entrevistas"])
async def marcar_entrevista_realizada(id_entrevista: str, sessao: dict = Depends(exigir_tipo("empresa", "recrutador", "administrador"))):
    await _checar_acesso_entrevista(id_entrevista, sessao)
    await execute("UPDATE Entrevistas SET ID_Status_Entrevista=2 WHERE ID_Entrevistas=%s", (id_entrevista,))
    return {"mensagem": "Entrevista marcada como realizada."}


async def _checar_acesso_entrevista(id_entrevista: str, sessao: dict) -> None:
    entrevista = await fetch_one("SELECT * FROM Entrevistas WHERE ID_Entrevistas=%s", (id_entrevista,))
    if not entrevista:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Entrevista não encontrada.")
    candidatura = await fetch_one(
        "SELECT * FROM Candidaturas WHERE ID_Candidaturas=%s", (entrevista["ID_Candidaturas"],)
    )
    if not candidatura:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Candidatura não encontrada.")
    await _checar_acesso_candidatura(candidatura, sessao)
