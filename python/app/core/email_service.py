"""
Serviço de envio de e-mails via SMTP genérico (Gmail, Outlook, etc.).
Envio via smtplib em thread, após o commit das operações.
Falhas de e-mail NUNCA devem quebrar o fluxo principal da API — por isso
todas as chamadas são envolvidas em try/except e apenas logadas.
"""
import logging
import re
import smtplib
import ssl
from html import escape as escape_html, unescape
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from app.core.config import settings

logger = logging.getLogger("talentix.email")


# Layout dos e-mails com a identidade do Talentix. Só HTML com tabelas e estilos inline (os clientes
# de e-mail não carregam fontes nem CSS externos): o ícone é desenhado com uma célula marinho e o "T" creme.
_FONTE_TEXTO = "Arial,Helvetica,sans-serif"
_FONTE_TITULO = "Georgia,'Times New Roman',serif"


def _layout_email(corpo_html: str) -> str:
    return f"""<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>Talentix</title>
<style>a{{color:#7E3825}}p{{margin:0 0 14px}}</style></head>
<body style="margin:0;padding:0;background:#F8F5F0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8F5F0;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;">
<tr><td style="padding:0 4px 16px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td width="36" height="36" align="center" valign="middle" style="width:36px;height:36px;background:#172B36;border-radius:9px;color:#F1EDE3;font-family:{_FONTE_TITULO};font-size:22px;font-weight:bold;line-height:36px;">T</td>
<td style="padding-left:10px;font-family:{_FONTE_TITULO};font-size:24px;font-weight:bold;color:#24211E;">Talentix</td>
</tr></table></td></tr>
<tr><td style="background:#FFFDF9;border:1px solid #D8D0C7;border-radius:12px;padding:28px;font-family:{_FONTE_TEXTO};font-size:16px;line-height:1.6;color:#3B3631;">
{corpo_html}
</td></tr>
<tr><td style="padding:16px 4px 0;font-family:{_FONTE_TEXTO};font-size:13px;line-height:1.5;color:#665F58;">
Você recebeu esta mensagem automática porque tem uma conta no Talentix. Se não reconhece este aviso, ignore este e-mail.
</td></tr>
</table></td></tr></table>
</body></html>"""


def _texto_simples(corpo_html: str) -> str:
    """Versão em texto puro (clientes sem HTML e filtros de spam): links viram "texto (endereço)"."""
    texto = re.sub(r'<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>', r"\2 (\1)", corpo_html, flags=re.S)
    texto = re.sub(r"</p>|<br ?/?>", "\n", texto)
    texto = unescape(re.sub(r"<[^>]+>", "", texto))
    linhas = [re.sub(r"[ \t]+", " ", linha).strip() for linha in texto.splitlines()]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(linhas)).strip() + "\n\n— Talentix"


def _montar_mensagem(destinatario: str, assunto: str, corpo_html: str) -> MIMEMultipart:
    msg = MIMEMultipart("alternative")
    msg["Subject"] = assunto
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = destinatario
    # Texto puro primeiro e HTML por último: os clientes preferem a última parte que conseguem exibir.
    msg.attach(MIMEText(_texto_simples(corpo_html), "plain", "utf-8"))
    msg.attach(MIMEText(_layout_email(corpo_html), "html", "utf-8"))
    return msg


def enviar_email(destinatario: str, assunto: str, corpo_html: str) -> bool:
    """
    Envia um e-mail de forma síncrona via SMTP.
    Retorna True se enviado com sucesso, False em caso de falha (não lança exceção).
    """
    if not settings.SMTP_ENABLED:
        logger.info('Envio SMTP desativado.')
        return False

    try:
        msg = _montar_mensagem(destinatario, assunto, corpo_html)
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as servidor:
            servidor.starttls(context=ssl.create_default_context())
            servidor.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            servidor.sendmail(settings.SMTP_FROM_EMAIL, [destinatario], msg.as_string())
        logger.info('Mensagem aceita pelo servidor SMTP.')
        return True
    except Exception as erro:
        logger.warning('Falha SMTP.', extra={'smtp_error_type':type(erro).__name__})
        return False


# ============================================================================
# Templates de e-mail para cada evento do sistema (espelham as Notificacoes)
# ============================================================================


