"""Perguntas de triagem da vaga (até 5) e respostas dadas pelo candidato ao se candidatar."""
from typing import Literal

from fastapi import Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field

from app.core.deps import usuario_atual, usuario_opcional
from app.core.routes import AtomicRouter
from app.core.security import novo_uuid
from app.db.database import execute, fetch_all, fetch_one
from app.routers.vagas import _checar_dono_vaga

router = AtomicRouter(tags=["Perguntas de triagem"])

MAX_PERGUNTAS = 5


class Pergunta(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    pergunta: str = Field(min_length=5, max_length=300)
    tipo: Literal["sim_nao", "texto"] = "sim_nao"
    obrigatoria: bool = True


class Resposta(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id_pergunta: str = Field(min_length=36, max_length=36)
    resposta: str = Field(min_length=1, max_length=1000)


async def perguntas_da_vaga(id_vaga: str) -> list[dict]:
    return await fetch_all(
        "SELECT ID_Pergunta,Pergunta,Tipo,Obrigatoria,Ordem FROM Vaga_Perguntas WHERE ID_Vagas=%s ORDER BY Ordem",
        (id_vaga,),
    )


@router.get("/vagas/{id_vaga}/perguntas")
async def listar_perguntas(id_vaga: str, sessao=Depends(usuario_opcional)):
    vaga = await fetch_one("SELECT ID_Empresas,ID_Status_Vaga FROM Vagas WHERE ID_Vagas=%s AND Ativo=1", (id_vaga,))
    if not vaga:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vaga não encontrada.")
    if vaga["ID_Status_Vaga"] != 2:
        # Rascunho/pausada/encerrada: só quem gerencia a vaga vê as perguntas.
        if not sessao:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Vaga não encontrada.")
        await _checar_dono_vaga(id_vaga, sessao)
    return await perguntas_da_vaga(id_vaga)


@router.put("/vagas/{id_vaga}/perguntas")
async def salvar_perguntas(id_vaga: str, perguntas: list[Pergunta], sessao=Depends(usuario_atual)):
    await _checar_dono_vaga(id_vaga, sessao)
    if len(perguntas) > MAX_PERGUNTAS:
        raise HTTPException(422, f"Use no máximo {MAX_PERGUNTAS} perguntas.")
    atuais = await perguntas_da_vaga(id_vaga)
    novas = [(p.pergunta, p.tipo, p.obrigatoria) for p in perguntas]
    if novas == [(a["Pergunta"], a["Tipo"], bool(a["Obrigatoria"])) for a in atuais]:
        return atuais
    respondidas = await fetch_one(
        """SELECT COUNT(*) AS total FROM Candidatura_Respostas r
        JOIN Vaga_Perguntas p ON p.ID_Pergunta=r.ID_Pergunta WHERE p.ID_Vagas=%s""",
        (id_vaga,),
    )
    if respondidas["total"]:
        # Trocar perguntas já respondidas mudaria o sentido das respostas guardadas.
        raise HTTPException(status.HTTP_409_CONFLICT, "Já há candidaturas com respostas; as perguntas desta vaga não podem mais mudar.")
    await execute("DELETE FROM Vaga_Perguntas WHERE ID_Vagas=%s", (id_vaga,))
    for ordem, p in enumerate(perguntas, start=1):
        await execute(
            "INSERT INTO Vaga_Perguntas(ID_Pergunta,ID_Vagas,Pergunta,Tipo,Obrigatoria,Ordem) VALUES (%s,%s,%s,%s,%s,%s)",
            (novo_uuid(), id_vaga, p.pergunta, p.tipo, p.obrigatoria, ordem),
        )
    return await perguntas_da_vaga(id_vaga)


async def validar_respostas(id_vaga: str, respostas: list[Resposta]) -> list[tuple[str, str]]:
    """Confere as respostas com as perguntas da vaga; devolve (id_pergunta, resposta) prontas para gravar."""
    perguntas = {p["ID_Pergunta"]: p for p in await perguntas_da_vaga(id_vaga)}
    dadas = {}
    for r in respostas:
        pergunta = perguntas.get(r.id_pergunta)
        if not pergunta or r.id_pergunta in dadas:
            raise HTTPException(422, "Resposta para pergunta inválida ou repetida.")
        if pergunta["Tipo"] == "sim_nao" and r.resposta not in ("Sim", "Não"):
            raise HTTPException(422, "Responda com Sim ou Não.")
        dadas[r.id_pergunta] = r.resposta
    faltando = [p["Pergunta"] for p in perguntas.values() if p["Obrigatoria"] and p["ID_Pergunta"] not in dadas]
    if faltando:
        raise HTTPException(422, "Responda às perguntas obrigatórias da vaga: " + "; ".join(faltando))
    return list(dadas.items())


async def gravar_respostas(id_candidatura: str, respostas: list[tuple[str, str]]) -> None:
    for id_pergunta, resposta in respostas:
        await execute(
            "INSERT INTO Candidatura_Respostas(ID_Resposta,ID_Candidaturas,ID_Pergunta,Resposta) VALUES (%s,%s,%s,%s)",
            (novo_uuid(), id_candidatura, id_pergunta, resposta),
        )


async def respostas_da_candidatura(id_candidatura: str) -> list[dict]:
    return await fetch_all(
        """SELECT p.Pergunta,p.Tipo,r.Resposta FROM Candidatura_Respostas r
        JOIN Vaga_Perguntas p ON p.ID_Pergunta=r.ID_Pergunta WHERE r.ID_Candidaturas=%s ORDER BY p.Ordem""",
        (id_candidatura,),
    )
