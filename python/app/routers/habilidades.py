"""
CRUD de Habilidades e Idiomas (catálogos) + associações Candidato_Habilidades
e Candidato_Idiomas.
"""
from app.core.routes import AtomicRouter as APIRouter

from fastapi import Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.db.database import fetch_one, fetch_all, execute
from app.core.security import novo_uuid
from app.core.deps import usuario_atual, exigir_tipo
from app.core.access import checar_leitura_candidato, checar_dono_candidato, checar_habilidade_ativa
from app.core.nomes_habilidades import limpar_nome_habilidade, chave_habilidade

router = APIRouter(tags=["Habilidades e Idiomas"])


# ==================== HABILIDADES (catálogo) ====================

class HabilidadeCreate(BaseModel):
    nome: str = Field(min_length=1, max_length=100)
    categoria: str | None = Field(default=None, max_length=100)


@router.post("/habilidades", status_code=201, tags=["Habilidades"])
async def criar_habilidade(
    dados: HabilidadeCreate, sessao: dict = Depends(exigir_tipo("candidato", "empresa", "recrutador", "administrador"))
):
    # "Linguagem: HTML" vira "HTML"; a collation do banco já ignora maiúsculas e acentos.
    nome = limpar_nome_habilidade(dados.nome)
    existente = await fetch_one("SELECT * FROM Habilidades WHERE Nome=%s", (nome,))
    if existente:
        if not existente["Ativo"]:
            raise HTTPException(status.HTTP_409_CONFLICT, "Esta habilidade foi desativada pelo administrador.")
        return existente
    id_hab = novo_uuid()
    await execute(
        "INSERT INTO Habilidades (ID_Habilidades, Nome, Categoria) VALUES (%s, %s, %s)",
        (id_hab, nome, dados.categoria),
    )
    return await fetch_one("SELECT * FROM Habilidades WHERE ID_Habilidades=%s", (id_hab,))


@router.get("/habilidades", tags=["Habilidades"])
async def listar_habilidades(categoria: str | None = None, busca: str | None = None):
    query = "SELECT * FROM Habilidades WHERE Ativo=1"
    params: list = []
    if categoria:
        query += " AND Categoria=%s"
        params.append(categoria)
    if busca:
        query += " AND Nome LIKE %s"
        params.append(f"%{busca}%")
    query += " ORDER BY Nome"
    return await fetch_all(query, tuple(params))


@router.delete("/habilidades/{id_habilidade}", tags=["Habilidades"])
async def desativar_habilidade(id_habilidade: str, sessao: dict = Depends(exigir_tipo("administrador"))):
    await execute("UPDATE Habilidades SET Ativo=0 WHERE ID_Habilidades=%s", (id_habilidade,))
    return {"mensagem": "Habilidade desativada."}


# ==================== CANDIDATO x HABILIDADE ====================

class CandidatoHabilidadeCreate(BaseModel):
    id_habilidade: str
    nivel: int | None = Field(default=None, ge=0, le=255)
    anos_experiencia: int | None = Field(default=None, ge=0, le=80)


async def _checar_dono_candidato(id_candidato: str, sessao: dict) -> None:
    await checar_dono_candidato(id_candidato, sessao)


async def checar_habilidade_repetida(id_candidato: str, id_habilidade: str) -> None:
    """Recusa uma habilidade que o candidato já tem com outro nome ("Linguagem: HTML" e "HTML")."""
    nova = await fetch_one("SELECT Nome FROM Habilidades WHERE ID_Habilidades=%s", (id_habilidade,))
    atuais = await fetch_all(
        """SELECT h.Nome FROM Candidato_Habilidades ch
           JOIN Habilidades h ON h.ID_Habilidades = ch.ID_Habilidades
           WHERE ch.ID_Candidatos=%s""",
        (id_candidato,),
    )
    chave = chave_habilidade(nova["Nome"]) if nova else ""
    repetida = next((h["Nome"] for h in atuais if chave_habilidade(h["Nome"]) == chave), None)
    if repetida:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Você já tem “{limpar_nome_habilidade(repetida)}” nas habilidades técnicas.",
        )


@router.post("/candidatos/{id_candidato}/habilidades", status_code=201, tags=["Habilidades"])
async def adicionar_habilidade_candidato(
    id_candidato: str, dados: CandidatoHabilidadeCreate, sessao: dict = Depends(usuario_atual)
):
    await _checar_dono_candidato(id_candidato, sessao)
    await checar_habilidade_ativa(dados.id_habilidade)
    await checar_habilidade_repetida(id_candidato, dados.id_habilidade)
    id_ch = novo_uuid()
    await execute(
        """INSERT INTO Candidato_Habilidades (ID_Candidato_Habilidades, ID_Candidatos, ID_Habilidades, Nivel, AnosExperiencia)
           VALUES (%s, %s, %s, %s, %s)""",
        (id_ch, id_candidato, dados.id_habilidade, dados.nivel, dados.anos_experiencia),
    )
    return await fetch_one("SELECT * FROM Candidato_Habilidades WHERE ID_Candidato_Habilidades=%s", (id_ch,))


