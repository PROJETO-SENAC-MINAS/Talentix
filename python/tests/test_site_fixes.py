"""Regressões das correções de site (dez/2026): ATS x status, arquivamento e etapas."""

from app.routers.ats import status_por_etapa


def _colunas_arquivamento(db):
    for tabela in ("Usuarios", "Candidatos", "Empresas", "Administradores", "Recrutadores"):
        colunas = {linha[1] for linha in db.execute(f"PRAGMA table_info({tabela})")}
        if "DeletadoEm" not in colunas:
            db.execute(f"ALTER TABLE {tabela} ADD COLUMN DeletadoEm TEXT")
    db.commit()


def test_etapa_do_kanban_define_status_da_candidatura():
    assert status_por_etapa("Novos") == 2
    assert status_por_etapa("Triagem") == 3
    assert status_por_etapa("Entrevista RH") == 4
    assert status_por_etapa("Entrevista técnica") == 4
    assert status_por_etapa("Proposta") == 4
    assert status_por_etapa("Contratado") == 5
    assert status_por_etapa(None) == 2


def test_admin_arquiva_usuario_sem_apagar_historico(ambiente, autenticar):
    c, db = ambiente
    _colunas_arquivamento(db)
    autenticar(c, "ua", "administrador")
    assert c.delete("/admin/usuarios/uc2").status_code == 400
    resposta = c.delete("/admin/usuarios/uc2?confirmar=true")
    assert resposta.status_code == 200, resposta.text
    usuario = db.execute("SELECT Ativo, DeletadoEm FROM Usuarios WHERE ID_Usuarios='uc2'").fetchone()
    assert usuario["Ativo"] == 0 and usuario["DeletadoEm"]
    assert db.execute("SELECT Ativo FROM Candidatos WHERE ID_Usuarios='uc2'").fetchone()["Ativo"] == 0
    assert db.execute("SELECT COUNT(*) FROM Candidaturas WHERE ID_Candidaturas='ca2'").fetchone()[0] == 1


def test_admin_arquiva_empresa_e_tira_vagas_do_ar(ambiente, autenticar):
    c, db = ambiente
    _colunas_arquivamento(db)
    autenticar(c, "ua", "administrador")
    resposta = c.delete("/admin/empresas/e2?confirmar=true")
    assert resposta.status_code == 200, resposta.text
    assert db.execute("SELECT Ativo FROM Empresas WHERE ID_Empresas='e2'").fetchone()["Ativo"] == 0
    assert db.execute("SELECT Ativo FROM Vagas WHERE ID_Empresas='e2'").fetchone()["Ativo"] == 0
    assert db.execute("SELECT COUNT(*) FROM Candidaturas WHERE ID_Vagas='v2'").fetchone()[0] == 1


def test_detalhe_da_candidatura_traz_nome_do_candidato(ambiente, autenticar):
    c, _ = ambiente
    autenticar(c, "ue1", "empresa")
    resposta = c.get("/candidaturas/ca1")
    assert resposta.status_code == 200, resposta.text
    assert resposta.json()["NomeCandidato"] == "uc1"
    assert resposta.json()["TituloVaga"] == "Vaga 1"


def test_nova_etapa_encerra_as_anteriores(ambiente, autenticar):
    c, db = ambiente
    db.execute("INSERT INTO Etapas_Processo VALUES ('et1', 'ca1', 2, 'Triagem', 1, CURRENT_TIMESTAMP, NULL)")
    db.commit()
    autenticar(c, "ue1", "empresa")
    resposta = c.post("/candidaturas/ca1/etapas", json={"nome": "Entrevista", "ordem": 2})
    assert resposta.status_code == 201, resposta.text
    assert resposta.json()["ID_Status_Etapa"] == 2
    anterior = db.execute("SELECT ID_Status_Etapa, FimEm FROM Etapas_Processo WHERE ID_Etapas_Processo='et1'").fetchone()
    assert anterior["ID_Status_Etapa"] == 3 and anterior["FimEm"]


def test_inicio_da_empresa_resume_o_que_importa(ambiente, autenticar):
    c, db = ambiente
    autenticar(c, "ue1", "empresa")
    resposta = c.get("/dashboard/inicio/empresa/e1")
    assert resposta.status_code == 200, resposta.text
    dados = resposta.json()
    assert dados["resumo"]["candidaturas_novas_7d"] == 1
    assert dados["candidaturas_recentes"][0]["NomeCandidato"] == "uc1"
    assert dados["candidaturas_recentes"][0]["StatusDescricao"] == "Enviada"
    assert dados["resumo"]["vagas_publicadas"] == 1
    assert c.get("/dashboard/inicio/empresa/e2").status_code == 403


def test_inicio_do_candidato_mostra_so_os_proprios_processos(ambiente, autenticar):
    c, _ = ambiente
    autenticar(c, "uc1", "candidato")
    dados = c.get("/dashboard/inicio/candidato").json()
    assert [x["ID_Candidaturas"] for x in dados["candidaturas_ativas"]] == ["ca1"]
    assert dados["proxima_entrevista"] is None
    autenticar(c, "ue1", "empresa")
    assert c.get("/dashboard/inicio/candidato").status_code == 403


def test_evolucao_semanal_do_admin(ambiente, autenticar):
    c, _ = ambiente
    autenticar(c, "ua", "administrador")
    semanas = c.get("/dashboard/admin/semanal?semanas=4").json()
    assert len(semanas) == 4
    assert semanas[-1]["cadastros"] >= 7 and semanas[-1]["candidaturas"] == 2
    autenticar(c, "ue1", "empresa")
    assert c.get("/dashboard/admin/semanal").status_code == 403


def test_busca_explica_compatibilidade_habilidade_por_habilidade(ambiente, autenticar):
    c, db = ambiente
    db.execute("INSERT INTO Habilidades(ID_Habilidades, Nome) VALUES ('h2', 'SQL')")
    db.execute("INSERT INTO Vaga_Habilidades(ID_Vaga_Habilidades,ID_Vagas,ID_Habilidades,NivelMinimo) VALUES ('vhx1','v1','h',2)")
    db.execute("INSERT INTO Vaga_Habilidades(ID_Vaga_Habilidades,ID_Vagas,ID_Habilidades,NivelMinimo) VALUES ('vhx2','v1','h2',1)")
    db.execute("INSERT INTO Candidato_Habilidades(ID_Candidato_Habilidades,ID_Candidatos,ID_Habilidades,Nivel) VALUES ('chx','c1','h',3)")
    db.commit()
    autenticar(c, "uc1", "candidato")
    vaga = next(v for v in c.get("/vagas/busca").json()["resultados"] if v["ID_Vagas"] == "v1")
    atende = {h["Nome"]: h["Atende"] for h in vaga["habilidades"]}
    assert atende == {"Python": True, "SQL": False}
    assert vaga["compatibilidade"] == 50
    # Visitante sem sessão não recebe compatibilidade nem "Atende" verdadeiro.
    c.cookies.clear()
    anonima = next(v for v in c.get("/vagas/busca").json()["resultados"] if v["ID_Vagas"] == "v1")
    assert anonima["compatibilidade"] is None and not any(h["Atende"] for h in anonima["habilidades"])

