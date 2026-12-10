document.addEventListener('DOMContentLoaded', async () => {
  const {$, esc, safeUrl, api, toast, bindTabs, bindLogout} = Talentix;
  let usuarios = [], empresas = [], cursos = [];
  const UI = window.TalentixUI;

  const run = fn => async event => { try { await fn(event); } catch (error) { toast(error.message, true); } };
  const dataBR = value => {
    if (!value) return '—';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString('pt-BR');
  };
  const vazio = (n, texto) => '<tr><td colspan="' + n + '" class="empty-cell">' + esc(texto) + '</td></tr>';
  // Selos com ícone (protótipo 2026): a cor e o ícone dizem a situação sem depender só do texto.
  const badgeAtivo = ativo => ativo ? UI.seloTom('Ativo', 5, 'check') : UI.seloTom('Desativado', 6, 'slash');
  const seloVerificacao = verificada => verificada ? UI.seloTom('Verificada', 5, 'shield') : UI.seloTom('Não verificada', 4, 'clock');
  // Mesmos assuntos do formulário público (html/contato.html).
  const ASSUNTOS_CONTATO = {candidato:'Candidato: dúvida sobre a conta', empresa:'Empresa: vagas ou plano', parceria:'Proposta de parceria', imprensa:'Imprensa', outro:'Outro assunto'};
  const SELO_DENUNCIA = {1:[6, 'flag'], 2:[3, 'search'], 3:[5, 'check'], 4:[7, 'x']};
  const seloLeitura = (lida, textoLida, textoNova) => lida ? UI.seloTom(textoLida, 7, 'check') : UI.seloTom(textoNova, 3, 'mail');
  // "20 fev 2026", como no protótipo.
  const dataCurta = valor => { const d = TalentixFormato.paraData(valor); return d ? `${TalentixFormato.diaMesCurto(valor)} ${d.toLocaleDateString('pt-BR', {timeZone:'America/Sao_Paulo', year:'numeric'})}` : '—'; };

  bindLogout();
  $('#btnModoUsuario')?.addEventListener('click', run(async () => {
    const button = $('#btnModoUsuario');
    if (button.disabled) return;
    button.disabled = true;
    try {
      await api('/auth/alternar-modo', {
        method: 'POST',
        body: JSON.stringify({modo_usuario: true}),
      });
      window.location.assign('dashboard.html');
    } finally {
      button.disabled = false;
    }
  }));

  async function metricas() {
    const d = await api('/dashboard/admin');
    Talentix.contador('denuncias', Number(d.denuncias_abertas) || 0, 'abertas');
    // Quatro números principais (protótipo 2026); os demais aparecem como detalhe de cada cartão.
    const cartoes = [
      ['Usuários', d.total_usuarios, `${d.total_candidatos} candidatos`, 'usuarios'],
      ['Empresas', d.total_empresas, `${d.assinaturas_ativas} assinaturas ativas`, 'empresas'],
      ['Vagas publicadas', d.total_vagas_ativas, `${d.total_candidaturas} candidaturas`, ''],
      ['Denúncias abertas', d.denuncias_abertas, d.denuncias_abertas ? 'aguardando análise' : 'nenhuma pendente', 'denuncias'],
    ];
    $('#metricasAdmin').innerHTML = cartoes.map(([nome, valor, detalhe]) => '<div class="card kpi"><span>' + esc(nome) + '</span><b>' + esc(valor ?? 0) + '</b><small>' + esc(detalhe) + '</small></div>').join('');
  }

  const ICONES_FILA = {denuncias:'flag', empresas:'building', contatos:'mail'};

  // Filas da moderação no Início (redesign 2026, lote 7): o que espera uma ação do administrador.
  async function filas() {
    const [painel, listaEmpresas, listaContatos] = await Promise.all([api('/dashboard/admin'), api('/admin/empresas?incluir_inativas=true'), api('/contato')]);
    const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
    const den = Number(painel.denuncias_abertas || 0);
    const emp = listaEmpresas.filter(e => !e.Verificada && e.Ativo !== false && e.Ativo !== 0).length;
    const con = listaContatos.filter(c => !c.Lido).length;
    const itens = [
      ['denuncias', den, plural(den, 'denúncia aberta', 'denúncias abertas'), 'Quem denunciou recebe um aviso com o resultado.', 'Analisar'],
      ['empresas', emp, plural(emp, 'empresa sem verificação', 'empresas sem verificação'), 'Confira os dados do cadastro antes de marcar como verificada.', 'Conferir'],
      ['contatos', con, plural(con, 'mensagem nova pelo formulário de contato', 'mensagens novas pelo formulário de contato'), 'Leia e marque como lida.', 'Ler'],
    ];
    $('#filasAdminLista').innerHTML = itens.map(([aba, total, titulo, sub, acao]) =>
      '<li>' + UI.ic(ICONES_FILA[aba]) + '<span class="tasks__texto"><b>' + esc(titulo) + '</b><span class="meta">' + esc(total ? sub : 'Em dia.') + '</span></span>' +
      (total ? '<button type="button" class="btn btn-o btn-sm" data-ir-aba="' + aba + '">' + esc(acao) + '</button>' : '') + '</li>').join('');
  }

  // Últimas ações registradas pela administração (tabela de auditoria, só ações ADMIN_*).
  const ACOES_ADMIN = {
    ADMIN_USUARIO_EDITADO: 'editou a conta', ADMIN_USUARIO_STATUS: 'mudou a situação da conta', ADMIN_USUARIO_EXCLUIDO: 'arquivou a conta',
    ADMIN_EMPRESA_EDITADA: 'editou a empresa', ADMIN_EMPRESA_STATUS: 'mudou a situação da empresa', ADMIN_EMPRESA_EXCLUIDA: 'arquivou a empresa',
  };
  async function ultimasAcoes() {
    const registros = (await api('/admin/auditoria?limite=200')).filter(a => ACOES_ADMIN[a.Acao]).slice(0, 6);
    $('#acoesAdmin').innerHTML = registros.length
      ? registros.map(a => '<li>' + UI.ic('history') + '<span class="tasks__texto"><span class="acao-admin">' + esc((a.UsuarioNome || 'Administração') + ' ' + ACOES_ADMIN[a.Acao]) + '</span><span class="meta">' + esc(TalentixFormato.dataHora(a.CriadoEm)) + '</span></span></li>').join('')
      : '<li><span class="meta">Nenhuma ação da administração registrada ainda.</span></li>';
  }

  // Gráfico de barras simples (CSS), acompanhado de tabela para leitores de tela.
  async function evolucaoSemanal() {
    const semanas = await api('/dashboard/admin/semanal?semanas=8');
    if (!Array.isArray(semanas) || !semanas.length) { $('#graficoSemanal').innerHTML = '<p class="empty-state">Sem dados no período.</p>'; return; }
    const maximo = Math.max(1, ...semanas.map(s => Math.max(s.cadastros, s.candidaturas)));
    const rotulo = s => TalentixFormato.data(s.semana).slice(0, 5);
    $('#graficoSemanal').innerHTML = '<div class="week-chart" aria-hidden="true">' + semanas.map(s =>
      '<div class="week-chart__col"><div class="week-chart__bars"><span class="week-chart__bar week-chart__bar--a" style="height:' + Math.round(s.cadastros / maximo * 100) + '%" title="' + esc(s.cadastros) + ' cadastros"></span><span class="week-chart__bar week-chart__bar--b" style="height:' + Math.round(s.candidaturas / maximo * 100) + '%" title="' + esc(s.candidaturas) + ' candidaturas"></span></div><small>' + esc(rotulo(s)) + '</small></div>').join('') + '</div>' +
      '<p class="week-chart__legend" aria-hidden="true"><span class="week-chart__dot week-chart__dot--a"></span> Cadastros <span class="week-chart__dot week-chart__dot--b"></span> Candidaturas</p>' +
      '<div class="visually-hidden"><table><caption>Evolução semanal</caption><thead><tr><th>Semana de</th><th>Cadastros</th><th>Candidaturas</th></tr></thead><tbody>' + semanas.map(s => '<tr><td>' + esc(TalentixFormato.data(s.semana)) + '</td><td>' + esc(s.cadastros) + '</td><td>' + esc(s.candidaturas) + '</td></tr>').join('') + '</tbody></table></div>';
  }
  document.querySelector('main').addEventListener('click', event => {
    const aba = event.target.closest('[data-ir-aba]');
    if (aba) document.querySelector('.nav-item[data-tab="' + aba.dataset.irAba + '"]')?.click();
  });

  // Ações menos usadas (e as que tiram acesso) ficam no menu "⋯", longe de cliques acidentais.
  function menuMais(nome, itens) {
    if (!itens) return '';
    return '<details class="row-menu"><summary class="ebtn" aria-label="Mais ações para ' + esc(nome) + '" title="Mais ações">' + UI.ic('dots') + '</summary><div class="row-menu__itens">' + itens + '</div></details>';
  }
  function botaoStatus(atributo, id, ativo) {
    return '<button type="button" class="row-menu__item' + (ativo ? ' row-menu__item--perigo' : '') + '" ' + atributo + '="' + esc(id) + '" data-ativo="' + (ativo ? '0' : '1') + '">' + (ativo ? 'Desativar acesso' : 'Reativar acesso') + '</button>';
  }

  function renderUsuarios(lista) {
    $('#usuariosAdmin').innerHTML = lista.length ? lista.map(u =>
      '<tr><td><strong>' + esc(u.Nome) + '</strong>' + (u.EhUsuarioAtual ? '<span class="mini-label">Você</span>' : '') +
      '<small class="cell-wrap">' + esc(u.Email) + (u.Telefone ? ' · ' + esc(u.Telefone) : '') + '</small></td>' +
      '<td>' + esc(u.Perfis) + '</td><td>' + badgeAtivo(Boolean(u.Ativo)) + '</td><td class="nowrap">' + esc(dataCurta(u.CriadoEm)) + '</td>' +
      '<td><div class="table-actions"><button class="btn btn-t btn-sm" data-u-edit="' + esc(u.ID_Usuarios) + '" aria-label="Editar ' + esc(u.Nome) + '">' + UI.ic('edit') + 'Editar</button>' +
      (u.EhUsuarioAtual ? '' : menuMais(u.Nome, botaoStatus('data-u-status', u.ID_Usuarios, Boolean(u.Ativo)))) +
      '</div></td></tr>'
    ).join('') : vazio(5,'Nenhum usuário encontrado.');
  }

  async function carregarUsuarios() {
    usuarios = await api('/admin/usuarios?incluir_inativos=true');
    filtrarUsuarios(false);
  }

  // Busca, filtros por perfil/status e paginação (20 por página), tudo no navegador.
  let paginaUsuarios = 1;
  const POR_PAGINA = 20;
  function filtrarUsuarios(resetarPagina = true) {
    if (resetarPagina !== false) paginaUsuarios = 1;
    const t = $('#buscaUsuarios').value.trim().toLowerCase();
    const perfil = $('#filtroPerfilUsuarios').value.toLowerCase();
    const ativo = $('#filtroStatusUsuarios').value;
    const lista = usuarios.filter(u =>
      (!t || [u.Nome,u.Email,u.Perfis,u.Telefone].some(v => String(v || '').toLowerCase().includes(t))) &&
      (!perfil || String(u.Perfis || '').toLowerCase().includes(perfil)) &&
      (ativo === '' || Boolean(u.Ativo) === (ativo === '1')));
    const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
    paginaUsuarios = Math.min(paginaUsuarios, paginas);
    renderUsuarios(lista.slice((paginaUsuarios - 1) * POR_PAGINA, paginaUsuarios * POR_PAGINA));
    $('#paginacaoUsuarios').innerHTML = lista.length > POR_PAGINA
      ? `<button type="button" class="btn btn-secondary btn-small" data-pagina="-1" ${paginaUsuarios <= 1 ? 'disabled' : ''}>Anterior</button><span>Página ${paginaUsuarios} de ${paginas} · ${esc(TalentixFormato.plural(lista.length, 'usuário', 'usuários'))}</span><button type="button" class="btn btn-secondary btn-small" data-pagina="1" ${paginaUsuarios >= paginas ? 'disabled' : ''}>Próxima</button>`
      : `<span>${esc(TalentixFormato.plural(lista.length, 'usuário', 'usuários'))}</span>`;
  }

  function renderEmpresas(lista) {
    $('#empresasAdmin').innerHTML = lista.length ? lista.map(e =>
      '<tr><td><div class="admin-empresa">' + UI.logo(e.NomeFantasia || e.RazaoSocial, e.LogoUrl || '', true) + '<div><strong>' + esc(e.NomeFantasia || e.RazaoSocial) + '</strong><small>' + esc([e.RazaoSocial, e.Cnpj].filter(Boolean).join(' · ')) + '</small>' +
      (e.Endereco ? '<small class="cell-wrap">' + esc(e.Endereco) + '</small>' : '') +
      (e.Descricao ? '<small class="cell-resumo" title="' + esc(e.Descricao) + '">' + esc(e.Descricao) + '</small>' : '') + '</div></div></td>' +
      '<td><strong>' + esc(e.NomeResponsavel) + '</strong><small class="cell-wrap">' + esc(e.EmailResponsavel) + (e.TelefoneResponsavel ? ' · ' + esc(e.TelefoneResponsavel) : '') + '</small></td>' +
      '<td>' + esc(TalentixFormato.plural(e.FuncionariosCadastrados ?? 0, 'pessoa', 'pessoas')) + '<small>' + esc(TalentixFormato.plural(e.VagasAtivas ?? 0, 'vaga ativa', 'vagas ativas')) + '</small></td>' +
      '<td><span class="badges-linha">' + seloVerificacao(e.Verificada) + badgeAtivo(Boolean(e.Ativo)) + '</span></td>' +
      '<td><div class="table-actions">' +
      (e.Verificada ? '' : '<button class="btn btn-s btn-sm" data-e-check="' + esc(e.ID_Empresas) + '">' + UI.ic('shield') + 'Verificar</button>') +
      menuMais(e.NomeFantasia || e.RazaoSocial,
        '<button type="button" class="row-menu__item" data-e-edit="' + esc(e.ID_Empresas) + '">' + UI.ic('edit') + 'Editar dados</button>' +
        botaoStatus('data-e-status', e.ID_Empresas, Boolean(e.Ativo))) +
      '</div></td></tr>'
    ).join('') : vazio(5,'Nenhuma empresa encontrada.');
  }

  async function carregarEmpresas() {
    empresas = await api('/admin/empresas?incluir_inativas=true');
    renderEmpresas(empresas);
  }

  function filtrarEmpresas() {
    const t = $('#buscaEmpresas').value.trim().toLowerCase();
    renderEmpresas(!t ? empresas : empresas.filter(e => [e.NomeFantasia,e.RazaoSocial,e.Cnpj,e.NomeResponsavel,e.EmailResponsavel,e.Setor,e.Endereco].some(v => String(v || '').toLowerCase().includes(t))));
  }

  // Denúncias por situação (protótipo 2026). Uma denúncia decidida agora continua à vista em
  // "Abertas", com a nova situação, até a pessoa trocar de aba.
  const GRUPOS_DENUNCIA = [['abertas', 'Abertas', [1,2]], ['resolvidas', 'Resolvidas', [3]], ['rejeitadas', 'Rejeitadas', [4]], ['todas', 'Todas', [1,2,3,4]]];
  let grupoDenuncia = 'abertas', listaDenuncias = [];
  const decididasAgora = new Set();
  async function denuncias() {
    listaDenuncias = await api('/admin/denuncias');
    desenharDenuncias();
  }
  function desenharDenuncias() {
    const conta = st => listaDenuncias.filter(d => st.includes(d.ID_Status_Denuncia)).length;
    $('#gruposDenuncias').innerHTML = GRUPOS_DENUNCIA.map(([id, nome, st]) => '<button type="button" class="segmentos__item" data-grupo="' + id + '"' + (id === grupoDenuncia ? ' aria-current="page"' : '') + '>' + nome + ' <span class="segmentos__conta">' + conta(st) + '</span></button>').join('');
    const status = GRUPOS_DENUNCIA.find(g => g[0] === grupoDenuncia)[2];
    const data = listaDenuncias.filter(d => status.includes(d.ID_Status_Denuncia) || (grupoDenuncia === 'abertas' && decididasAgora.has(d.ID_Denuncias)));
    $('#denunciasAdmin').innerHTML = data.length ? data.map(d => {
      const alvo = d.VagaTitulo ? 'Vaga: ' + d.VagaTitulo : 'Usuário: ' + (d.AlvoNome || '—');
      const aberta = [1,2].includes(d.ID_Status_Denuncia);
      return '<li class="adm-item"><span class="item__ic">' + UI.ic(d.VagaTitulo ? 'briefcase' : 'user') + '</span>' +
        '<div class="adm-item__m"><b class="adm-item__t">' + esc(d.Motivo) + '</b>' +
        '<span class="adm-item__s">' + esc(alvo) + (d.AlvoEmail && !d.VagaTitulo ? ' (' + esc(d.AlvoEmail) + ')' : '') + ' · ' + esc(dataCurta(d.CriadaEm)) + '</span>' +
        '<p class="adm-item__desc">' + esc(d.Descricao || 'Sem descrição.') + '</p>' +
        '<span class="adm-item__s">Denunciada por ' + esc(d.DenuncianteNome) + (d.DenuncianteEmail ? ' · ' + esc(d.DenuncianteEmail) : '') + '</span></div>' +
        '<div class="adm-item__lado">' + UI.seloTom(d.StatusDescricao || '—', ...(SELO_DENUNCIA[d.ID_Status_Denuncia] || [1, 'info'])) +
        (aberta
          ? '<div class="btn-row"><button class="btn btn-o btn-sm" data-denuncia="' + esc(d.ID_Denuncias) + '" data-status="4">Rejeitar</button><button class="btn btn-p btn-sm" data-denuncia="' + esc(d.ID_Denuncias) + '" data-status="3">' + UI.ic('check') + 'Resolver</button></div>'
          : '<small>' + esc(d.AdministradorNome ? 'Decidida por ' + d.AdministradorNome : 'Concluída') + '</small>') +
        '</div></li>';
    }).join('') : '<li class="empty empty--c">' + UI.ic('flag') + '<p>' + esc(grupoDenuncia === 'abertas' ? 'Nenhuma denúncia aberta.' : 'Nenhuma denúncia nesta situação.') + '</p></li>';
  }

  async function contatos() {
    const data = await api('/contato');
    $('#contatosAdmin').innerHTML = data.length ? data.map(c =>
      '<li class="adm-item">' + UI.av(c.Nome, 'm') + '<div class="adm-item__m"><b class="adm-item__t">' + esc(c.Nome) + '</b>' +
      '<span class="adm-item__s">' + esc([ASSUNTOS_CONTATO[c.Assunto] || c.Assunto, c.Email, dataCurta(c.CriadoEm)].filter(Boolean).join(' · ')) + '</span>' +
      '<p class="adm-item__desc">' + esc(c.Mensagem) + '</p></div>' +
      '<div class="adm-item__lado">' + seloLeitura(c.Lido, 'Lida', 'Nova') +
      (c.Lido ? '' : '<button class="btn btn-o btn-sm" data-contato="' + esc(c.ID_Contatos) + '">' + UI.ic('check') + 'Marcar como lida</button>') + '</div></li>'
    ).join('') : '<li class="empty empty--c">' + UI.ic('mail') + '<p>Nenhuma mensagem de contato.</p></li>';
  }

  async function notificacoes() {
    const data = await api('/admin/notificacoes?limite=500');
    $('#notificacoesAdmin').innerHTML = data.length ? data.map(n =>
      '<tr><td><strong>' + esc(n.UsuarioNome) + '</strong><small>' + esc(n.UsuarioEmail) + '</small></td><td>' + esc(n.Titulo) + '</td><td class="cell-wrap">' + esc(n.Mensagem) + '</td><td>' + esc(n.Tipo || '—') + '</td><td>' +
      (n.Lida ? UI.seloTom('Lida', 7, 'check') : UI.seloTom('Pendente', 4, 'clock')) + '</td><td>' + esc(dataBR(n.CriadaEm)) + '</td></tr>'
    ).join('') : vazio(6,'Nenhuma notificação registrada.');
  }

  async function mensagens() {
    const data = await api('/admin/mensagens?limite=500');
    $('#mensagensAdmin').innerHTML = data.length ? data.map(m =>
      '<tr><td><strong>' + esc(m.RemetenteNome) + '</strong><small>' + esc(m.RemetenteEmail) + '</small></td><td><strong>' + esc(m.DestinatarioNome) + '</strong><small>' + esc(m.DestinatarioEmail) + '</small></td><td class="cell-wrap">' + esc(m.Conteudo) + '</td><td>' + esc(m.ID_Candidaturas || 'Mensagem direta') + '</td><td>' +
      seloLeitura(m.Lida, 'Lida', 'Não lida') + '</td><td>' + esc(dataBR(m.EnviadaEm)) + '</td></tr>'
    ).join('') : vazio(6,'Nenhuma mensagem registrada.');
  }

  async function catalogo() {
    const [data,idiomas] = await Promise.all([api('/cursos'),api('/idiomas')]); cursos=data;
    $('#contaCursos').textContent = data.length;
    $('#contaIdiomas').textContent = idiomas.length;
    $('#cursosAdmin').innerHTML = data.length ? data.map(c =>
      '<li class="cat-item"><span class="item__ic">' + UI.ic('book') + '</span><div class="cat-item__m"><b>' + esc(c.Titulo) + '</b>' +
      '<span class="cat-item__s">' + esc([c.Plataforma, c.Categoria].filter(Boolean).join(' · ') || 'Sem plataforma informada') + '</span>' +
      (c.Url ? '<a class="cat-item__link" href="' + esc(safeUrl(c.Url)) + '" target="_blank" rel="noopener">' + UI.ic('ext') + 'Abrir curso</a>' : '') + '</div>' +
      '<div class="cat-item__acoes"><button type="button" class="ebtn" data-editar-curso="' + esc(c.ID_Cursos) + '" aria-label="Editar ' + esc(c.Titulo) + '" title="Editar">' + UI.ic('edit') + '</button>' +
      '<button type="button" class="ebtn ebtn--perigo" data-excluir-curso="' + esc(c.ID_Cursos) + '" aria-label="Desativar ' + esc(c.Titulo) + '" title="Desativar">' + UI.ic('slash') + '</button></div></li>').join('')
      : '<li class="empty empty--c">' + UI.ic('book') + '<p>Nenhum curso cadastrado.</p></li>';
    $('#idiomasAdmin').innerHTML = idiomas.length
      ? idiomas.map(i => '<span class="language-chip">' + esc(i.Nome) + '</span>').join('')
      : '<span class="language-empty">Nenhum idioma cadastrado.</span>';
  }

  bindTabs(async tab => {
    const f={metricas:async()=>Promise.all([metricas(),evolucaoSemanal(),filas(),ultimasAcoes()]),usuarios:carregarUsuarios,empresas:carregarEmpresas,denuncias,catalogo,contatos,notificacoes,mensagens};
    await f[tab]?.();
  });

  $('#buscaUsuarios').addEventListener('input',filtrarUsuarios);
  $('#filtroPerfilUsuarios').addEventListener('change',filtrarUsuarios);
  $('#filtroStatusUsuarios').addEventListener('change',filtrarUsuarios);
  $('#paginacaoUsuarios').addEventListener('click',e=>{const b=e.target.closest('[data-pagina]');if(!b)return;paginaUsuarios+=Number(b.dataset.pagina);filtrarUsuarios(false);});
  $('#buscaEmpresas').addEventListener('input',filtrarEmpresas);

  $('#usuariosAdmin').addEventListener('click',run(async e=>{
    const edit=e.target.dataset.uEdit, stat=e.target.dataset.uStatus;
    if(edit){const u=usuarios.find(x=>x.ID_Usuarios===edit); if(!u)return; $('#usuarioId').value=u.ID_Usuarios;$('#usuarioNome').value=u.Nome||'';$('#usuarioEmail').value=u.Email||'';$('#usuarioTelefone').value=u.Telefone||'';$('#modalUsuario').showModal();}
    if(stat){const ativo=e.target.dataset.ativo==='1';if(!ativo&&!confirm('Desativar este usuário? Ele perde o acesso até ser reativado.'))return;await api('/admin/usuarios/'+stat+'/status',{method:'PATCH',body:JSON.stringify({ativo})});await Promise.all([carregarUsuarios(),metricas()]);toast(ativo?'Usuário ativado.':'Usuário desativado.');}
    
  }));

  $('#formUsuarioAdmin').addEventListener('submit',run(async e=>{e.preventDefault();await api('/admin/usuarios/'+$('#usuarioId').value,{method:'PUT',body:JSON.stringify({nome:$('#usuarioNome').value.trim(),email:$('#usuarioEmail').value.trim(),telefone:$('#usuarioTelefone').value.trim()||null})});$('#modalUsuario').close();await carregarUsuarios();toast('Usuário atualizado.');}));

  $('#empresasAdmin').addEventListener('click',run(async e=>{
    const edit=e.target.dataset.eEdit, check=e.target.dataset.eCheck, stat=e.target.dataset.eStatus;
    if(edit){const x=empresas.find(v=>v.ID_Empresas===edit);if(!x)return;$('#empresaId').value=x.ID_Empresas;$('#empresaRazao').value=x.RazaoSocial||'';$('#empresaFantasia').value=x.NomeFantasia||'';$('#empresaCnpj').value=x.Cnpj||'';$('#empresaSetor').value=x.Setor||'';$('#empresaPorte').value=x.Porte||'';$('#empresaSite').value=x.SiteUrl||'';$('#empresaEndereco').value=x.Endereco||'';$('#empresaDescricao').value=x.Descricao||'';$('#empresaVerificada').checked=Boolean(x.Verificada);$('#modalEmpresa').showModal();}
    if(check){await api('/empresas/'+check+'/verificar',{method:'PATCH'});await carregarEmpresas();toast('Empresa verificada.');}
    if(stat){const ativo=e.target.dataset.ativo==='1';if(!ativo&&!confirm('Desativar esta empresa? As vagas e o acesso dela ficam suspensos até ser reativada.'))return;await api('/admin/empresas/'+stat+'/status',{method:'PATCH',body:JSON.stringify({ativo})});await Promise.all([carregarEmpresas(),metricas()]);toast(ativo?'Empresa ativada.':'Empresa desativada.');}
    
  }));

  $('#formEmpresaAdmin').addEventListener('submit',run(async e=>{e.preventDefault();await api('/admin/empresas/'+$('#empresaId').value,{method:'PUT',body:JSON.stringify({razao_social:$('#empresaRazao').value.trim(),nome_fantasia:$('#empresaFantasia').value.trim()||null,cnpj:$('#empresaCnpj').value.trim(),descricao:$('#empresaDescricao').value.trim()||null,setor:$('#empresaSetor').value.trim()||null,porte:$('#empresaPorte').value.trim()||null,site_url:$('#empresaSite').value.trim()||null,endereco:$('#empresaEndereco').value.trim()||null,verificada:$('#empresaVerificada').checked})});$('#modalEmpresa').close();await carregarEmpresas();toast('Empresa atualizada.');}));

  $('#gruposDenuncias').addEventListener('click',e=>{const b=e.target.closest('[data-grupo]');if(!b)return;grupoDenuncia=b.dataset.grupo;decididasAgora.clear();desenharDenuncias();});
  $('#denunciasAdmin').addEventListener('click',run(async e=>{if(!e.target.dataset.denuncia)return;decididasAgora.add(e.target.dataset.denuncia);await api('/denuncias/'+e.target.dataset.denuncia+'/resolver',{method:'PATCH',body:JSON.stringify({id_status_denuncia:Number(e.target.dataset.status)})});await Promise.all([denuncias(),metricas(),notificacoes()]);toast('Denúncia atualizada.');}));
  $('#contatosAdmin').addEventListener('click',run(async e=>{if(!e.target.dataset.contato)return;await api('/contato/'+e.target.dataset.contato+'/marcar-lido',{method:'PATCH'});await contatos();toast('Contato marcado como lido.');}));
  // Em telas estreitas cada linha das tabelas vira um cartão: cada célula recebe
  // o nome da sua coluna (data-label), que o CSS mostra antes do valor.
  document.querySelectorAll('.admin-table').forEach(tabela=>{
    const rotulos=[...tabela.querySelectorAll('thead th')].map(th=>th.textContent.trim());
    const rotular=()=>tabela.querySelectorAll('tbody tr').forEach(tr=>[...tr.children].forEach((td,i)=>{if(rotulos[i]&&!td.hasAttribute('colspan'))td.dataset.label=rotulos[i];}));
    const corpo=tabela.querySelector('tbody');
    if(corpo){new MutationObserver(rotular).observe(corpo,{childList:true});rotular();}
  });
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.close)?.close()));

  function limparFormCurso(){$('#formCursoAdmin').reset();$('#cursoId').value='';$('#tituloFormCurso').textContent='Novo curso';}
  $('#limparCurso').addEventListener('click',limparFormCurso);
  $('#catalogoNovoCurso').addEventListener('click',()=>{mostrarCatalogo('cursos');limparFormCurso();$('#cursoTitulo').scrollIntoView({block:'center'});$('#cursoTitulo').focus();});
  // Catálogo em duas partes (protótipo 2026): cursos e idiomas.
  function mostrarCatalogo(parte){
    document.querySelectorAll('#gruposCatalogo [data-catalogo]').forEach(b=>{if(b.dataset.catalogo===parte)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    $('#catalogoCursos').hidden=parte!=='cursos';$('#catalogoIdiomas').hidden=parte!=='idiomas';$('#catalogoNovoCurso').hidden=parte!=='cursos';
  }
  $('#gruposCatalogo').addEventListener('click',e=>{const b=e.target.closest('[data-catalogo]');if(b)mostrarCatalogo(b.dataset.catalogo);});
  $('#formCursoAdmin').addEventListener('submit',run(async e=>{e.preventDefault();const d={titulo:$('#cursoTitulo').value.trim(),descricao:$('#cursoDescricao').value||null,plataforma:$('#cursoPlataforma').value||null,categoria:$('#cursoCategoria').value||null,url:$('#cursoUrl').value||null},id=$('#cursoId').value;await api(id?'/cursos/'+id:'/cursos',{method:id?'PUT':'POST',body:JSON.stringify(d)});limparFormCurso();await catalogo();toast('Curso salvo.');}));
  $('#cursosAdmin').addEventListener('click',run(async e=>{if(e.target.dataset.editarCurso){const c=cursos.find(x=>x.ID_Cursos===e.target.dataset.editarCurso);if(!c)return;$('#cursoId').value=c.ID_Cursos;[['cursoTitulo','Titulo'],['cursoDescricao','Descricao'],['cursoPlataforma','Plataforma'],['cursoCategoria','Categoria'],['cursoUrl','Url']].forEach(([i,k])=>$('#'+i).value=c[k]||'');$('#tituloFormCurso').textContent='Editar curso';$('#cursoTitulo').scrollIntoView({block:'center'});$('#cursoTitulo').focus();}if(e.target.dataset.excluirCurso){await api('/cursos/'+e.target.dataset.excluirCurso,{method:'DELETE'});await catalogo();}}));
  $('#formIdiomaAdmin').addEventListener('submit',run(async e=>{e.preventDefault();await api('/idiomas',{method:'POST',body:JSON.stringify({nome:$('#idiomaNome').value.trim()})});$('#formIdiomaAdmin').reset();await catalogo();toast('Idioma adicionado.');}));

  try{
    const user=await api('/auth/me');
    if(user.tipo_usuario!=='administrador' || user.tipo_principal!=='administrador'){location.assign('login.html');return;}
    $('#userName').textContent=user.Nome;$('#userAvatar').textContent=user.Nome.charAt(0).toUpperCase();
    const modos = {recrutador:'Acessar painel do recrutador', empresa:'Acessar painel da empresa', candidato:'Acessar painel do candidato', usuario:'Acessar minha conta'};
    $('#btnModoUsuario').textContent = modos[user.tipo_alternativo] || 'Acessar outro perfil';
    $('#btnModoUsuario').disabled = false;
    await Promise.all([metricas(),evolucaoSemanal(),carregarUsuarios(),filas(),ultimasAcoes()]);
    Talentix.abrirAbaDaUrl();
  }catch(error){toast(error.message,true);}
});
