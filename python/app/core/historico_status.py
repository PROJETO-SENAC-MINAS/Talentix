"""
Histórico de status da candidatura (migration 010).

Toda mudança de status passa por aqui, para a linha do tempo do candidato
mostrar quando cada etapa aconteceu.
"""
from app.db.database import fetch_all, fetch_one, execute
from app.core.security import novo_uuid


async def registrar_status(id_candidatura: str, status_anterior: int | None, status_novo: int) -> None:
    """Grava o novo status quando ele muda (status_anterior None = candidatura nova)."""
    if status_anterior is not None and int(status_anterior) == int(status_novo):
        return
    ultima = await fetch_one(
        "SELECT COALESCE(MAX(Sequencia), 0) AS Ultima FROM Candidatura_Status_Historico WHERE ID_Candidaturas=%s",
        (id_candidatura,),
    )
    await execute(
        """INSERT INTO Candidatura_Status_Historico (ID_Historico, ID_Candidaturas, ID_Status_Candidatura, Sequencia)
           VALUES (%s, %s, %s, %s)""",
        (novo_uuid(), id_candidatura, status_novo, int(ultima["Ultima"]) + 1),
    )


async def historico_da_candidatura(id_candidatura: str) -> list[dict]:
    return await fetch_all(
        """SELECT ID_Status_Candidatura, CriadoEm FROM Candidatura_Status_Historico
           WHERE ID_Candidaturas=%s ORDER BY Sequencia""",
        (id_candidatura,),
    )
