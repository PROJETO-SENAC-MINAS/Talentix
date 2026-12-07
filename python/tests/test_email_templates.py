"""Conteúdo cadastrado pelo usuário deve permanecer texto no HTML de e-mails."""
import pytest
from html import escape
from app.core import email_service


@pytest.mark.parametrize("name,args",[
    ("email_boas_vindas",1),
    ("email_nova_candidatura",3),
    ("email_nova_mensagem",1),
    ("email_denuncia_recebida",1),
    ("email_recuperar_senha",2),
])
def test_email_escapes_untrusted_content(monkeypatch,name,args):
    captured = {}
    def send(recipient,subject,body):
        captured["body"] = body
        return True
    monkeypatch.setattr(email_service,"enviar_email",send)
    value = '<img src="x" onerror="alert(1)">'
    assert getattr(email_service,name)("destinatario@example.com", *([value]*args))
    assert value not in captured["body"]
    assert escape(value) in captured["body"]


def test_email_tem_layout_da_marca_e_versao_em_texto():
    corpo = '<p>Olá, <strong>Ana</strong>!</p><p><a href="https://x.example.com/a?b=1">Abrir</a></p>'
    msg = email_service._montar_mensagem("a@example.com", "Assunto", corpo)
    partes = msg.get_payload()
    assert [p.get_content_type() for p in partes] == ["text/plain", "text/html"]
    texto, html = [p.get_payload(decode=True).decode() for p in partes]
    # Identidade: ícone marinho com o T creme e nome da marca, sem imagens externas.
    assert "Talentix" in html and "#172B36" in html and "#F1EDE3" in html and "<img" not in html
    assert "Olá, Ana!" in texto and "https://x.example.com/a?b=1" in texto and "<" not in texto
