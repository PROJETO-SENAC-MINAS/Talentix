"""Limpeza das fotos de certificado quando deixam de ser usadas.

Os arquivos são deduplicados por hash: dois certificados podem apontar para o mesmo arquivo,
então ele só é apagado do disco quando nenhuma formação o referencia mais.
"""
from app.core.upload import remover_arquivo
from app.db.database import after_commit, fetch_one


async def liberar_imagem_certificado(url):
    """Agenda a remoção do arquivo (após o commit) se nenhuma formação o usa."""
    if not url:
        return
    em_uso = await fetch_one("SELECT ID_Formacoes FROM Formacoes WHERE CertificadoUrl=%s LIMIT 1", (url,))
    if not em_uso:
        await after_commit(lambda u=url: remover_arquivo(u))