@router.get("/candidatos/{id_candidato}/habilidades", tags=["Habilidades"])
async def listar_habilidades_candidato(id_candidato: str, sessao: dict = Depends(usuario_atual)):
    await checar_leitura_candidato(id_candidato, sessao)
    return await fetch_all(
        """SELECT ch.*, h.Nome AS NomeHabilidade, h.Categoria
           FROM Candidato_Habilidades ch
           JOIN Habilidades h ON h.ID_Habilidades = ch.ID_Habilidades AND h.Ativo=1
           WHERE ch.ID_Candidatos=%s""",
        (id_candidato,),
    )


@router.delete("/candidatos/{id_candidato}/habilidades/{id_candidato_habilidade}", tags=["Habilidades"])
async def remover_habilidade_candidato(
    id_candidato: str, id_candidato_habilidade: str, sessao: dict = Depends(usuario_atual)
):
    await _checar_dono_candidato(id_candidato, sessao)
    await execute(
        "DELETE FROM Candidato_Habilidades WHERE ID_Candidato_Habilidades=%s AND ID_Candidatos=%s",
        (id_candidato_habilidade, id_candidato),
    )
    return {"mensagem": "Habilidade removida do perfil."}


# ==================== IDIOMAS (catálogo) ====================

class IdiomaCreate(BaseModel):
    nome: str = Field(min_length=1, max_length=100)


@router.post("/idiomas", status_code=201, tags=["Idiomas"])
async def criar_idioma(dados: IdiomaCreate, sessao: dict = Depends(exigir_tipo("administrador"))):
    existente = await fetch_one("SELECT * FROM Idiomas WHERE Nome=%s", (dados.nome,))
    if existente:
        return existente
    id_idioma = novo_uuid()
    await execute("INSERT INTO Idiomas (ID_Idiomas, Nome) VALUES (%s, %s)", (id_idioma, dados.nome))
    return await fetch_one("SELECT * FROM Idiomas WHERE ID_Idiomas=%s", (id_idioma,))


@router.get("/idiomas", tags=["Idiomas"])
async def listar_idiomas():
    return await fetch_all("SELECT * FROM Idiomas ORDER BY Nome")


# ==================== CANDIDATO x IDIOMA ====================

class CandidatoIdiomaCreate(BaseModel):
    id_idioma: str
    nivel: str | None = Field(default=None, max_length=50)


@router.post("/candidatos/{id_candidato}/idiomas", status_code=201, tags=["Idiomas"])
async def adicionar_idioma_candidato(
    id_candidato: str, dados: CandidatoIdiomaCreate, sessao: dict = Depends(usuario_atual)
):
    await _checar_dono_candidato(id_candidato, sessao)
    id_ci = novo_uuid()
    await execute(
        """INSERT INTO Candidato_Idiomas (ID_Candidato_Idiomas, ID_Candidatos, ID_Idiomas, Nivel)
           VALUES (%s, %s, %s, %s)""",
        (id_ci, id_candidato, dados.id_idioma, dados.nivel),
    )
    return await fetch_one("SELECT * FROM Candidato_Idiomas WHERE ID_Candidato_Idiomas=%s", (id_ci,))


@router.get("/candidatos/{id_candidato}/idiomas", tags=["Idiomas"])
async def listar_idiomas_candidato(id_candidato: str, sessao: dict = Depends(usuario_atual)):
    await checar_leitura_candidato(id_candidato, sessao)
    return await fetch_all(
        """SELECT ci.*, i.Nome AS NomeIdioma
           FROM Candidato_Idiomas ci
           JOIN Idiomas i ON i.ID_Idiomas = ci.ID_Idiomas
           WHERE ci.ID_Candidatos=%s""",
        (id_candidato,),
    )


@router.delete("/candidatos/{id_candidato}/idiomas/{id_candidato_idioma}", tags=["Idiomas"])
async def remover_idioma_candidato(id_candidato: str, id_candidato_idioma: str, sessao: dict = Depends(usuario_atual)):
    await _checar_dono_candidato(id_candidato, sessao)
    await execute(
        "DELETE FROM Candidato_Idiomas WHERE ID_Candidato_Idiomas=%s AND ID_Candidatos=%s",
        (id_candidato_idioma, id_candidato),
    )
    return {"mensagem": "Idioma removido do perfil."}


@router.put("/candidatos/{id_candidato}/idiomas/{id_candidato_idioma}", tags=["Idiomas"])
async def editar_idioma_candidato(id_candidato: str, id_candidato_idioma: str, dados: CandidatoIdiomaCreate, sessao=Depends(usuario_atual)):
    await _checar_dono_candidato(id_candidato, sessao)
    if not await fetch_one("SELECT ID_Idiomas FROM Idiomas WHERE ID_Idiomas=%s", (dados.id_idioma,)):
        raise HTTPException(422, "Idioma não cadastrado no catálogo.")
    if not await fetch_one("SELECT ID_Candidato_Idiomas FROM Candidato_Idiomas WHERE ID_Candidato_Idiomas=%s AND ID_Candidatos=%s", (id_candidato_idioma, id_candidato)):
        raise HTTPException(404, "Idioma não encontrado no perfil.")
    await execute("UPDATE Candidato_Idiomas SET ID_Idiomas=%s,Nivel=%s WHERE ID_Candidato_Idiomas=%s AND ID_Candidatos=%s", (dados.id_idioma, dados.nivel, id_candidato_idioma, id_candidato))
    return {"mensagem": "Idioma atualizado."}
