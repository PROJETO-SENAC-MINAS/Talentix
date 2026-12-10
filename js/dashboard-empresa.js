document.addEventListener('DOMContentLoaded', async () => {
  const {$, esc, safeUrl, api, toast, bindTabs, bindLogout, bindCommunication} = Talentix;
  let user, company, jobs = [], recruiters = [], current = null, status = [], editedSkills = [];
  const role = document.body.dataset.painel;
  const run = fn => async event => { try { await fn(event); } catch(error) { toast(error.message, true); } };
  const labels = {1:'Rascunho',2:'Publicada',3:'Pausada',4:'Encerrada',5:'Cancelada'};
  const interviewLabels = {1:'Agendada',2:'Realizada',3:'Reagendada',4:'Cancelada',5:'Não compareceu'};
  bindLogout(); bindCommunication();

  async function voltarAdministracao() {
    await api('/auth/alternar-modo', {
      method:'POST',
      body:JSON.stringify({modo_usuario:false}),
    });
    window.location.assign('dashboard-admin.html');
  }
  bindTabs(async tab => {
    if (tab === 'inicio') await loadMetrics();
    if (tab === 'vagas') await loadJobs();
    if (tab === 'candidaturas') await loadApplications();
    if (tab === 'recrutadores') await loadRecruiters();
    if (tab === 'perfil') await loadPerfil();
    if (tab === 'notificacoes') await Talentix.notifications();
    if (tab === 'mensagens') await Talentix.messages();
  });
  // Relatório (CSV/PDF) gerado pela API de analytics; baixado com a sessão atual.
  async function baixarRelatorio(formato, idVaga = '') {
    const params = new URLSearchParams({id_empresa: company.ID_Empresas});
    if (idVaga) params.set('id_vaga', idVaga);
    const resposta = await fetch(`${API_BASE_URL}/analytics/exportar/${formato}?${params}`, {credentials:'include'});
    if (!resposta.ok) {
      const erro = await resposta.json().catch(() => ({}));
      throw new Error(resposta.status === 403 ? 'Seu acesso não inclui relatórios. Peça ao responsável pela empresa.' : (erro.detail || 'Não foi possível gerar o relatório.'));
    }
    const url = URL.createObjectURL(await resposta.blob());
    const link = Object.assign(document.createElement('a'), {href:url, download:`talentix-relatorio${idVaga ? '-vaga' : ''}.${formato}`});
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Relatório baixado.');
  }

  // Primeiros passos da empresa: some quando tudo estiver feito.
  async function primeirosPassos(vagasPublicadas) {
    if (role !== 'empresa') return '';
    const equipe = await api(`/empresas/${company.ID_Empresas}/recrutadores`).catch(() => []);
    const passos = [
      ['Completar os dados da empresa', 'Descrição e setor ajudam o candidato a conhecer a empresa.', Boolean(company.Descricao && company.Setor), 'perfil', 'Completar dados'],
      ['Publicar a primeira vaga', 'A vaga aparece para os candidatos assim que é publicada.', vagasPublicadas > 0, 'vagas', 'Ver vagas'],
      ['Convidar alguém da equipe de recrutamento', 'Recrutadores ajudam a triar e entrevistar.', equipe.length > 0, 'recrutadores', 'Ver equipe'],
    ];
    const feitos = passos.filter(p => p[2]).length;
    if (feitos === passos.length) return '';
    const itens = passos.map(([texto, ajuda, feito, aba, botao], i) => `<li class="${feito ? 'ok' : ''}"><span class="n" aria-hidden="true">${feito ? UI.ic('check') : i + 1}</span><div><b>${esc(texto)}${feito ? '<span class="visually-hidden"> (concluído)</span>' : ''}</b><span class="meta">${feito ? 'Feito.' : esc(ajuda)}</span>${feito ? '' : `<div class="road__acao"><button type="button" class="btn btn-t btn-sm" data-ir-aba="${aba}">${esc(botao)}</button></div>`}</div></li>`).join('');
    return section('Primeiros passos', `<ol class="road">${itens}</ol>`, `<span class="meta">${feitos} de ${passos.length}</span>`);
  }

  // Início (layout do protótipo 2026): números, "Para fazer hoje" e listas laterais, só com dados reais.
  const UI = window.TalentixUI;
  const plural = (...args) => TalentixFormato.plural(...args);
  const section = (title, body, action = '', pequeno = false) => `<section class="card"><div class="ch"><h2 class="${pequeno ? 'h3' : 'h2'}">${esc(title)}</h2>${action}</div>${body}</section>`;
  const emptyLine = (titulo, texto = '') => `<div class="empty"><p><b>${esc(titulo)}</b>${texto ? ' ' + esc(texto) : ''}</p></div>`;
  // Datas da API vêm em UTC; mostradas no horário de Brasília, como no resto do site.
  const naHoraBR = (iso, opcoes) => { const d = TalentixFormato.paraData(iso); return d ? d.toLocaleString('pt-BR', {...opcoes, timeZone:'America/Sao_Paulo'}) : ''; };
  const horaCurta = iso => naHoraBR(iso, {hour:'2-digit', minute:'2-digit'}).replace(':', 'h');
  const diaTile = iso => TalentixFormato.paraData(iso) ? [naHoraBR(iso, {day:'2-digit'}), naHoraBR(iso, {weekday:'short'}).replace('.', '')] : ['–', ''];
  async function loadMetrics() {
    const [data, home] = await Promise.all([
      api(`/dashboard/empresa/${company.ID_Empresas}`),
      api(`/dashboard/inicio/empresa/${company.ID_Empresas}`).catch(() => null),
    ]);
    const summary = home?.resumo || {};
    const cards = [
      ['Candidaturas recebidas', data.total_candidaturas_recebidas, home ? `${plural(summary.candidaturas_novas_7d ?? 0, 'nova', 'novas')} nos últimos 7 dias` : ''],
      ['Vagas publicadas', data.vagas_publicadas, plural(data.total_vagas ?? 0, 'vaga cadastrada', 'vagas cadastradas')],
      ['Entrevistas', summary.entrevistas_7d ?? 0, 'nos próximos 7 dias'],
      ['Contratações', summary.contratacoes ?? 0, 'candidaturas aprovadas'],
    ];
    $('#metricasEmpresa').innerHTML = cards.map(([name, value, context]) => `<div class="card kpi"><span>${esc(name)}</span><b>${esc(value ?? 0)}</b>${context ? `<small>${esc(context)}</small>` : ''}</div>`).join('');
    if (!home || !Array.isArray(home.candidaturas_recentes)) { $('#inicioEmpresa').innerHTML = ''; return; }
    // "Para fazer hoje": só itens que vêm dos dados reais da empresa.
    const nomes = lista => lista.slice(0, 2).map(e => `${e.NomeCandidato}, ${TalentixFormato.dataHora(e.DataHora)}`).join('; ');
    const todo = [
      summary.candidaturas_novas_7d > 0 && ['lista', `${plural(summary.candidaturas_novas_7d, 'candidatura nova', 'candidaturas novas')} para triar`, 'Recebidas nos últimos 7 dias.', 'Triar', 'data-ir-aba="candidaturas"'],
      home.proximas_entrevistas.length > 0 && ['calendar', `${plural(home.proximas_entrevistas.length, 'entrevista', 'entrevistas')} nos próximos 7 dias`, nomes(home.proximas_entrevistas) + (home.proximas_entrevistas.length > 2 ? '…' : '.'), 'Ver agenda', 'data-href="central.html?aba=agenda"'],
      home.candidatos_parados.length > 0 && ['clock', `${plural(home.candidatos_parados.length, 'pessoa parada', 'pessoas paradas')} há mais de 7 dias`, 'Na mesma etapa do pipeline desde a última semana.', 'Abrir pipeline', 'data-href="ats.html"'],
      role === 'recrutador' && home.minhas_tarefas.length > 0 && ['check', `${plural(home.minhas_tarefas.length, 'tarefa pendente', 'tarefas pendentes')} para você`, home.minhas_tarefas.slice(0, 2).map(t => t.Titulo).join('; ') + '.', 'Ver tarefas', 'data-href="central.html"'],
    ].filter(Boolean);
    const tarefasHtml = todo.length
      ? `<ul class="tasks">${todo.map(([icone, titulo, sub, acao, attrs]) => `<li>${UI.ic(icone)}<span class="tasks__texto"><b>${esc(titulo)}</b><span class="meta">${esc(sub)}</span></span><button type="button" class="btn btn-o btn-sm" ${attrs}>${esc(acao)}</button></li>`).join('')}</ul>`
      : emptyLine('Tudo em dia.', 'Quando chegarem candidaturas ou entrevistas, elas aparecem aqui.');
    const interviews = home.proximas_entrevistas.map(e => {
      const [n, sem] = diaTile(e.DataHora);
      const sub = [horaCurta(e.DataHora), e.TituloVaga].filter(Boolean).join(' · ');
      return `<button type="button" class="lrow" data-processo="${esc(e.ID_Candidaturas)}" aria-label="Abrir o processo de ${esc(e.NomeCandidato)}: entrevista em ${esc(TalentixFormato.dataHora(e.DataHora))}"><span class="ent__d" aria-hidden="true"><b>${esc(n)}</b><span>${esc(sem)}</span></span><span class="lrow__m"><span class="lrow__t">${esc(e.NomeCandidato)}</span><span class="lrow__s">${esc(sub)}</span></span></button>`;
    }).join('');
    const recent = home.candidaturas_recentes.map(c => `<div class="lrow">${UI.av(c.NomeCandidato || '?', 's')}<span class="lrow__m"><span class="lrow__t">${esc(c.NomeCandidato)}</span><span class="lrow__s">${esc(c.TituloVaga)} · ${esc(TalentixFormato.data(c.CriadaEm))}</span></span>${UI.selo(c.ID_Status_Candidatura, c.StatusDescricao)}<button type="button" class="btn btn-s btn-sm" data-processo="${esc(c.ID_Candidaturas)}" aria-label="Abrir o processo de ${esc(c.NomeCandidato)}">Abrir</button></div>`).join('');
    const stalled = home.candidatos_parados.map(c => `<div class="lrow"><span class="lrow__m"><span class="lrow__t">${esc(c.NomeCandidato)}</span><span class="lrow__s">${esc(c.NomeEtapa)} desde ${esc(TalentixFormato.data(c.EntradaEm))} · ${esc(c.TituloVaga)}</span></span><a class="btn btn-s btn-sm" href="ats.html?vaga=${encodeURIComponent(c.ID_Vagas)}&candidatura=${encodeURIComponent(c.ID_Candidaturas)}">Mover</a></div>`).join('');
    const jobsBySituation = home.vagas_por_situacao.length ? `<ul class="tags">${home.vagas_por_situacao.map(v => `<li class="tag"><b>${esc(v.total)}</b> ${esc(v.Descricao)}</li>`).join('')}</ul>` : '<p class="meta">Nenhuma vaga cadastrada ainda.</p>';
    const principal = [
      section('Para fazer hoje', tarefasHtml, `<span class="meta">${plural(todo.length, 'item', 'itens')}</span>`),
      section('Candidaturas recentes', recent || emptyLine('Nenhuma candidatura recebida ainda.'), '<button type="button" class="btn btn-t" data-ir-aba="candidaturas">Ver todas</button>'),
    ];
    const lateral = [
      section('Próximas entrevistas', interviews || '<p class="meta">Nenhuma entrevista nos próximos 7 dias.</p>', '<a class="btn btn-t btn-sm" href="central.html?aba=agenda">Agenda</a>', true),
      stalled ? section('Parados há mais de 7 dias', stalled, '<a class="btn btn-t btn-sm" href="ats.html">Pipeline</a>', true) : '',
      section('Vagas por situação', jobsBySituation + '<p class="meta home-relatorio">Relatório de todas as vagas: <button type="button" class="btn-link" data-relatorio-geral="csv">CSV</button> <button type="button" class="btn-link" data-relatorio-geral="pdf">PDF</button></p>', '<button type="button" class="btn btn-t btn-sm" data-ir-aba="vagas">Gerenciar</button>', true),
    ];
    const passos = await primeirosPassos(Number(data.vagas_publicadas) || 0);
    if (passos) principal.unshift(passos);
    $('#inicioEmpresa').innerHTML = `<div class="stack">${principal.join('')}</div><aside class="home__side" aria-label="Agenda e vagas">${lateral.join('')}</aside>`;
  }
  document.querySelector('main').addEventListener('click', run(async event => {
    const goTo = event.target.closest('[data-ir-aba]');
    if (goTo) { document.querySelector(`.nav-item[data-tab="${goTo.dataset.irAba}"]`)?.click(); return; }
    const link = event.target.closest('#inicioEmpresa [data-href]');
    if (link) { window.location.assign(link.dataset.href); return; }
    if (event.target.closest('#inicioCriarVaga')) { document.querySelector('.nav-item[data-tab="vagas"]')?.click(); $('#novaVaga').click(); return; }
    const relatorio = event.target.closest('[data-relatorio-geral]');
    if (relatorio) { await baixarRelatorio(relatorio.dataset.relatorioGeral); return; }
    const process = event.target.closest('#inicioEmpresa [data-processo]');
    if (process) await openProcess(process.dataset.processo);
  }));
  // Vagas (protótipo 2026): abas por situação, busca pelo título e tabela com o número de candidaturas.
  let contagemPorVaga = new Map();
  async function loadJobs() {
    const [lista, painel] = await Promise.all([
      api(`/vagas?id_empresa=${company.ID_Empresas}&apenas_publicadas=false`),
      api(`/dashboard/empresa/${company.ID_Empresas}`).catch(() => null),
    ]);
    jobs = lista;
    contagemPorVaga = new Map((painel?.candidaturas_por_vaga || []).map(c => [String(c.ID_Vagas), c]));
    desenharVagas();
    const selected = $('#filtroVagaEmpresa').value;
    $('#filtroVagaEmpresa').innerHTML = '<option value="">Todas as vagas</option>' + jobs.map(v => `<option value="${esc(v.ID_Vagas)}">${esc(v.Titulo)}</option>`).join('');
    $('#filtroVagaEmpresa').value = selected;
  }
  // Encerrar, relatório e excluir ficam no menu "⋯" de cada linha.
  let situacaoVagas = '';
  const SITUACOES = [['', 'Todas'], ['2', 'Publicadas'], ['1', 'Rascunhos'], ['3', 'Pausadas'], ['4', 'Encerradas']];
  const SELO_VAGA = {1:[1, 'edit'], 2:[5, 'check'], 3:[4, 'clock'], 4:[7, 'archive'], 5:[6, 'slash']};
  const semAcento = texto => String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function linhaVaga(v) {
    const id = esc(v.ID_Vagas), st = Number(v.ID_Status_Vaga), [tom, icone] = SELO_VAGA[st] || [1, 'info'];
    const conta = contagemPorVaga.get(String(v.ID_Vagas));
    const novas = Number(conta?.novas) || 0;
    const itemMenu = (attrs, iconeItem, texto, perigo = false) => `<button type="button" class="row-menu__item${perigo ? ' row-menu__item--perigo' : ''}" ${attrs}>${UI.ic(iconeItem)}${texto}</button>`;
    const menu = [
      itemMenu(`data-editar="${id}"`, 'edit', 'Editar vaga'),
      st !== 4 ? itemMenu(`data-acao="encerrar" data-vaga="${id}"`, 'archive', 'Encerrar vaga') : '',
      itemMenu(`data-relatorio="${id}"`, 'download', 'Baixar relatório (CSV)'),
      '<hr>',
      itemMenu(`data-acao="excluir" data-vaga="${id}"`, 'trash', 'Excluir', true),
    ].join('');
    const principal = st !== 2
      ? `<button type="button" class="btn btn-p btn-sm" data-acao="publicar" data-vaga="${id}">Publicar</button>`
      : `<button type="button" class="btn btn-o btn-sm" data-acao="pausar" data-vaga="${id}">Pausar</button>`;
    return `<tr><td data-l="Vaga"><b>${esc(v.Titulo)}</b><small>${[v.Localizacao, v.Modalidade].filter(Boolean).map(esc).join(' · ') || 'Local não informado'}</small></td>
      <td data-l="Situação">${UI.seloTom(labels[st] || 'Sem situação', tom, icone)}</td>
      <td data-l="Candidatos">${esc(conta?.total ?? 0)}${novas ? ` <small>· ${esc(plural(novas, 'nova', 'novas'))}</small>` : ''}</td>
      <td data-l="Publicada em">${v.PublicadaEm ? esc(TalentixFormato.diaMesCurto(v.PublicadaEm)) : '—'}</td>
      <td class="r" data-l="Ações"><div class="btn-row vaga-acoes"><button type="button" class="btn btn-s btn-sm" data-ver-candidatos="${id}">Ver candidatos</button>${principal}<details class="row-menu row-menu--pop"><summary class="ebtn" aria-label="Mais ações para ${esc(v.Titulo)}" title="Mais ações">${UI.ic('dots')}</summary><div class="row-menu__itens">${menu}</div></details></div></td></tr>`;
  }
  function desenharVagas() {
    const conta = id => jobs.filter(v => String(v.ID_Status_Vaga) === id).length;
    $('#situacoesVagas').innerHTML = SITUACOES.filter(([id]) => !id || conta(id)).map(([id, nome]) => `<button type="button" class="segmentos__item" data-situacao="${id}"${id === situacaoVagas ? ' aria-current="page"' : ''}>${esc(nome)} <span class="segmentos__conta">${id ? conta(id) : jobs.length}</span></button>`).join('');
    const termo = semAcento($('#buscaVagasEmpresa').value.trim());
    const lista = jobs.filter(v => (!situacaoVagas || String(v.ID_Status_Vaga) === situacaoVagas) && (!termo || semAcento(v.Titulo).includes(termo)));
    if (!lista.length) {
      const texto = !jobs.length ? 'Crie a primeira vaga da empresa.' : termo ? 'Nenhuma vaga com esse título.' : 'Nenhuma vaga nesta situação.';
      $('#listaVagasEmpresa').innerHTML = `<div class="card"><div class="empty empty--c">${UI.ic('briefcase')}<p>${esc(texto)}</p></div></div>`;
      return;
    }
    $('#listaVagasEmpresa').innerHTML = `<div class="tblw"><table class="tbl stk"><caption class="visually-hidden">Vagas da empresa</caption><thead><tr><th scope="col">Vaga</th><th scope="col">Situação</th><th scope="col">Candidatos</th><th scope="col">Publicada em</th><th scope="col"><span class="visually-hidden">Ações</span></th></tr></thead><tbody>${lista.map(linhaVaga).join('')}</tbody></table></div>`;
  }
  $('#situacoesVagas').addEventListener('click', event => {
    const b = event.target.closest('[data-situacao]'); if (!b) return;
    situacaoVagas = b.dataset.situacao; desenharVagas();
  });
  $('#buscaVagasEmpresa').addEventListener('input', () => desenharVagas());
  // Perguntas de triagem: editor simples de até 5 linhas (pergunta, tipo, obrigatória).
  const MAX_PERGUNTAS = 5;
  function linhaPergunta(p = {}, i = 0) {
    return `<div class="triage-row" data-pergunta-linha>
      <div class="field"><label for="perguntaTexto${i}">Pergunta ${i + 1}</label><input id="perguntaTexto${i}" data-pergunta-texto maxlength="300" minlength="5" required value="${esc(p.Pergunta || '')}" placeholder="Ex.: Tem disponibilidade para trabalho presencial?"></div>
      <div class="field"><label for="perguntaTipo${i}">Tipo de resposta</label><select id="perguntaTipo${i}" data-pergunta-tipo><option value="sim_nao"${p.Tipo === 'texto' ? '' : ' selected'}>Sim ou não</option><option value="texto"${p.Tipo === 'texto' ? ' selected' : ''}>Resposta curta</option></select></div>
      <label class="checkbox-row"><input type="checkbox" data-pergunta-obrigatoria${p.Obrigatoria === 0 || p.Obrigatoria === false ? '' : ' checked'}> Obrigatória</label>
      <button type="button" class="btn-danger-ghost btn-small" data-remover-pergunta aria-label="Remover pergunta ${i + 1}">Remover</button>
    </div>`;
  }
  function lerPerguntas() {
    return [...document.querySelectorAll('#vagaPerguntas [data-pergunta-linha]')].map(linha => ({
      pergunta: linha.querySelector('[data-pergunta-texto]').value.trim(),
      tipo: linha.querySelector('[data-pergunta-tipo]').value,
      obrigatoria: linha.querySelector('[data-pergunta-obrigatoria]').checked,
    }));
  }
  function desenharPerguntas(lista) {
    $('#vagaPerguntas').innerHTML = lista.map((p, i) => linhaPergunta(p, i)).join('');
    $('#adicionarPergunta').hidden = lista.length >= MAX_PERGUNTAS;
  }
  const comoLinha = p => ({Pergunta: p.pergunta, Tipo: p.tipo, Obrigatoria: p.obrigatoria});
  $('#adicionarPergunta').addEventListener('click', () => {
    desenharPerguntas([...lerPerguntas().map(comoLinha), {}]);
    document.querySelector('#vagaPerguntas [data-pergunta-linha]:last-child [data-pergunta-texto]')?.focus();
  });
  $('#vagaPerguntas').addEventListener('click', event => {
    const botao = event.target.closest('[data-remover-pergunta]'); if (!botao) return;
    const linhas = [...document.querySelectorAll('#vagaPerguntas [data-pergunta-linha]')];
    const indice = linhas.indexOf(botao.closest('[data-pergunta-linha]'));
    desenharPerguntas(lerPerguntas().map(comoLinha).filter((_, i) => i !== indice));
  });

  async function editJob(job = {}) {
    if (job.ID_Vagas) job = await api(`/vagas/${job.ID_Vagas}`);
    desenharPerguntas(job.ID_Vagas ? await api(`/vagas/${job.ID_Vagas}/perguntas`) : []);
    editedSkills = job.habilidades || [];
    $('#formVagaEmpresa').reset(); $('#vagaId').value = job.ID_Vagas || ''; $('#tituloModalVaga').textContent = job.ID_Vagas ? 'Editar vaga' : 'Criar vaga';
    for (const [input, key] of [['vagaTitulo','Titulo'],['vagaDescricao','Descricao'],['vagaModalidade','Modalidade'],['vagaNivel','Nivel'],['vagaContrato','TipoContrato'],['vagaLocal','Localizacao'],['vagaArea','AreaProfissional'],['vagaSalarioMin','SalarioMin'],['vagaSalarioMax','SalarioMax']]) if (job[key] != null) $(`#${input}`).value = job[key];
    $('#vagaHabilidades').value = editedSkills.map(h=>h.NomeHabilidade).join(', ');
    $('#vagaConfidencial').checked = Boolean(job.SalarioConfidencial); $('#modalVagaEmpresa').showModal();
  }
  $('#novaVaga').addEventListener('click', run(async () => editJob()));
  $('#fecharVagaEmpresa').addEventListener('click', () => $('#modalVagaEmpresa').close());
  $('#formVagaEmpresa').addEventListener('submit', run(async event => {
    event.preventDefault(); const button = event.submitter; button.disabled = true;
    try {
      const data = {titulo:$('#vagaTitulo').value.trim(),descricao:$('#vagaDescricao').value.trim(),modalidade:$('#vagaModalidade').value,nivel:$('#vagaNivel').value,tipo_contrato:$('#vagaContrato').value || null,localizacao:$('#vagaLocal').value || null,area_profissional:$('#vagaArea').value.trim() || null,salario_min:$('#vagaSalarioMin').value || null,salario_max:$('#vagaSalarioMax').value || null,salario_confidencial:$('#vagaConfidencial').checked};
      const id = $('#vagaId').value; if (!id) data.id_empresa = company.ID_Empresas;
      const names = [...new Map($('#vagaHabilidades').value.split(',').map(n=>n.trim()).filter(Boolean).map(n=>[n.toLowerCase(),n])).values()];
      if (names.some(n=>n.length>100) || names.length>30) throw new Error('Use até 30 habilidades, com no máximo 100 caracteres por nome.');
      const saved = await api(id ? `/vagas/${id}` : '/vagas', {method:id ? 'PUT' : 'POST', body:JSON.stringify(data)});
      $('#vagaId').value = saved.ID_Vagas;
      for (const previous of [...editedSkills]) {
        if (!names.some(n=>n.toLowerCase()===previous.NomeHabilidade.toLowerCase())) {
          await api(`/vagas/${saved.ID_Vagas}/habilidades/${previous.ID_Vaga_Habilidades}`, {method:'DELETE'});
          editedSkills = editedSkills.filter(h=>h.ID_Vaga_Habilidades !== previous.ID_Vaga_Habilidades);
        }
      }
      for (const name of names) {
        if (editedSkills.some(h=>h.NomeHabilidade.toLowerCase()===name.toLowerCase())) continue;
        const skill = await api('/habilidades', {method:'POST',body:JSON.stringify({nome:name})});
        const linked = await api(`/vagas/${saved.ID_Vagas}/habilidades`, {method:'POST',body:JSON.stringify({id_habilidade:skill.ID_Habilidades,obrigatoria:true,peso:1})});
        editedSkills.push({...linked,NomeHabilidade:skill.Nome});
      }
      const perguntas = lerPerguntas();
      if (id || perguntas.length) await api(`/vagas/${saved.ID_Vagas}/perguntas`, {method:'PUT', body:JSON.stringify(perguntas)});
      if (!id) {
        await api(`/vagas/${saved.ID_Vagas}/publicar`, {method:'PATCH'});
      }
      $('#modalVagaEmpresa').close();
      await Promise.all([loadJobs(),loadMetrics()]);
      toast(id ? 'Vaga salva.' : 'Vaga criada e publicada para os candidatos.');
    } finally { button.disabled = false; }
  }));
  $('#listaVagasEmpresa').addEventListener('click', run(async event => {
    const button = event.target.closest('button'); if (!button) return;
    if (button.dataset.verCandidatos) { button.closest('details')?.removeAttribute('open'); document.querySelector('.nav-item[data-tab="candidaturas"]')?.click(); $('#filtroVagaEmpresa').value = button.dataset.verCandidatos; $('#filtroVagaEmpresa').dispatchEvent(new Event('change')); return; }
    button.closest('details.row-menu')?.removeAttribute('open');
    if (button.dataset.editar) { await editJob(jobs.find(v => v.ID_Vagas === button.dataset.editar)); return; }
    if (button.dataset.relatorio) { await baixarRelatorio('csv', button.dataset.relatorio); return; }
    if (!button.dataset.acao) return;
    if (button.dataset.acao === 'excluir' && !window.confirm('Excluir esta vaga da listagem? O histórico será preservado.')) return;
    button.disabled = true;
    try { await api(`/vagas/${button.dataset.vaga}${button.dataset.acao === 'excluir' ? '' : '/'+button.dataset.acao}`, {method:button.dataset.acao === 'excluir' ? 'DELETE' : 'PATCH'}); await Promise.all([loadJobs(),loadMetrics()]); toast('Vaga atualizada.'); } finally { button.disabled = false; }
  }));
  // Candidatos e processos, visão "Lista" (protótipo 2026): tabela com a pessoa, a situação e as ações.
  let candidaturasEmpresa = [];
  async function loadApplications() {
    const filter = $('#filtroVagaEmpresa').value, statusFilter = Number($('#filtroStatusEmpresa').value);
    candidaturasEmpresa = (await api('/candidaturas' + (filter ? `?id_vaga=${encodeURIComponent(filter)}` : ''))).filter(c => !statusFilter || c.ID_Status_Candidatura === statusFilter);
    desenharCandidaturas();
  }
  function desenharCandidaturas() {
    const termo = semAcento($('#buscaCandidaturasEmpresa').value.trim());
    const lista = candidaturasEmpresa.filter(c => !termo || semAcento(c.NomeCandidato).includes(termo));
    if (!lista.length) {
      $('#listaCandidaturasEmpresa').innerHTML = `<div class="card"><div class="empty empty--c">${UI.ic('search')}<p>${candidaturasEmpresa.length ? 'Ninguém encontrado com esse nome.' : 'Ainda não há candidaturas.'}</p></div></div>`;
      return;
    }
    const linhas = lista.map(c => {
      const situacao = status.find(s => s.ID_Status_Candidatura === c.ID_Status_Candidatura)?.Descricao || c.StatusDescricao || '';
      const curriculo = c.CurriculoUrl ? `<a class="btn btn-t btn-sm" href="${esc(safeUrl(c.CurriculoUrl))}" target="_blank" rel="noopener">${UI.ic('file')}Abrir<span class="visually-hidden"> currículo anexado</span></a>` : '<span class="meta">Não anexado</span>';
      return `<tr><td data-l="Pessoa"><div class="row">${UI.av(c.NomeCandidato || '?', 's')}<span><b>${esc(c.NomeCandidato)}</b><small>${esc(c.TituloVaga)}</small></span></div></td>
        <td data-l="Situação">${UI.selo(c.ID_Status_Candidatura, situacao)}</td>
        <td data-l="Candidatura em">${esc(TalentixFormato.data(c.CriadaEm))}</td>
        <td data-l="Currículo">${curriculo}</td>
        <td class="r" data-l="Ações"><div class="btn-row vaga-acoes"><button type="button" class="btn btn-s btn-sm" data-processo="${esc(c.ID_Candidaturas)}">Ver processo</button><button type="button" class="ebtn" data-conversar="${esc(c.ID_Usuario_Candidato)}" data-contexto="${esc(c.ID_Candidaturas)}" aria-label="Mensagem para ${esc(c.NomeCandidato)}" title="Mensagem">${UI.ic('chat')}</button></div></td></tr>`;
    }).join('');
    $('#listaCandidaturasEmpresa').innerHTML = `<div class="tblw"><table class="tbl stk"><caption class="visually-hidden">Candidaturas recebidas</caption><thead><tr><th scope="col">Pessoa</th><th scope="col">Situação</th><th scope="col">Candidatura em</th><th scope="col">Currículo</th><th scope="col"><span class="visually-hidden">Ações</span></th></tr></thead><tbody>${linhas}</tbody></table></div>`;
  }
  $('#buscaCandidaturasEmpresa').addEventListener('input', () => desenharCandidaturas());
  $('#filtroVagaEmpresa').addEventListener('change', run(loadApplications));
  $('#filtroStatusEmpresa').addEventListener('change', run(loadApplications));
  $('#listaCandidaturasEmpresa').addEventListener('click', run(async event => {
    const button = event.target.closest('button'); if (!button) return;
    if (button.dataset.processo) await openProcess(button.dataset.processo);
    if (button.dataset.conversar) await Talentix.conversation(button.dataset.conversar, button.dataset.contexto);
  }));
  async function openProcess(id, abrir = true) {
    current = await api(`/candidaturas/${id}`); await loadRecruiters();
    const [profile, experiences, skills] = await Promise.all([api(`/candidatos/${current.ID_Candidatos}`),api(`/candidatos/${current.ID_Candidatos}/experiencias`),api(`/candidatos/${current.ID_Candidatos}/habilidades`)]);
    $('#processoTitulo').textContent = `Processo seletivo · ${current.NomeCandidato || 'Candidato'}`;
    $('#processoAbrirAts').href = `ats.html?vaga=${encodeURIComponent(current.ID_Vagas)}&candidatura=${encodeURIComponent(current.ID_Candidaturas)}`;
    $('#processoPerfil').innerHTML = `<p class="processo-vaga">${esc(current.TituloVaga || '')}</p><h3>${esc(profile.TituloProfissional || 'Perfil do candidato')}</h3><p>${esc(profile.Resumo)}</p><p>${esc(skills.map(h => h.NomeHabilidade).join(', '))}</p>${experiences.map(e => `<p>${esc(e.Cargo)} — ${esc(e.Empresa)}</p>`).join('')}${current.CurriculoUrl ? `<p><a href="${esc(safeUrl(current.CurriculoUrl))}" target="_blank" rel="noopener">Currículo anexado</a></p>` : ''}${current.CartaApresentacao ? `<p>${esc(current.CartaApresentacao)}</p>` : ''}`;
    $('#processoRespostas').innerHTML = (current.respostas || []).length ? `<h3 class="section-heading">Respostas da triagem</h3><dl class="triage-answers">${current.respostas.map(r => `<dt>${esc(r.Pergunta)}</dt><dd>${esc(r.Resposta)}</dd>`).join('')}</dl>` : '';
    $('#processoStatus').innerHTML = status.map(s => `<option value="${s.ID_Status_Candidatura}">${esc(s.Descricao)}</option>`).join(''); $('#processoStatus').value = current.ID_Status_Candidatura;
    $('#processoEtapas').innerHTML = current.etapas.map(e => `<article class="list-item"><div>${esc(e.Ordem)}. ${esc(e.Nome)} <span class="badge">${e.ID_Status_Etapa === 3 ? 'Concluída' : 'Em andamento'}</span></div><button class="btn btn-secondary" data-etapa="${esc(e.ID_Etapas_Processo)}" data-etapa-acao="${e.ID_Status_Etapa === 3 ? 'reabrir' : 'concluir'}">${e.ID_Status_Etapa === 3 ? 'Reabrir' : 'Concluir'}</button></article>`).join('');
    $('#processoEntrevistas').innerHTML = current.entrevistas.length ? current.entrevistas.map(e => `<article class="list-item"><div><p>${esc(TalentixFormato.dataHora(e.DataHora))} · ${esc(interviewLabels[e.ID_Status_Entrevista])}</p><p>${esc(e.LocalOuLink)}</p></div><div class="inline-actions">${[1,3].includes(e.ID_Status_Entrevista) ? `<button class="btn btn-secondary" data-entrevista="${esc(e.ID_Entrevistas)}" data-entrevista-acao="realizar">Marcar realizada</button><button class="btn-danger-ghost" data-entrevista="${esc(e.ID_Entrevistas)}" data-entrevista-acao="cancelar">Cancelar</button>` : ''}</div></article>`).join('') : '<p>Nenhuma entrevista agendada.</p>';
    $('#entrevistaRecrutador').innerHTML = recruiters.length ? recruiters.map(r => `<option value="${esc(r.ID_Recrutadores)}">${esc(r.NomeUsuario || 'Recrutador')} · ${esc(r.Cargo || 'Recrutador')}</option>`).join('') : '<option value="">Adicione um recrutador na aba Equipe</option>';
    if (abrir) $('#modalProcesso').showModal();
  }
  $('#fecharProcesso').addEventListener('click', () => $('#modalProcesso').close());
  // Retorno gentil ao candidato não selecionado: a mensagem vem pronta, mas só é enviada se a empresa quiser.
  const ID_STATUS_RECUSADA = 6;
  function mensagemDeRecusa(candidatura) {
    const nome = (candidatura.NomeCandidato || '').trim().split(/\s+/)[0] || '';
    const empresa = company?.NomeFantasia || company?.RazaoSocial || 'nossa equipe';
    return `Olá${nome ? ', ' + nome : ''}! Agradecemos seu interesse na vaga ${candidatura.TituloVaga || ''} e o tempo dedicado ao processo seletivo. Neste momento, decidimos seguir com outros perfis. Esperamos contar com sua participação em próximas oportunidades. Desejamos sucesso na sua jornada! Equipe ${empresa}.`;
  }
  $('#salvarStatus').addEventListener('click', run(async () => {
    const novoStatus = Number($('#processoStatus').value);
    const mudouParaRecusada = novoStatus === ID_STATUS_RECUSADA && Number(current.ID_Status_Candidatura) !== ID_STATUS_RECUSADA;
    await api(`/candidaturas/${current.ID_Candidaturas}/status?id_status_candidatura=${novoStatus}`, {method:'PATCH'});
    await openProcess(current.ID_Candidaturas, false); await loadApplications();
    if (mudouParaRecusada && current.ID_Usuario_Candidato) {
      $('#modalProcesso').close();
      await Talentix.conversation(current.ID_Usuario_Candidato, current.ID_Candidaturas);
      $('#msgConteudo').value = mensagemDeRecusa(current);
      toast('Status atualizado. Revise a mensagem de retorno e envie, se quiser.');
      return;
    }
    toast('Status atualizado.');
  }));
  $('#formEtapa').addEventListener('submit', run(async event => { event.preventDefault(); await api(`/candidaturas/${current.ID_Candidaturas}/etapas`, {method:'POST',body:JSON.stringify({nome:$('#etapaNome').value.trim(),ordem:Math.max(...current.etapas.map(e=>e.Ordem),0)+1})}); $('#formEtapa').reset(); await openProcess(current.ID_Candidaturas, false); }));
  $('#processoEtapas').addEventListener('click', run(async event => { if (!event.target.dataset.etapa) return; await api(`/etapas/${event.target.dataset.etapa}/${event.target.dataset.etapaAcao}`, {method:'PATCH'}); await openProcess(current.ID_Candidaturas, false); }));
  $('#formEntrevista').addEventListener('submit', run(async event => { event.preventDefault(); await api(`/candidaturas/${current.ID_Candidaturas}/entrevistas`, {method:'POST',body:JSON.stringify({id_recrutador:$('#entrevistaRecrutador').value,data_hora:$('#entrevistaData').value,tipo:'Entrevista',local_ou_link:$('#entrevistaLocal').value || null})}); $('#formEntrevista').reset(); await openProcess(current.ID_Candidaturas, false); toast('Entrevista agendada.'); }));
  $('#processoEntrevistas').addEventListener('click', run(async event => { if (!event.target.dataset.entrevista) return; await api(`/entrevistas/${event.target.dataset.entrevista}/${event.target.dataset.entrevistaAcao}`, {method:'PATCH'}); await openProcess(current.ID_Candidaturas, false); }));
  // Equipe (protótipo 2026): tabela com quem conduz entrevistas.
  async function loadRecruiters() {
    recruiters = await api(`/empresas/${company.ID_Empresas}/recrutadores`);
    if (!recruiters.length) { $('#listaRecrutadores').innerHTML = `<div class="card"><div class="empty empty--c">${UI.ic('team')}<p>Nenhum recrutador vinculado.</p></div></div>`; return; }
    const podeRemover = user.tipo_usuario === 'empresa';
    $('#listaRecrutadores').innerHTML = `<div class="tblw"><table class="tbl stk"><caption class="visually-hidden">Quem conduz entrevistas</caption><thead><tr><th scope="col">Pessoa</th><th scope="col">Cargo</th><th scope="col">Situação</th>${podeRemover ? '<th scope="col"><span class="visually-hidden">Ações</span></th>' : ''}</tr></thead><tbody>${recruiters.map(r => `<tr><td data-l="Pessoa"><div class="row">${UI.av(r.NomeUsuario || 'Recrutador', 's')}<span><b>${esc(r.NomeUsuario || 'Recrutador')}</b><small>${esc(r.EmailUsuario || '')}</small></span></div></td><td data-l="Cargo">${esc(r.Cargo || 'Recrutador')}</td><td data-l="Situação">${UI.seloTom('Ativo', 5, 'check')}</td>${podeRemover ? `<td class="r" data-l="Ações"><button type="button" class="btn btn-t btn-sm equipe-remover" data-remover-recrutador="${esc(r.ID_Recrutadores)}" aria-label="Remover o vínculo de ${esc(r.NomeUsuario || 'recrutador')}">${UI.ic('trash')}Remover vínculo</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
  }
  $('#formRecrutador').addEventListener('submit', run(async event => { event.preventDefault(); await api(`/empresas/${company.ID_Empresas}/recrutadores`, {method:'POST',body:JSON.stringify({id_usuario_recrutador:$('#recrUsuario').value.trim(),cargo:$('#recrCargo').value || null})}); await loadRecruiters(); toast('Recrutador adicionado.'); }));
  $('#listaRecrutadores').addEventListener('click', run(async event => { const botao = event.target.closest('[data-remover-recrutador]'); if (!botao) return; await api(`/recrutadores/${botao.dataset.removerRecrutador}`, {method:'DELETE'}); await loadRecruiters(); toast('Vínculo removido.'); }));
  $('#formEmpresa').addEventListener('submit', run(async event => { event.preventDefault(); await api(`/empresas/${company.ID_Empresas}`, {method:'PUT',body:JSON.stringify({nome_fantasia:$('#empresaNome').value || null,descricao:$('#empresaDescricao').value || null,setor:$('#empresaSetor').value || null,site_url:$('#empresaSite').value || null,endereco:$('#empresaEndereco').value || null})}); company = await api('/empresas/me'); desenharPerfil(); toast('Perfil atualizado.'); }));

  // Perfil da empresa (protótipo 2026): capa com logo, "Sobre", benefícios da página pública,
  // vagas publicadas e dados cadastrais. Tudo vem de /empresas/me, /vagas e /publicacao/empresa.
  let publicacaoEmpresa = null;
  async function loadPerfil() {
    // A configuração da página pública é do responsável pela empresa; o RH vê o perfil sem ela.
    publicacaoEmpresa = role === 'empresa' ? await api(`/publicacao/empresa?id_empresa=${encodeURIComponent(company.ID_Empresas)}`).catch(() => null) : null;
    desenharPerfil();
  }
  function desenharPerfil() {
    const nome = company.NomeFantasia || company.RazaoSocial || 'Empresa';
    $('#tituloEmpresa').textContent = nome;
    const logo = $('#empresaLogo');
    logo.innerHTML = UI.logo(nome, company.LogoUrl || '');
    $('#empresaCapaSetor').textContent = company.Setor || 'Setor não informado';
    const site = company.SiteUrl ? safeUrl(company.SiteUrl) : '';
    $('#empresaCapaFatos').innerHTML = [
      company.Endereco ? `<span>${UI.ic('pin')}${esc(company.Endereco)}</span>` : '',
      company.Porte ? `<span>${UI.ic('team')}${esc(company.Porte)}</span>` : '',
      site && site !== '#' ? `<span>${UI.ic('globe')}<a href="${esc(site)}" target="_blank" rel="noopener noreferrer">${esc(company.SiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, ''))}<span class="visually-hidden"> (abre em nova aba)</span></a></span>` : '',
    ].join('');
    $('#empresaCapaSelo').innerHTML = company.Verificada ? UI.seloTom('Verificada', 5, 'shield') : UI.seloTom('Ainda não verificada', 4, 'clock');
    $('#empresaSobre').textContent = company.Descricao || 'Conte aos candidatos o que a empresa faz e como é trabalhar nela. Preencha a descrição em "Dados da empresa".';
    $('#empresaSobre').classList.toggle('meta', !company.Descricao);
    const beneficios = Array.isArray(publicacaoEmpresa?.Beneficios) ? publicacaoEmpresa.Beneficios.filter(Boolean) : [];
    $('#empresaBeneficiosCard').hidden = !beneficios.length;
    $('#empresaBeneficios').innerHTML = beneficios.map(b => `<li class="tag">${esc(b)}</li>`).join('');
    const publica = publicacaoEmpresa?.Publicada && publicacaoEmpresa?.Slug;
    $('#empresaPaginaPublica').hidden = !publica;
    if (publica) $('#empresaPaginaPublica').href = `${API_BASE_URL}/p/empresa/${encodeURIComponent(publicacaoEmpresa.Slug)}`;
    const publicadas = jobs.filter(v => Number(v.ID_Status_Vaga) === 2);
    $('#empresaVagasPublicadas').innerHTML = publicadas.length
      ? publicadas.map(v => `<div class="lrow"><span class="lrow__m"><span class="lrow__t">${esc(v.Titulo)}</span><span class="lrow__s">${esc([v.Localizacao, v.Modalidade, v.PublicadaEm ? `publicada em ${TalentixFormato.diaMesCurto(v.PublicadaEm)}` : ''].filter(Boolean).join(' · '))}</span></span></div>`).join('')
      : '<p class="meta">Nenhuma vaga publicada agora.</p>';
    const fatos = [['Razão social', company.RazaoSocial], ['CNPJ', company.Cnpj], ['Setor', company.Setor], ['Porte', company.Porte], ['Sede', company.Endereco], ['Site', company.SiteUrl], ['Verificação', company.Verificada ? 'Verificada pelo Talentix' : 'Ainda não verificada']];
    $('#empresaFatos').innerHTML = fatos.map(([rotulo, valor]) => `<div><dt>${esc(rotulo)}</dt><dd>${valor ? esc(valor) : '<span class="meta">Não informado</span>'}</dd></div>`).join('');
  }
  $('#empresaTrocarLogo').addEventListener('click', () => $('#empresaLogoArquivo').click());
  $('#empresaLogoArquivo').addEventListener('change', run(async event => {
    const arquivo = event.target.files[0]; event.target.value = '';
    if (!arquivo) return;
    if (!/\.(png|jpe?g|webp)$/i.test(arquivo.name) || arquivo.size > 5 * 1024 * 1024) throw new Error('Escolha uma imagem PNG, JPG ou WebP com até 5 MB.');
    const corpo = new FormData(); corpo.append('arquivo', arquivo);
    const botao = $('#empresaTrocarLogo'); botao.disabled = true;
    try { const info = await api(`/uploads/logo-empresa/${company.ID_Empresas}`, {method:'POST', body:corpo}); company.LogoUrl = info.url; desenharPerfil(); toast('Logo atualizado.'); }
    finally { botao.disabled = false; }
  }));
  try {
    user = await api('/auth/me');
    if (user.tipo_usuario !== role) { window.location.assign(user.tipo_usuario === 'recrutador' ? 'dashboard-recrutador.html' : user.tipo_usuario === 'empresa' ? 'dashboard-empresa.html' : 'login.html'); return; }
    company = await api('/empresas/me'); status = await api('/dominios/status-candidatura');
    $('#filtroStatusEmpresa').innerHTML = '<option value="">Todos os status</option>' + status.map(s => `<option value="${esc(s.ID_Status_Candidatura)}">${esc(s.Descricao)}</option>`).join('');
    const nomeEmpresa = company.NomeFantasia || company.RazaoSocial || 'sua empresa';
    $('#tituloInicio').textContent = `Olá, ${String(user.Nome || '').split(' ')[0] || 'tudo bem'}`;
    const hoje = new Date().toLocaleDateString('pt-BR', {weekday:'long', day:'2-digit', month:'long'});
    $('#subtituloInicio').textContent = `${nomeEmpresa} · ${hoje}`;
    $('#userName').textContent = user.Nome; $('#userAvatar').textContent = user.Nome.charAt(0); $('#tituloEmpresa').textContent = company.NomeFantasia || company.RazaoSocial;
    const btnModoAdmin = $('#btnModoAdmin');
    const adminEmModoUsuario = user.tipo_principal === 'administrador' && user.modo_usuario;
    if (btnModoAdmin) {
      btnModoAdmin.hidden = !adminEmModoUsuario;
      btnModoAdmin.onclick = adminEmModoUsuario
        ? () => voltarAdministracao().catch(error => toast(error.message, true))
        : null;
    }
    for (const [input,key] of [['empresaNome','NomeFantasia'],['empresaDescricao','Descricao'],['empresaSetor','Setor'],['empresaSite','SiteUrl'],['empresaEndereco','Endereco']]) $(`#${input}`).value = company[key] || (key === 'NomeFantasia' ? company.RazaoSocial || '' : '');
    $('#recrUsuario').value = user.ID_Usuarios;
    if (user.tipo_usuario === 'recrutador') { document.querySelectorAll('[data-responsavel]').forEach(el=>el.hidden=true); $('#formEmpresa').querySelectorAll('input,textarea').forEach(el=>el.readOnly=true); }
    await Promise.all([loadMetrics(),loadJobs()]);
    Talentix.abrirAbaDaUrl();
  } catch(error) { toast(error.message, true); }
});