def email_alerta_busca(destinatario: str, nome_busca: str, titulo_vaga: str) -> bool:
    subject = ("Nova vaga: " + titulo_vaga).replace("\r", "").replace("\n", " ")
    return enviar_email(destinatario, subject,
        f"<p>Uma nova vaga corresponde à busca <strong>{escape_html(nome_busca)}</strong>:</p>"
        f"<p>{escape_html(titulo_vaga)}</p><p>Acesse seu painel Talentix. Você pode pausar o alerta em Buscas salvas.</p>")

def email_nova_candidatura(destinatario: str, nome_empresa: str, titulo_vaga: str, nome_candidato: str) -> bool:
    assunto = f"Nova candidatura recebida: {titulo_vaga}"
    corpo = f"""
    <p>Olá, {escape_html(nome_empresa)}!</p>
    <p><strong>{escape_html(nome_candidato)}</strong> se candidatou à vaga <strong>{escape_html(titulo_vaga)}</strong>.</p>
    <p>Acesse o painel do Talentix para revisar o perfil do candidato.</p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_status_candidatura_atualizado(destinatario: str, nome_candidato: str, titulo_vaga: str, novo_status: str) -> bool:
    assunto = f"Atualização da sua candidatura: {titulo_vaga}"
    corpo = f"""
    <p>Olá, {escape_html(nome_candidato)}!</p>
    <p>Sua candidatura para <strong>{escape_html(titulo_vaga)}</strong> mudou de status para: <strong>{escape_html(novo_status)}</strong>.</p>
    <p>Acesse o Talentix para mais detalhes.</p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_entrevista_agendada(destinatario: str, nome_candidato: str, titulo_vaga: str, data_hora_formatada: str, local_ou_link: str | None) -> bool:
    assunto = f"Entrevista agendada: {titulo_vaga}"
    local_html = f"<p>Local/Link: {escape_html(local_ou_link)}</p>" if local_ou_link else ""
    corpo = f"""
    <p>Olá, {escape_html(nome_candidato)}!</p>
    <p>Uma entrevista foi agendada para a vaga <strong>{escape_html(titulo_vaga)}</strong>.</p>
    <p>Data e horário: <strong>{escape_html(data_hora_formatada)}</strong></p>
    {local_html}
    """
    return enviar_email(destinatario, assunto, corpo)


