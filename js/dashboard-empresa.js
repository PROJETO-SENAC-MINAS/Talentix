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
      ['Completar os dados da empresa (descrição e setor)', Boolean(company.Descricao && company.Setor), 'perfil'],
      ['Publicar a primeira vaga', vagasPublicadas > 0, 'vagas'],
      ['Convidar alguém da equipe de recrutamento', equipe.length > 0, 'recrutadores'],
    ];
    const feitos = passos.filter(p => p[1]).length;
    if (feitos === passos.length) return '';
    return section('Primeiros passos', `<p class="home-item__meta">${feitos} de ${passos.length} concluídos</p><div class="home-progress" aria-hidden="true"><span style="width:${Math.round(feitos / passos.length * 100)}%"></span></div><ul class="checklist">${passos.map(([texto, feito, aba]) => `<li class="${feito ? 'feito' : ''}"><span aria-hidden="true">${feito ? '✓' : '○'}</span> ${feito ? `${esc(texto)} <span class="visually-hidden">(concluído)</span>` : `<button type="button" class="btn-link" data-ir-aba="${aba}">${esc(texto)}</button>`}</li>`).join('')}</ul>`);
  }

  // Início: números com contexto e listas do que pede atenção hoje.
  const plural = (...args) => TalentixFormato.plural(...args);
  const section = (title, body, action = '') => `<section class="card home-card"><div class="home-card__head"><h2 class="home-card__title">${esc(title)}</h2>${action}</div>${body}</section>`;
  const emptyLine = text => `<p class="empty-state">${esc(text)}</p>`;
  async function loadMetrics() {
    const [data, home] = await Promise.all([
      api(`/dashboard/empresa/${company.ID_Empresas}`),
      api(`/dashboard/inicio/empresa/${company.ID_Empresas}`).catch(() => null),
    ]);
    const summary = home?.resumo || {};
    const cards = [
      ['Candidaturas recebidas', data.total_candidaturas_recebidas, home ? `${plural(summary.candidaturas_novas_7d ?? 0, 'nova', 'novas')} nos últimos 7 dias` : '', 'candidaturas'],
      ['Vagas publicadas', data.vagas_publicadas, plural(data.total_vagas ?? 0, 'vaga cadastrada', 'vagas cadastradas'), 'vagas'],
      ['Entrevistas', summary.entrevistas_7d ?? 0, 'nos próximos 7 dias', ''],
      ['Contratações', summary.contratacoes ?? 0, 'candidaturas aprovadas', ''],
    ];
    $('#metricasEmpresa').innerHTML = cards.map(([name, value, context, tab]) => `<div class="card metric"><span>${esc(name)}</span><strong>${esc(value ?? 0)}</strong>${context ? `<small>${esc(context)}</small>` : ''}${tab ? `<button type="button" class="btn-link" data-ir-aba="${tab}">Ver lista</button>` : ''}</div>`).join('');
    if (!home || !Array.isArray(home.candidaturas_recentes)) { $('#inicioEmpresa').innerHTML = ''; return; }
    // "Para fazer hoje" (protótipo 2026): só itens que vêm dos dados reais da empresa.
    const nomes = lista => lista.slice(0, 2).map(e => `${e.NomeCandidato}, ${TalentixFormato.dataHora(e.DataHora)}`).join('; ');
    const todo = [
      summary.candidaturas_novas_7d > 0 && ['lista', `${plural(summary.candidaturas_novas_7d, 'candidatura nova', 'candidaturas novas')} para triar`, 'Recebidas nos últimos 7 dias.', 'Triar', 'data-ir-aba="candidaturas"'],
      home.proximas_entrevistas.length > 0 && ['calendario', `${plural(home.proximas_entrevistas.length, 'entrevista', 'entrevistas')} nos próximos 7 dias`, nomes(home.proximas_entrevistas) + (home.proximas_entrevistas.length > 2 ? '…' : '.'), 'Ver agenda', 'data-href="central.html?aba=agenda"'],
      home.candidatos_parados.length > 0 && ['relogio', `${plural(home.candidatos_parados.length, 'pessoa parada', 'pessoas paradas')} há mais de 7 dias`, 'Na mesma etapa do pipeline desde a última semana.', 'Abrir pipeline', 'data-href="ats.html"'],
      role === 'recrutador' && home.minhas_tarefas.length > 0 && ['check', `${plural(home.minhas_tarefas.length, 'tarefa pendente', 'tarefas pendentes')} para você`, home.minhas_tarefas.slice(0, 2).map(t => t.Titulo).join('; ') + '.', 'Ver tarefas', 'data-href="central.html"'],
    ].filter(Boolean);
    const icone = nome => `<svg class="nav-icon home-tasks__icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${{lista:'<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',calendario:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',relogio:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',check:'<path d="M5 12l5 5 9-10"/>'}[nome]}</svg>`;
    const tarefasHtml = todo.length
      ? `<ul class="home-tasks">${todo.map(([ic, titulo, sub, acao, attrs]) => `<li>${icone(ic)}<div class="home-tasks__texto"><p class="home-item__title">${esc(titulo)}</p><p class="home-item__meta">${esc(sub)}</p></div><button type="button" class="btn btn-secondary btn-small" ${attrs}>${esc(acao)}</button></li>`).join('')}</ul>`
      : emptyLine('Tudo em dia. Quando chegarem candidaturas ou entrevistas, elas aparecem aqui.');
    const dia = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? ['–', ''] : [String(d.getDate()).padStart(2, '0'), d.toLocaleDateString('pt-BR', {weekday:'short'}).replace('.', '')]; };
    const interviews = home.proximas_entrevistas.map(e => { const [n, sem] = dia(e.DataHora); return `<article class="home-item home-item--data"><span class="data-tile" aria-hidden="true"><b>${esc(n)}</b><span>${esc(sem)}</span></span><div><p class="home-item__title">${esc(e.NomeCandidato)}</p><p class="home-item__meta">${esc(TalentixFormato.dataHora(e.DataHora))} · ${esc(e.TituloVaga)}${e.LocalOuLink ? ' · ' + esc(e.LocalOuLink) : ''}</p></div><button type="button" class="btn btn-secondary btn-small" data-processo="${esc(e.ID_Candidaturas)}">Abrir</button></article>`; }).join('');
    const recent = home.candidaturas_recentes.map(c => `<article class="home-item"><div><p class="home-item__title">${esc(c.NomeCandidato)}</p><p class="home-item__meta">${esc(c.TituloVaga)} · ${esc(TalentixFormato.data(c.CriadaEm))}</p></div><span class="badge status-${Number(c.ID_Status_Candidatura)}">${esc(c.StatusDescricao)}</span><button type="button" class="btn btn-secondary btn-small" data-processo="${esc(c.ID_Candidaturas)}">Ver processo</button></article>`).join('');
    const stalled = home.candidatos_parados.map(c => `<article class="home-item"><div><p class="home-item__title">${esc(c.NomeCandidato)}</p><p class="home-item__meta">${esc(c.NomeEtapa)} desde ${esc(TalentixFormato.data(c.EntradaEm))} · ${esc(c.TituloVaga)}</p></div><a class="btn btn-secondary btn-small" href="ats.html?vaga=${encodeURIComponent(c.ID_Vagas)}&candidatura=${encodeURIComponent(c.ID_Candidaturas)}">Mover no ATS</a></article>`).join('');
    const jobsBySituation = home.vagas_por_situacao.length ? `<ul class="home-chips">${home.vagas_por_situacao.map(v => `<li><strong>${esc(v.total)}</strong> ${esc(v.Descricao)}</li>`).join('')}</ul>` : emptyLine('Nenhuma vaga cadastrada ainda.');
    const principal = [
      section('Para fazer hoje', tarefasHtml, `<span class="home-item__meta">${plural(todo.length, 'item', 'itens')}</span>`),
      section('Candidaturas recentes', recent || emptyLine('Nenhuma candidatura recebida ainda.'), '<button type="button" class="btn-link" data-ir-aba="candidaturas">Ver todos</button>'),
    ];
    const lateral = [
      section('Próximas entrevistas', interviews || emptyLine('Nenhuma entrevista nos próximos 7 dias.'), '<a class="btn-link" href="central.html?aba=agenda">Agenda</a>'),
      stalled ? section('Parados há mais de 7 dias', stalled, '<a class="btn-link" href="ats.html">Abrir pipeline</a>') : '',
      section('Vagas por situação', jobsBySituation + '<p class="home-relatorio">Relatório de todas as vagas: <button type="button" class="btn-link" data-relatorio-geral="csv">CSV</button> <button type="button" class="btn-link" data-relatorio-geral="pdf">PDF</button></p>', '<button type="button" class="btn-link" data-ir-aba="vagas">Gerenciar vagas</button>'),
    ];
    const passos = await primeirosPassos(Number(data.vagas_publicadas) || 0);
    if (passos) principal.unshift(passos);
    $('#inicioEmpresa').innerHTML = `<div class="home-coluna">${principal.join('')}</div><div class="home-coluna home-coluna--lado">${lateral.join('')}</div>`;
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
  async function loadJobs() {
    jobs = await api(`/vagas?id_empresa=${company.ID_Empresas}&apenas_publicadas=false`);
    desenharVagas();
    const selected = $('#filtroVagaEmpresa').value;
    $('#filtroVagaEmpresa').innerHTML = '<option value="">Todas as vagas</option>' + jobs.map(v => `<option value="${esc(v.ID_Vagas)}">${esc(v.Titulo)}</option>`).join('');
    $('#filtroVagaEmpresa').value = selected;
  }
  // Lista de vagas no estilo do protótipo: abas por situação e linhas com as ações principais;
  // encerrar, relatório e excluir ficam no menu "⋯".
  let situacaoVagas = '';
  const SITUACOES = [['', 'Todas'], ['2', 'Publicadas'], ['1', 'Rascunhos'], ['3', 'Pausadas'], ['4', 'Encerradas']];
  function desenharVagas() {
    const conta = id => jobs.filter(v => String(v.ID_Status_Vaga) === id).length;
    $('#situacoesVagas').innerHTML = SITUACOES.filter(([id]) => !id || conta(id)).map(([id, nome]) => `<button type="button" class="segmentos__item" data-situacao="${id}"${id === situacaoVagas ? ' aria-current="page"' : ''}>${esc(nome)} <span class="segmentos__conta">${id ? conta(id) : jobs.length}</span></button>`).join('');
    const lista = jobs.filter(v => !situacaoVagas || String(v.ID_Status_Vaga) === situacaoVagas);
    $('#listaVagasEmpresa').innerHTML = lista.length ? lista.map(v => {
      const menu = [v.ID_Status_Vaga !== 4 ? `<button type="button" class="row-menu__item" data-acao="encerrar" data-vaga="${esc(v.ID_Vagas)}">Encerrar vaga</button>` : '',
        `<button type="button" class="row-menu__item" data-relatorio="${esc(v.ID_Vagas)}">Baixar relatório (CSV)</button>`,
        `<button type="button" class="row-menu__item row-menu__item--perigo" data-acao="excluir" data-vaga="${esc(v.ID_Vagas)}">Excluir</button>`].join('');
      return `<article class="list-item vaga-linha"><div class="list-item__main"><h2 class="list-item__heading">${esc(v.Titulo)}</h2><p>${[v.Localizacao, v.Modalidade].filter(Boolean).map(esc).join(' · ')}</p></div><span class="badge status-vaga-${Number(v.ID_Status_Vaga)}">${esc(labels[v.ID_Status_Vaga])}</span><div class="list-item__actions"><button type="button" class="btn btn-secondary btn-small" data-ver-candidatos="${esc(v.ID_Vagas)}">Ver candidatos</button><button class="btn btn-secondary btn-small" data-editar="${esc(v.ID_Vagas)}">Editar</button>${v.ID_Status_Vaga !== 2 ? `<button class="btn btn-primary btn-small" data-acao="publicar" data-vaga="${esc(v.ID_Vagas)}">Publicar</button>` : `<button class="btn btn-secondary btn-small" data-acao="pausar" data-vaga="${esc(v.ID_Vagas)}">Pausar</button>`}<details class="row-menu"><summary class="btn btn-secondary btn-small" aria-label="Mais ações para ${esc(v.Titulo)}" title="Mais ações">⋯</summary><div class="row-menu__itens">${menu}</div></details></div></article>`;
    }).join('') : `<p class="empty-state">${jobs.length ? 'Nenhuma vaga nesta situação.' : 'Crie a primeira vaga da empresa.'}</p>`;
  }
  $('#situacoesVagas').addEventListener('click', event => {
    const b = event.target.closest('[data-situacao]'); if (!b) return;
    situacaoVagas = b.dataset.situacao; desenharVagas();
  });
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
  async function loadApplications() {
    const filter = $('#filtroVagaEmpresa').value, statusFilter = Number($('#filtroStatusEmpresa').value);
    const records = (await api('/candidaturas' + (filter ? `?id_vaga=${encodeURIComponent(filter)}` : ''))).filter(c => !statusFilter || c.ID_Status_Candidatura === statusFilter);
    $('#listaCandidaturasEmpresa').innerHTML = records.length ? records.map(c => `<article class="list-item"><div class="list-item__main"><h2 class="list-item__heading">${esc(c.NomeCandidato)}</h2><p>${esc(c.TituloVaga)} · candidatura em ${esc(TalentixFormato.data(c.CriadaEm))}</p><span class="badge status-${Number(c.ID_Status_Candidatura)}">${esc(status.find(s => s.ID_Status_Candidatura === c.ID_Status_Candidatura)?.Descricao)}</span><p>${c.CurriculoUrl ? `<a href="${esc(safeUrl(c.CurriculoUrl))}" target="_blank" rel="noopener">Abrir currículo anexado</a>` : 'Nenhum currículo anexado.'}</p></div><div class="list-item__actions"><button class="btn btn-primary" data-processo="${esc(c.ID_Candidaturas)}">Ver processo</button><button class="btn btn-secondary" data-conversar="${esc(c.ID_Usuario_Candidato)}" data-contexto="${esc(c.ID_Candidaturas)}">Mensagem</button></div></article>`).join('') : '<p class="empty-state">Ainda não há candidaturas.</p>';
  }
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
  async function loadRecruiters() {
    recruiters = await api(`/empresas/${company.ID_Empresas}/recrutadores`);
    $('#listaRecrutadores').innerHTML = recruiters.length ? recruiters.map(r => `<article class="list-item"><div><h2 class="list-item__heading">${esc(r.NomeUsuario || 'Recrutador')}</h2><p>${esc(r.Cargo || 'Recrutador')} · ${esc(r.EmailUsuario || '')}</p></div>${user.tipo_usuario === 'empresa' ? `<button class="btn-danger-ghost" data-remover-recrutador="${esc(r.ID_Recrutadores)}">Remover vínculo</button>` : ''}</article>`).join('') : '<p class="empty-state">Nenhum recrutador vinculado.</p>';
  }
  $('#formRecrutador').addEventListener('submit', run(async event => { event.preventDefault(); await api(`/empresas/${company.ID_Empresas}/recrutadores`, {method:'POST',body:JSON.stringify({id_usuario_recrutador:$('#recrUsuario').value.trim(),cargo:$('#recrCargo').value || null})}); await loadRecruiters(); toast('Recrutador adicionado.'); }));
  $('#listaRecrutadores').addEventListener('click', run(async event => { if (!event.target.dataset.removerRecrutador) return; await api(`/recrutadores/${event.target.dataset.removerRecrutador}`, {method:'DELETE'}); await loadRecruiters(); toast('Vínculo removido.'); }));
  $('#formEmpresa').addEventListener('submit', run(async event => { event.preventDefault(); await api(`/empresas/${company.ID_Empresas}`, {method:'PUT',body:JSON.stringify({nome_fantasia:$('#empresaNome').value || null,descricao:$('#empresaDescricao').value || null,setor:$('#empresaSetor').value || null,site_url:$('#empresaSite').value || null,endereco:$('#empresaEndereco').value || null})}); toast('Perfil atualizado.'); }));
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
