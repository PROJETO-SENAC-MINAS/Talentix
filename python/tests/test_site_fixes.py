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


def test_numeros_publicos_sao_contagens_reais(ambiente):
    c, db = ambiente
    esperado_vagas = db.execute(
        "SELECT COUNT(*) FROM Vagas v JOIN Empresas e ON e.ID_Empresas=v.ID_Empresas AND e.Ativo=1 WHERE v.Ativo=1 AND v.ID_Status_Vaga=2"
    ).fetchone()[0]
    resposta = c.get("/publico/numeros")
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["vagas_abertas"] == esperado_vagas
    assert set(dados) == {"vagas_abertas", "empresas_contratando", "candidatos"}
    db.execute("UPDATE Vagas SET ID_Status_Vaga=4")
    db.commit()
    assert c.get("/publico/numeros").json()["vagas_abertas"] == 0


def test_faixa_salarial_publica():
    from app.routers.public_pages import faixa_salarial
    assert faixa_salarial({"SalarioConfidencial": 1, "SalarioMin": 5000, "SalarioMax": None}) == "Salário confidencial"
    assert faixa_salarial({"SalarioConfidencial": 0, "SalarioMin": 3000, "SalarioMax": 4500}) == "R$ 3.000 a R$ 4.500"
    assert faixa_salarial({"SalarioConfidencial": 0, "SalarioMin": None, "SalarioMax": None}) == "Salário a combinar"


def test_perguntas_de_triagem_da_vaga(ambiente, autenticar):
    c, db = ambiente
    perguntas = [
        {"pergunta": "Tem disponibilidade para trabalho presencial?", "tipo": "sim_nao"},
        {"pergunta": "Qual sua pretensão salarial?", "tipo": "texto", "obrigatoria": False},
    ]
    autenticar(c, "uc1", "candidato")
    assert c.put("/vagas/v2/perguntas", json=perguntas).status_code == 403
    autenticar(c, "ue2", "empresa")
    assert c.put("/vagas/v2/perguntas", json=perguntas * 3).status_code == 422
    salvas = c.put("/vagas/v2/perguntas", json=perguntas)
    assert salvas.status_code == 200, salvas.text
    ids = [p["ID_Pergunta"] for p in salvas.json()]
    c.cookies.clear()
    assert [p["Pergunta"] for p in c.get("/vagas/v2/perguntas").json()] == [p["pergunta"] for p in perguntas]

    autenticar(c, "uc1", "candidato")
    sem_resposta = c.post("/candidaturas", json={"id_vaga": "v2"})
    assert sem_resposta.status_code == 422 and "presencial" in sem_resposta.text
    invalida = c.post("/candidaturas", json={"id_vaga": "v2", "respostas": [{"id_pergunta": ids[0], "resposta": "Talvez"}]})
    assert invalida.status_code == 422
    criada = c.post("/candidaturas", json={"id_vaga": "v2", "respostas": [{"id_pergunta": ids[0], "resposta": "Sim"}]})
    assert criada.status_code == 201, criada.text

    autenticar(c, "ue2", "empresa")
    detalhe = c.get("/candidaturas/" + criada.json()["ID_Candidaturas"]).json()
    assert detalhe["respostas"] == [{"Pergunta": perguntas[0]["pergunta"], "Tipo": "sim_nao", "Resposta": "Sim"}]
    assert detalhe["ID_Usuario_Candidato"] == "uc1"
    # Mesmas perguntas: nada muda; perguntas diferentes depois de respostas: bloqueado.
    assert c.put("/vagas/v2/perguntas", json=perguntas).status_code == 200
    assert c.put("/vagas/v2/perguntas", json=perguntas[:1]).status_code == 409


def test_historico_de_status_e_cancelamento_pelo_candidato(ambiente, autenticar, monkeypatch):
    c, db = ambiente
    import app.routers.candidaturas as candidaturas
    avisos = []

    async def guardar_aviso(**dados):
        avisos.append(dados)

    monkeypatch.setattr(candidaturas, "notificar_usuario", guardar_aviso)
    autenticar(c, "uc1", "candidato")
    criada = c.post("/candidaturas", json={"id_vaga": "v2"})
    assert criada.status_code == 201, criada.text
    id_candidatura = criada.json()["ID_Candidaturas"]

    autenticar(c, "ue2", "empresa")
    for status in (2, 2, 4):
        resposta = c.patch(f"/candidaturas/{id_candidatura}/status?id_status_candidatura={status}")
        assert resposta.status_code == 200, resposta.text

    autenticar(c, "uc1", "candidato")
    detalhe = c.get(f"/candidaturas/{id_candidatura}").json()
    assert [h["ID_Status_Candidatura"] for h in detalhe["historico_status"]] == [1, 2, 4]
    assert c.delete(f"/candidaturas/{id_candidatura}").status_code == 200
    historico = db.execute(
        "SELECT ID_Status_Candidatura FROM Candidatura_Status_Historico WHERE ID_Candidaturas=? ORDER BY rowid",
        (id_candidatura,),
    ).fetchall()
    assert [linha[0] for linha in historico] == [1, 2, 4, 7]
    assert any(a["titulo"] == "Candidatura cancelada" for a in avisos)