def email_entrevista_reagendada(destinatario: str, nome_candidato: str, titulo_vaga: str, nova_data_hora_formatada: str) -> bool:
    assunto = f"Entrevista reagendada: {titulo_vaga}"
    corpo = f"""
    <p>Olá, {escape_html(nome_candidato)}!</p>
    <p>Sua entrevista para a vaga <strong>{escape_html(titulo_vaga)}</strong> foi reagendada.</p>
    <p>Nova data e horário: <strong>{escape_html(nova_data_hora_formatada)}</strong></p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_entrevista_cancelada(destinatario: str, nome_candidato: str, titulo_vaga: str) -> bool:
    assunto = f"Entrevista cancelada: {titulo_vaga}"
    corpo = f"""
    <p>Olá, {escape_html(nome_candidato)}!</p>
    <p>Sua entrevista para a vaga <strong>{escape_html(titulo_vaga)}</strong> foi cancelada.</p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_nova_mensagem(destinatario: str, nome_remetente: str) -> bool:
    assunto = f"Nova mensagem de {nome_remetente}"
    corpo = f"""
    <p>Você recebeu uma nova mensagem de <strong>{escape_html(nome_remetente)}</strong> no Talentix.</p>
    <p>Acesse o Talentix para ler e responder.</p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_denuncia_recebida(destinatario: str, motivo: str) -> bool:
    assunto = "Nova denúncia registrada"
    corpo = f"""
    <p>Uma nova denúncia foi registrada na plataforma.</p>
    <p>Motivo: <strong>{escape_html(motivo)}</strong></p>
    <p>Acesse o painel administrativo para revisar.</p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_denuncia_resolvida(destinatario: str, motivo: str, novo_status: str) -> bool:
    assunto = "Sua denúncia foi analisada"
    corpo = f"""
    <p>Olá!</p>
    <p>Sua denúncia sobre "<strong>{escape_html(motivo)}</strong>" foi analisada.</p>
    <p>Status final: <strong>{escape_html(novo_status)}</strong></p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_recomendacao_curso(destinatario: str, nome_candidato: str, titulo_curso: str, motivo: str | None) -> bool:
    assunto = "Nova recomendação de curso para você"
    motivo_html = f"<p>Motivo: {escape_html(motivo)}</p>" if motivo else ""
    corpo = f"""
    <p>Olá, {escape_html(nome_candidato)}!</p>
    <p>Recomendamos o curso <strong>{escape_html(titulo_curso)}</strong> para você.</p>
    {motivo_html}
    """
    return enviar_email(destinatario, assunto, corpo)


def email_recomendacao_vaga(destinatario: str, nome_candidato: str, titulo_vaga: str, motivo: str | None) -> bool:
    assunto = f"Nova vaga recomendada: {titulo_vaga}"
    motivo_html = f"<p>Motivo: {escape_html(motivo)}</p>" if motivo else ""
    corpo = f"""
    <p>Olá, {escape_html(nome_candidato)}!</p>
    <p>Encontramos uma vaga que combina com seu perfil: <strong>{escape_html(titulo_vaga)}</strong>.</p>
    {motivo_html}
    """
    return enviar_email(destinatario, assunto, corpo)


def email_pagamento_processado(destinatario: str, valor: float, aprovado: bool) -> bool:
    status_txt = "aprovado" if aprovado else "recusado"
    assunto = f"Pagamento {status_txt}"
    corpo = f"""
    <p>Seu pagamento de <strong>R$ {valor:.2f}</strong> foi <strong>{status_txt}</strong>.</p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_boas_vindas(destinatario: str, nome: str) -> bool:
    assunto = "Bem-vindo(a) ao Talentix!"
    corpo = f"""
    <p>Olá, {escape_html(nome)}!</p>
    <p>Seu cadastro no Talentix foi realizado com sucesso.</p>
    <p>Estamos felizes em ter você na plataforma.</p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_recuperar_senha(destinatario: str, nome: str, link_reset: str) -> bool:
    assunto = "Redefinição de senha — Talentix"
    corpo = f"""
    <p>Olá, {escape_html(nome)}!</p>
    <p>Recebemos um pedido para redefinir a senha da sua conta no Talentix.</p>
    <p>
      <a href="{escape_html(link_reset)}" style="display:inline-block;padding:10px 18px;background:#A64B32;color:#FFFFFF;text-decoration:none;border-radius:6px;font-weight:bold;">
        Redefinir minha senha
      </a>
    </p>
    <p>Este link expira em 30 minutos. Se você não pediu essa redefinição, pode ignorar este e-mail com segurança — sua senha continua a mesma.</p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_senha_redefinida(destinatario: str, nome: str) -> bool:
    assunto = "Sua senha foi alterada — Talentix"
    corpo = f"""
    <p>Olá, {escape_html(nome)}!</p>
    <p>Sua senha no Talentix foi alterada com sucesso.</p>
    <p>Se você não fez essa alteração, entre em contato com o suporte imediatamente.</p>
    """
    return enviar_email(destinatario, assunto, corpo)

def email_confirmar_endereco(destinatario: str, nome: str, link_confirmacao: str) -> bool:
    assunto = "Confirme seu e-mail — Talentix"
    corpo = f"""
    <p>Olá, {escape_html(nome)}!</p>
    <p>Confirme que este endereço pertence a você:</p>
    <p><a href="{escape_html(link_confirmacao)}">Confirmar meu e-mail</a></p>
    <p>O link expira em 1 hora.</p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_email_alterado(destinatario: str, nome: str) -> bool:
    assunto = "E-mail da conta alterado — Talentix"
    corpo = f"""
    <p>Olá, {escape_html(nome)}!</p>
    <p>O endereço de e-mail da sua conta Talentix foi alterado com sucesso.</p>
    <p>Se você não reconhece esta alteração, procure o suporte imediatamente.</p>
    """
    return enviar_email(destinatario, assunto, corpo)


def email_2fa_alterado(destinatario: str, nome: str, ativo: bool) -> bool:
    estado = "ativada" if ativo else "desativada"
    assunto = f"Autenticação em dois fatores {estado} — Talentix"
    corpo = f"""
    <p>Olá, {escape_html(nome)}!</p>
    <p>A autenticação em dois fatores foi <strong>{estado}</strong> na sua conta.</p>
    <p>Se você não reconhece esta alteração, troque sua senha imediatamente.</p>
    """
    return enviar_email(destinatario, assunto, corpo)
