"""
Upload de foto de perfil (Usuario) e logo (Empresa).
"""
from app.core.routes import AtomicRouter as APIRouter

from fastapi import Depends, UploadFile, File, HTTPException, status
from fastapi.responses import FileResponse
from pathlib import Path
import re

from app.db.database import fetch_one, fetch_all, execute
from app.core.deps import usuario_atual
from app.core.access import empresa_da_sessao
from app.core.access import checar_leitura_candidato, checar_dono_candidato
from app.core.upload import salvar_arquivo
from app.core.certificados import liberar_imagem_certificado
from app.core.config import settings

router = APIRouter(prefix="/uploads", tags=["Uploads"])


@router.get("/fotos/{nome_arquivo}")
async def foto_privada(nome_arquivo: str, sessao: dict = Depends(usuario_atual)):
    if not re.fullmatch(r"[a-f0-9]{64}\.(jpg|jpeg|png|webp)", nome_arquivo):
        raise HTTPException(404, "Foto não encontrada.")
    url = f"/uploads/fotos/{nome_arquivo}"
    usuario = await fetch_one("SELECT ID_Usuarios FROM Usuarios WHERE FotoUrl=%s AND Ativo=1 AND ID_Usuarios=%s", (url, sessao["id_usuario"]))
    if not usuario:
        # Arquivos deduplicados podem ser referenciados por vários proprietários.
        owners = await fetch_all("SELECT ID_Usuarios FROM Usuarios WHERE FotoUrl=%s AND Ativo=1", (url,))
        for owner in owners:
            if sessao["tipo_usuario"] == "administrador":
                usuario = owner
                break
            candidato = await fetch_one("SELECT ID_Candidatos FROM Candidatos WHERE ID_Usuarios=%s AND Ativo=1", (owner["ID_Usuarios"],))
            if candidato:
                try:
                    await checar_leitura_candidato(candidato["ID_Candidatos"], sessao)
                    usuario = owner
                    break
                except HTTPException:
                    continue
    if not usuario:
        raise HTTPException(404, "Foto não encontrada.")
    caminho = Path(settings.UPLOAD_DIR) / "fotos" / nome_arquivo
    if not caminho.is_file():
        raise HTTPException(404, "Foto não encontrada.")
    return FileResponse(caminho, headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"})


@router.get("/certificados/{nome_arquivo}")
async def imagem_certificado(nome_arquivo: str, sessao: dict = Depends(usuario_atual)):
    """Imagem do certificado: só o dono, a administração e a empresa que recebeu a candidatura."""
    if not re.fullmatch(r"[a-f0-9]{64}\.png", nome_arquivo):
        raise HTTPException(404, "Certificado não encontrado.")
    url = f"/uploads/certificados/{nome_arquivo}"
    donos = await fetch_all(
        """SELECT DISTINCT f.ID_Candidatos FROM Formacoes f JOIN Candidatos c ON c.ID_Candidatos=f.ID_Candidatos AND c.Ativo=1
           WHERE f.CertificadoUrl=%s""", (url,))
    liberado = False
    for dono in donos:
        # Arquivos deduplicados podem pertencer a vários candidatos: basta ter acesso a um deles.
        try:
            if sessao["tipo_usuario"] == "administrador":
                liberado = True
            else:
                await checar_leitura_candidato(dono["ID_Candidatos"], sessao)
                liberado = True
        except HTTPException:
            continue
        break
    caminho = Path(settings.UPLOAD_DIR) / "certificados" / nome_arquivo
    # Mesmo 404 para inexistência e falta de acesso: não revelar arquivos de terceiros.
    if not liberado or not caminho.is_file():
        raise HTTPException(404, "Certificado não encontrado.")
    return FileResponse(caminho, media_type="image/png", headers={
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox"})


@router.post("/certificado/{id_formacao}")
async def enviar_imagem_certificado(id_formacao: str, arquivo: UploadFile = File(...), sessao: dict = Depends(usuario_atual)):
    formacao = await fetch_one("SELECT ID_Formacoes,ID_Candidatos,Nivel,CertificadoUrl FROM Formacoes WHERE ID_Formacoes=%s", (id_formacao,))
    if not formacao:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Certificado não encontrado.")
    await checar_dono_candidato(formacao["ID_Candidatos"], sessao)
    if formacao["Nivel"] != "Certificado":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "A imagem só pode ser anexada a um certificado.")
    info = await salvar_arquivo(arquivo, "certificados")
    await execute("UPDATE Formacoes SET CertificadoUrl=%s WHERE ID_Formacoes=%s", (info["url"], id_formacao))
    if formacao.get("CertificadoUrl") and formacao["CertificadoUrl"] != info["url"]:
        await liberar_imagem_certificado(formacao["CertificadoUrl"])
    return info


@router.delete("/certificado/{id_formacao}")
async def remover_imagem_certificado(id_formacao: str, sessao: dict = Depends(usuario_atual)):
    formacao = await fetch_one("SELECT ID_Formacoes,ID_Candidatos,CertificadoUrl FROM Formacoes WHERE ID_Formacoes=%s", (id_formacao,))
    if not formacao:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Certificado não encontrado.")
    await checar_dono_candidato(formacao["ID_Candidatos"], sessao)
    await execute("UPDATE Formacoes SET CertificadoUrl=NULL WHERE ID_Formacoes=%s", (id_formacao,))
    await liberar_imagem_certificado(formacao.get("CertificadoUrl"))
    return {"mensagem": "Imagem do certificado removida."}


@router.get("/curriculos/{nome_arquivo}")
async def baixar_curriculo(nome_arquivo: str, preview: bool = False, sessao: dict = Depends(usuario_atual)):
    if not re.fullmatch(r"[a-f0-9]{64}\.(pdf|doc|docx)", nome_arquivo):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Currículo não encontrado.")

    url = f"/uploads/curriculos/{nome_arquivo}"
    if sessao["tipo_usuario"] == "administrador":
        curriculo = await fetch_one(
            """SELECT cr.ID_Curriculos FROM Curriculos cr JOIN Candidatos c ON c.ID_Candidatos=cr.ID_Candidatos AND c.Ativo=1
               WHERE cr.ArquivoUrl=%s LIMIT 1""", (url,)
        )
    elif sessao["tipo_usuario"] == "candidato":
        curriculo = await fetch_one(
            """SELECT cr.ID_Curriculos FROM Curriculos cr
               JOIN Candidatos c ON c.ID_Candidatos=cr.ID_Candidatos AND c.Ativo=1
               WHERE cr.ArquivoUrl=%s AND c.ID_Usuarios=%s LIMIT 1""",
            (url, sessao["id_usuario"]),
        )
    elif sessao["tipo_usuario"] in {"empresa", "recrutador"}:
        empresa = await empresa_da_sessao(sessao)
        # Acesso somente ao arquivo que o candidato anexou à candidatura desta empresa.
        curriculo = await fetch_one(
            """SELECT cr.ID_Curriculos FROM Curriculos cr
               JOIN Candidatos c ON c.ID_Candidatos=cr.ID_Candidatos AND c.Ativo=1
               JOIN Candidaturas ca ON ca.ID_Candidatos=cr.ID_Candidatos
                 AND ca.CurriculoUrl=cr.ArquivoUrl AND ca.Ativo=1
               JOIN Vagas v ON v.ID_Vagas=ca.ID_Vagas
               JOIN Empresas e ON e.ID_Empresas=v.ID_Empresas AND e.Ativo=1
               WHERE cr.ArquivoUrl=%s AND e.ID_Empresas=%s LIMIT 1""",
            (url, empresa["ID_Empresas"]),
        )
    else:
        curriculo = None

    # Mesmo 404 para inexistência e falta de acesso: não revelar arquivos de terceiros.
    caminho = Path(settings.UPLOAD_DIR) / "curriculos" / nome_arquivo
    if not curriculo or not caminho.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Currículo não encontrado.")
    return FileResponse(
        caminho,
        filename=nome_arquivo,
        content_disposition_type="inline" if preview and nome_arquivo.endswith(".pdf") else "attachment",
        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox"},
    )


@router.post("/foto-perfil")
async def enviar_foto_perfil(arquivo: UploadFile = File(...), sessao: dict = Depends(usuario_atual)):
    info = await salvar_arquivo(arquivo, "fotos")
    await execute(
        """UPDATE Usuarios SET FotoUrl=%s, FotoTamanhoBytes=%s, FotoTipoMime=%s, FotoHash=%s
           WHERE ID_Usuarios=%s""",
        (info["url"], info["tamanho_bytes"], info["tipo_mime"], info["hash"], sessao["id_usuario"]),
    )
    return info


@router.post("/logo-empresa/{id_empresa}")
async def enviar_logo_empresa(
    id_empresa: str, arquivo: UploadFile = File(...), sessao: dict = Depends(usuario_atual)
):
    empresa = await fetch_one("SELECT * FROM Empresas WHERE ID_Empresas=%s", (id_empresa,))
    if not empresa:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Empresa não encontrada.")
    if empresa["ID_Usuarios"] != sessao["id_usuario"] and sessao["tipo_usuario"] != "administrador":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sem permissão sobre esta empresa.")

    info = await salvar_arquivo(arquivo, "logos")
    await execute(
        """UPDATE Empresas SET LogoUrl=%s, LogoTamanhoBytes=%s, LogoTipoMime=%s, LogoHash=%s
           WHERE ID_Empresas=%s""",
        (info["url"], info["tamanho_bytes"], info["tipo_mime"], info["hash"], id_empresa),
    )
    return info
