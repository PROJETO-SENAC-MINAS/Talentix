document.addEventListener('DOMContentLoaded', async () => {
  const {$, esc, safeUrl, api, toast, bindTabs, bindLogout} = Talentix;
  let usuarios = [], empresas = [], cursos = [];

  const run = fn => async event => { try { await fn(event); } catch (error) { toast(error.message, true); } };
  const dataBR = value => {
    if (!value) return '—';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString('pt-BR');
  };
  const vazio = (n, texto) => '<tr><td colspan="' + n + '" class="empty-cell">' + esc(texto) + '</td></tr>';
  const badgeAtivo = ativo => '<span class="badge ' + (ativo ? '' : 'badge-muted') + '">' + (ativo ? 'Ativo' : 'Inativo') + '</span>';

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
    $('#metricasAdmin').innerHTML = cartoes.map(([nome, valor, detalhe, aba]) => '<div class="card metric"><span>' + esc(nome) + '</span><strong>' + esc(valor) + '</strong><small class="metric__detalhe">' + esc(detalhe) + '</small>' + (aba ? '<button type="button" class="btn-link" data-ir-aba="' + aba + '">Ver</button>' : '') + '</div>').join('');
  }

  const ICONES_FILA = {
    denuncias: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    empresas: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M10 21v-4h4v4"/>',
    contatos: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  };
  const iconeFila = aba => `<svg class="nav-icon home-tasks__icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONES_FILA[aba]}</svg>`;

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
      '<li>' + iconeFila(aba) + '<div class="home-tasks__texto"><p class="home-item__title">' + esc(titulo) + '</p><p class="home-item__meta">' + esc(total ? sub : 'Em dia.') + '</p></div>' +
      (total ? '<button type="button" class="btn btn-secondary btn-small" data-ir-aba="' + aba + '">' + esc(acao) + '</button>' : '') + '</li>').join('');
  }

  // Últimas ações registradas pela administração (tabela de auditoria, só ações ADMIN_*).
  const ACOES_ADMIN = {
    ADMIN_USUARIO_EDITADO: 'editou a conta', ADMIN_USUARIO_STATUS: 'mudou a situação da conta', ADMIN_USUARIO_EXCLUIDO: 'arquivou a conta',
    ADMIN_EMPRESA_EDITADA: 'editou a empresa', ADMIN_EMPRESA_STATUS: 'mudou a situação da empresa', ADMIN_EMPRESA_EXCLUIDA: 'arquivou a empresa',
  };
  async function ultimasAcoes() {
    const registros = (await api('/admin/auditoria?limite=200')).filter(a => ACOES_ADMIN[a.Acao]).slice(0, 6);
    $('#acoesAdmin').innerHTML = registros.length
      ? registros.map(a => '<li><div class="home-tasks__texto"><p class="home-item__title">' + esc((a.UsuarioNome || 'Administração') + ' ' + ACOES_ADMIN[a.Acao]) + '</p><p class="home-item__meta">' + esc(TalentixFormato.dataHora(a.CriadoEm)) + '</p></div></li>').join('')
      : '<li><p class="home-item__meta">Nenhuma ação da administração registrada ainda.</p></li>';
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
    return '<details class="row-menu"><summary class="btn btn-secondary btn-small" aria-label="Mais ações para ' + esc(nome) + '" title="Mais ações">⋯</summary><div class="row-menu__itens">' + itens + '</div></details>';
  }
  function botaoStatus(atributo, id, ativo) {
    return '<button type="button" class="row-menu__item' + (ativo ? ' row-menu__item--perigo' : '') + '" ' + atributo + '="' + esc(id) + '" data-ativo="' + (ativo ? '0' : '1') + '">' + (ativo ? 'Desativar acesso' : 'Reativar acesso') + '</button>';
  }

  function renderUsuarios(lista) {
    $('#usuariosAdmin').innerHTML = lista.length ? lista.map(u =>
      '<tr><td><strong>' + esc(u.Nome) + '</strong>' + (u.EhUsuarioAtual ? '<span class="mini-label">Você</span>' : '') +
      '<small class="cell-wrap">' + esc(u.Email) + (u.Telefone ? ' · ' + esc(u.Telefone) : '') + '</small></td>' +
      '<td>' + esc(u.Perfis) + '</td><td>' + badgeAtivo(Boolean(u.Ativo)) + '</td><td class="nowrap">' + esc(TalentixFormato.data(u.CriadoEm)) + '</td>' +
      '<td><div class="table-actions"><button class="btn btn-secondary btn-small" data-u-edit="' + esc(u.ID_Usuarios) + '">Editar</button>' +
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
      '<tr><td><strong>' + esc(e.NomeFantasia || e.RazaoSocial) + '</strong><small>' + esc([e.RazaoSocial, e.Cnpj].filter(Boolean).join(' · ')) + '</small>' +
      (e.Endereco ? '<small class="cell-wrap">' + esc(e.Endereco) + '</small>' : '') +
      (e.Descricao ? '<small class="cell-resumo" title="' + esc(e.Descricao) + '">' + esc(e.Descricao) + '</small>' : '') + '</td>' +
      '<td><strong>' + esc(e.NomeResponsavel) + '</strong><small class="cell-wrap">' + esc(e.EmailResponsavel) + (e.TelefoneResponsavel ? ' · ' + esc(e.TelefoneResponsavel) : '') + '</small></td>' +
      '<td>' + esc(TalentixFormato.plural(e.FuncionariosCadastrados ?? 0, 'pessoa', 'pessoas')) + '<small>' + esc(TalentixFormato.plural(e.VagasAtivas ?? 0, 'vaga ativa', 'vagas ativas')) + '</small></td>' +
      '<td><span class="badges-linha">' + (e.Verificada ? '<span class="badge">Verificada</span>' : '<span class="badge badge-warning">Não verificada</span>') + badgeAtivo(Boolean(e.Ativo)) + '</span></td>' +
      '<td><div class="table-actions">' +
      (e.Verificada ? '' : '<button class="btn btn-primary btn-small" data-e-check="' + esc(e.ID_Empresas) + '">Verificar</button>') +
      '<button class="btn btn-secondary btn-small" data-e-edit="' + esc(e.ID_Empresas) + '">Editar</button>' +
      menuMais(e.NomeFantasia || e.RazaoSocial, botaoStatus('data-e-status', e.ID_Empresas, Boolean(e.Ativo))) +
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
    $('#denunciasAdmin').innerHTML = data.length ? data.map(d =>
      '<tr><td><strong>' + esc(d.Motivo) + '</strong><small class="cell-wrap">' + esc(d.Descricao || 'Sem descrição') + '</small></td>' +
      '<td>' + (d.VagaTitulo ? '<span class="mini-tipo">Vaga</span>' + esc(d.VagaTitulo) : '<span class="mini-tipo">Pessoa</span>' + esc(d.AlvoNome || '—') + (d.AlvoEmail ? '<small>' + esc(d.AlvoEmail) + '</small>' : '')) + '</td>' +
      '<td>' + esc(d.DenuncianteNome) + '<small>' + esc(d.DenuncianteEmail) + '</small></td>' +
      '<td class="nowrap">' + esc(TalentixFormato.data(d.CriadaEm)) + '</td>' +
      '<td><span class="badge ' + ([3,4].includes(d.ID_Status_Denuncia) ? 'badge-muted' : 'badge-warning') + '">' + esc(d.StatusDescricao) + '</span></td><td>' +
      ([1,2].includes(d.ID_Status_Denuncia) ? '<div class="table-actions"><button class="btn btn-primary btn-small" data-denuncia="' + esc(d.ID_Denuncias) + '" data-status="3">Resolver</button><button class="btn btn-secondary btn-small" data-denuncia="' + esc(d.ID_Denuncias) + '" data-status="4">Rejeitar</button></div>' : '<small>' + esc(d.AdministradorNome ? 'Decidida por ' + d.AdministradorNome : 'Concluída') + '</small>') +
      '</td></tr>'
    ).join('') : vazio(6, grupoDenuncia === 'abertas' ? 'Nenhuma denúncia aberta.' : 'Nenhuma denúncia nesta situação.');
  }

  async function contatos() {
    const data = await api('/contato');
    $('#contatosAdmin').innerHTML = data.length ? data.map(c =>
      '<tr><td><strong>' + esc(c.Nome) + '</strong><small>' + esc(c.Email) + '</small></td><td>' + esc(c.Assunto) + '</td><td class="cell-wrap">' + esc(c.Mensagem) + '</td><td>' + esc(dataBR(c.CriadoEm)) + '</td><td>' +
      (c.Lido ? '<span class="badge">Lido</span>' : '<span class="badge badge-warning">Novo</span>') + '</td><td>' +
      (c.Lido ? '—' : '<button class="btn btn-secondary btn-small" data-contato="' + esc(c.ID_Contatos) + '">Marcar como lido</button>') + '</td></tr>'
    ).join('') : vazio(6,'Nenhuma mensagem de contato.');
  }

  async function notificacoes() {
    const data = await api('/admin/notificacoes?limite=500');
    $('#notificacoesAdmin').innerHTML = data.length ? data.map(n =>
      '<tr><td><strong>' + esc(n.UsuarioNome) + '</strong><small>' + esc(n.UsuarioEmail) + '</small></td><td>' + esc(n.Titulo) + '</td><td class="cell-wrap">' + esc(n.Mensagem) + '</td><td>' + esc(n.Tipo || '—') + '</td><td>' +
      (n.Lida ? '<span class="badge">Lida</span>' : '<span class="badge badge-warning">Pendente</span>') + '</td><td>' + esc(dataBR(n.CriadaEm)) + '</td></tr>'
    ).join('') : vazio(6,'Nenhuma notificação registrada.');
  }

  async function mensagens() {
    const data = await api('/admin/mensagens?limite=500');
    $('#mensagensAdmin').innerHTML = data.length ? data.map(m =>
      '<tr><td><strong>' + esc(m.RemetenteNome) + '</strong><small>' + esc(m.RemetenteEmail) + '</small></td><td><strong>' + esc(m.DestinatarioNome) + '</strong><small>' + esc(m.DestinatarioEmail) + '</small></td><td class="cell-wrap">' + esc(m.Conteudo) + '</td><td>' + esc(m.ID_Candidaturas || 'Mensagem direta') + '</td><td>' +
      (m.Lida ? '<span class="badge">Lida</span>' : '<span class="badge badge-warning">Não lida</span>') + '</td><td>' + esc(dataBR(m.EnviadaEm)) + '</td></tr>'
    ).join('') : vazio(6,'Nenhuma mensagem registrada.');
  }

  async function catalogo() {
    const [data,idiomas] = await Promise.all([api('/cursos'),api('/idiomas')]); cursos=data;
    $('#cursosAdmin').innerHTML = data.length ? data.map(c => '<article class="list-item"><div><h2 class="list-item__heading">' + esc(c.Titulo) + '</h2><p>' + esc(c.Plataforma) + ' · ' + esc(c.Categoria) + '</p>' + (c.Url ? '<a href="' + esc(safeUrl(c.Url)) + '" target="_blank" rel="noopener">Abrir curso</a>' : '') + '</div><div class="inline-actions"><button class="btn btn-secondary" data-editar-curso="' + esc(c.ID_Cursos) + '">Editar</button><button class="btn-danger-ghost" data-excluir-curso="' + esc(c.ID_Cursos) + '">Desativar</button></div></article>').join('') : '<p class="empty-state">Nenhum curso cadastrado.</p>';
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

  $('#limparCurso').addEventListener('click',()=>{$('#formCursoAdmin').reset();$('#cursoId').value='';});
  $('#formCursoAdmin').addEventListener('submit',run(async e=>{e.preventDefault();const d={titulo:$('#cursoTitulo').value.trim(),descricao:$('#cursoDescricao').value||null,plataforma:$('#cursoPlataforma').value||null,categoria:$('#cursoCategoria').value||null,url:$('#cursoUrl').value||null},id=$('#cursoId').value;await api(id?'/cursos/'+id:'/cursos',{method:id?'PUT':'POST',body:JSON.stringify(d)});$('#formCursoAdmin').reset();$('#cursoId').value='';await catalogo();toast('Curso salvo.');}));
  $('#cursosAdmin').addEventListener('click',run(async e=>{if(e.target.dataset.editarCurso){const c=cursos.find(x=>x.ID_Cursos===e.target.dataset.editarCurso);if(!c)return;$('#cursoId').value=c.ID_Cursos;[['cursoTitulo','Titulo'],['cursoDescricao','Descricao'],['cursoPlataforma','Plataforma'],['cursoCategoria','Categoria'],['cursoUrl','Url']].forEach(([i,k])=>$('#'+i).value=c[k]||'');$('#cursoTitulo').focus();}if(e.target.dataset.excluirCurso){await api('/cursos/'+e.target.dataset.excluirCurso,{method:'DELETE'});await catalogo();}}));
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
