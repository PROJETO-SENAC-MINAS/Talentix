/* Utilitários compartilhados dos painéis; todas as operações usam a sessão da API. */
window.Talentix = (() => {
  const $ = (selector) => document.querySelector(selector);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeUrl = (value) => {
    try { const url = new URL(value, API_BASE_URL); return ['http:', 'https:'].includes(url.protocol) ? url.href : '#'; }
    catch { return '#'; }
  };
  async function api(path, options = {}) {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        credentials: 'include', ...options,
        headers: options.body instanceof FormData ? options.headers : {'Content-Type':'application/json', ...options.headers},
      });
    } catch {
      throw new Error(`Não foi possível conectar à API em ${API_BASE_URL}. Verifique se o FastAPI está em execução e recarregue a página.`);
    }
    const body = await response.json().catch(() => null);
    if (response.status === 401) { window.location.assign('login.html'); throw new Error('Sessão encerrada.'); }
    if (!response.ok) throw new Error(Array.isArray(body?.detail) ? body.detail.map(d => d.msg).join(' ') : body?.detail || 'Não foi possível concluir a operação.');
    return body;
  }
  function toast(message, error = false) {
    const target = $('#toast');
    if (!target) return;
    target.textContent = message; target.classList.toggle('error', error); target.classList.add('show');
    clearTimeout(target._timer); target._timer = setTimeout(() => target.classList.remove('show'), 5000);
  }
  function bindTabs(onChange = () => {}) {
    document.querySelectorAll('.nav-item[data-tab]').forEach(button => button.addEventListener('click', () => {
      document.querySelectorAll('.nav-item, .tab-panel').forEach(el => el.classList.remove('active'));
      button.classList.add('active'); $(`#tab-${button.dataset.tab}`)?.classList.add('active');
      document.querySelectorAll('.segmentos [data-ir-aba]').forEach(s => s.toggleAttribute('aria-current', s.dataset.irAba === button.dataset.tab));
      document.querySelectorAll('.segmentos [data-ir-aba][aria-current]').forEach(s => s.setAttribute('aria-current', 'page'));
      mostrarItemAtivo();
      Promise.resolve(onChange(button.dataset.tab)).catch(error => toast(error.message, true));
    }));
  }
  // Abre a aba pedida no endereço (?aba=equipe), se ela existir e estiver visível; usa o parâmetro uma vez só.
  function abrirAbaDaUrl() {
    const url = new URL(location.href), aba = url.searchParams.get('aba');
    if (!aba) return false;
    url.searchParams.delete('aba'); history.replaceState(null, '', url);
    const botao = [...document.querySelectorAll('.nav-item[data-tab]')].find(b => b.dataset.tab === aba && !b.hidden);
    if (botao) botao.click();
    return !!botao;
  }
  // Menu "⋯" das linhas (details.row-menu): fecha ao clicar fora dele ou apertar Esc.
  document.addEventListener('click', e => document.querySelectorAll('details.row-menu[open]').forEach(m => { if (!m.contains(e.target)) m.open = false; }));
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; document.querySelectorAll('details.row-menu[open]').forEach(m => { m.open = false; m.querySelector('summary')?.focus(); }); });
  // Abas em forma de segmentos (ex.: Candidatos e processos): trocam a aba do menu.
  document.addEventListener('click', event => {
    const seg = event.target.closest('.segmentos button[data-ir-aba]');
    if (seg) document.querySelector(`.nav-item[data-tab="${seg.dataset.irAba}"]`)?.click();
  });
  function bindLogout() { $('#btnLogout')?.addEventListener('click', async () => { try { await api('/auth/logout', {method:'POST'}); localStorage.removeItem('talentix_organizacao'); window.location.assign('login.html'); } catch(error) { toast(error.message, true); } }); }
  async function notifications() {
    const target = $('#listaNotificacoes'); if (!target) return;
    const records = await api('/notificacoes');
    target.innerHTML = records.length ? records.map(n => `<article class="list-item"><div class="list-item__main"><h2 class="list-item__heading">${esc(n.Titulo)}</h2><p>${esc(n.Mensagem)}</p></div>${n.Lida ? '<span class="badge">Lida</span>' : `<button class="btn btn-secondary" data-notificacao="${esc(n.ID_Notificacoes)}">Marcar como lida</button>`}</article>`).join('') : '<p class="empty-state">Nenhuma notificação.</p>';
  }
  // Mensagens no visual do protótipo (2026): conversas à esquerda e a conversa aberta à direita
  // a partir de 768 px (#chatConversa); no celular a conversa abre por cima (#modalMensagem).
  // Uma conversa por pessoa, com a última mensagem recebida, a vaga e quantas faltam ler.
  const CAIXA_LADO_A_LADO = window.matchMedia('(min-width: 768px)');
  let conversasEmCache = [];
  let filtroConversas = 'todas';
  let conversaAberta = null; // {usuario, contexto}
  let euMesmo = null;
  async function quemSouEu() {
    if (!euMesmo) euMesmo = await api('/auth/me').then(eu => eu.ID_Usuarios).catch(() => '');
    return euMesmo;
  }
  const FUSO = 'America/Sao_Paulo';
  const diaDe = (data) => data.toLocaleDateString('pt-BR', {timeZone: FUSO});
  function horaCurta(data) { return data.toLocaleTimeString('pt-BR', {timeZone: FUSO, hour: '2-digit', minute: '2-digit'}).replace(':', 'h'); }
  // "16h23" hoje, "Ontem", ou "02 dez".
  function quandoCurto(valor) {
    const data = TalentixFormato.paraData(valor);
    if (!data) return '';
    const ontem = new Date(Date.now() - 86400000);
    if (diaDe(data) === diaDe(new Date())) return horaCurta(data);
    if (diaDe(data) === diaDe(ontem)) return 'Ontem';
    return TalentixFormato.diaMesCurto(data);
  }
  function rotuloDoDia(data) {
    if (diaDe(data) === diaDe(new Date())) return 'Hoje';
    if (diaDe(data) === diaDe(new Date(Date.now() - 86400000))) return 'Ontem';
    return data.toLocaleDateString('pt-BR', {timeZone: FUSO, day: 'numeric', month: 'long'});
  }
  const avatar = (nome) => UI ? UI.av(nome) : '';

  async function messages() {
    const target = $('#listaMensagens'); if (!target) return;
    const records = await api('/mensagens');
    const grupos = new Map();
    records.forEach(m => {
      const chave = m.ID_Remetente;
      if (!grupos.has(chave)) grupos.set(chave, {ultima: m, naoLidas: []});
      if (!m.Lida) grupos.get(chave).naoLidas.push(m.ID_Mensagens);
    });
    conversasEmCache = [...grupos.values()];
    contador('mensagens', conversasEmCache.filter(g => g.naoLidas.length).length, 'conversas com mensagens novas');
    renderizarConversas();
    if (!$('#chatConversa')) return;
    if (conversaAberta && CAIXA_LADO_A_LADO.matches) await abrirConversaNaCaixa(conversaAberta.usuario, conversaAberta.contexto, false);
    else conversaVazia();
  }

  function renderizarConversas() {
    const target = $('#listaMensagens'); if (!target) return;
    const termo = ($('#buscaConversas')?.value || '').trim().toLocaleLowerCase('pt-BR');
    const lista = conversasEmCache.filter(({ultima: m, naoLidas}) => (filtroConversas !== 'naolidas' || naoLidas.length)
      && (!termo || `${m.NomeRemetente || ''} ${m.TituloVaga || ''}`.toLocaleLowerCase('pt-BR').includes(termo)));
    if (!conversasEmCache.length) {
      target.innerHTML = `<div class="empty empty--c">${UI ? UI.ic('chat') : ''}<p>Nenhuma mensagem recebida ainda. As conversas sobre candidaturas aparecem aqui.</p></div>`;
      return;
    }
    target.innerHTML = lista.length ? lista.map(({ultima: m, naoLidas}) => {
      const nome = m.NomeRemetente || 'Mensagem recebida';
      const aberta = CAIXA_LADO_A_LADO.matches && conversaAberta?.usuario === m.ID_Remetente;
      return `<button type="button" class="conv${naoLidas.length ? ' unread' : ''}" data-responder="${esc(m.ID_Remetente)}" data-contexto="${esc(m.ID_Candidaturas || '')}" data-msg="${esc(m.ID_Mensagens)}" data-msgs="${esc(naoLidas.join(','))}"${aberta ? ' aria-current="true"' : ''}>${avatar(nome)}<span class="conv__m"><span class="conv__top"><b>${esc(nome)}</b><time>${esc(quandoCurto(m.EnviadaEm))}</time></span>${m.TituloVaga ? `<span class="conv__ctx">${esc(m.TituloVaga)}</span>` : ''}<span class="conv__p">${esc(m.Conteudo)}</span></span>${naoLidas.length ? `<span class="unr">${naoLidas.length}<span class="sr"> não ${naoLidas.length === 1 ? 'lida' : 'lidas'}</span></span>` : ''}</button>`;
    }).join('') : `<p class="meta convs__vazio">${termo ? 'Nenhuma conversa encontrada.' : 'Nenhuma conversa não lida.'}</p>`;
  }

  function conversaVazia() {
    const alvo = $('#chatConversa'); if (!alvo) return;
    alvo.setAttribute('aria-label', 'Conversa');
    alvo.innerHTML = `<div class="empty empty--c chat__vazio">${UI ? UI.ic('chat') : ''}<p>${conversasEmCache.length ? 'Escolha uma conversa para ler as mensagens.' : 'Nada por aqui ainda.'}</p></div>`;
  }

  // Bolhas da conversa com o dia entre elas (como no protótipo).
  function bolhasHtml(records, eu, nomeOutro) {
    let diaAnterior = '';
    return records.map(m => {
      const data = TalentixFormato.paraData(m.EnviadaEm);
      const minha = m.ID_Remetente === eu;
      const quem = minha ? 'Você' : (m.NomeRemetente || nomeOutro || 'Usuário');
      let separador = '';
      if (data && diaDe(data) !== diaAnterior) { diaAnterior = diaDe(data); separador = `<p class="day">${esc(rotuloDoDia(data))}</p>`; }
      return `${separador}<div class="bub${minha ? ' eu' : ''}"><span class="sr">${esc(quem)}: </span><span class="bub__t">${esc(m.Conteudo)}</span><time>${data ? esc(horaCurta(data)) : ''}${minha ? ' · enviada' : ''}</time></div>`;
    }).join('') || '<p class="meta chat__inicio">Inicie a conversa.</p>';
  }

  async function abrirConversaNaCaixa(usuario, contexto, focar = true) {
    const alvo = $('#chatConversa'); if (!alvo) return;
    const [records, eu] = await Promise.all([api(`/mensagens/conversas/${encodeURIComponent(usuario)}`), quemSouEu()]);
    conversaAberta = {usuario, contexto: contexto || ''};
    const grupo = conversasEmCache.find(g => g.ultima.ID_Remetente === usuario);
    const nome = grupo?.ultima.NomeRemetente || records.find(m => m.ID_Remetente === usuario)?.NomeRemetente || 'Conversa';
    const vaga = grupo?.ultima.TituloVaga || '';
    alvo.setAttribute('aria-label', `Conversa com ${nome}`);
    alvo.innerHTML = `<div class="chat__h">${avatar(nome)}<div class="m"><b>${esc(nome)}</b>${vaga ? `<div class="chat__ctx">${esc(vaga)}</div>` : ''}</div></div>
      <div class="msgs" id="msgsConversa" tabindex="0" aria-label="Mensagens da conversa">${bolhasHtml(records, eu, nome)}</div>
      <form class="compose" id="formChat"><label class="sr" for="chatTexto">Escreva uma mensagem</label><textarea id="chatTexto" rows="1" maxlength="10000" required placeholder="Escreva uma mensagem"></textarea><button type="submit" class="btn btn-p" aria-label="Enviar mensagem">${UI ? UI.ic('send') : 'Enviar'}</button></form>`;
    document.querySelectorAll('#listaMensagens .conv').forEach(b => b.toggleAttribute('aria-current', b.dataset.responder === usuario));
    document.querySelectorAll('#listaMensagens .conv[aria-current]').forEach(b => b.setAttribute('aria-current', 'true'));
    const msgs = $('#msgsConversa'); msgs.scrollTop = msgs.scrollHeight;
    if (focar) $('#chatTexto').focus();
  }

  // Conversa por cima da página (celular e "Mensagem à empresa"/"Conversar" de outras telas).
  async function conversation(user, context) {
    $('#msgDestinatario').value = user; $('#msgContexto').value = context || '';
    const [records, eu] = await Promise.all([api(`/mensagens/conversas/${encodeURIComponent(user)}`), quemSouEu()]);
    const outro = records.find(m => m.ID_Remetente === user)?.NomeRemetente;
    if ($('#modalMensagemTitulo')) $('#modalMensagemTitulo').textContent = outro ? `Conversa com ${outro}` : 'Conversa';
    $('#conversa').innerHTML = records.map(m => { const minha = m.ID_Remetente === eu; return `<div class="bolha${minha ? ' bolha--minha' : ''}"><p class="bolha__quem">${esc(minha ? 'Você' : (m.NomeRemetente || 'Usuário'))} · ${esc(TalentixFormato.dataHora(m.EnviadaEm))}</p><p class="bolha__texto">${esc(m.Conteudo)}</p></div>`; }).join('') || '<p class="empty-state">Inicie a conversa.</p>';
    $('#conversa').scrollTop = $('#conversa').scrollHeight;
    $('#modalMensagem').showModal(); $('#msgConteudo').focus();
  }
  function bindCommunication() {
    $('#listaNotificacoes')?.addEventListener('click', async event => {
      const id = event.target.dataset.notificacao; if (!id) return;
      try { await api(`/notificacoes/${id}/marcar-lida`, {method:'PATCH'}); await notifications(); } catch(error) { toast(error.message, true); }
    });
    $('#listaMensagens')?.addEventListener('click', async event => {
      const button = event.target.closest('[data-responder]'); if (!button) return;
      try {
        const ids = (button.dataset.msgs || '').split(',').filter(Boolean);
        await Promise.all(ids.map(id => api(`/mensagens/${id}/marcar-lida`, {method:'PATCH'})));
        if (ids.length) {
          const grupo = conversasEmCache.find(g => g.ultima.ID_Remetente === button.dataset.responder);
          if (grupo) grupo.naoLidas = [];
          contador('mensagens', conversasEmCache.filter(g => g.naoLidas.length).length, 'conversas com mensagens novas');
          button.classList.remove('unread'); button.querySelector('.unr')?.remove(); button.dataset.msgs = '';
        }
        if ($('#chatConversa') && CAIXA_LADO_A_LADO.matches) await abrirConversaNaCaixa(button.dataset.responder, button.dataset.contexto);
        else await conversation(button.dataset.responder, button.dataset.contexto);
      } catch(error) { toast(error.message, true); }
    });
    $('#buscaConversas')?.addEventListener('input', renderizarConversas);
    document.querySelectorAll('[data-filtro-conversas]').forEach(botao => botao.addEventListener('click', () => {
      filtroConversas = botao.dataset.filtroConversas;
      document.querySelectorAll('[data-filtro-conversas]').forEach(b => b.setAttribute('aria-pressed', String(b === botao)));
      renderizarConversas();
    }));
    $('#chatConversa')?.addEventListener('submit', async event => {
      if (event.target.id !== 'formChat' || !conversaAberta) return;
      event.preventDefault();
      const texto = $('#chatTexto'), button = event.submitter || event.target.querySelector('button[type="submit"]');
      if (!texto.value.trim()) return;
      button.disabled = true;
      try {
        await api('/mensagens', {method:'POST', body:JSON.stringify({id_destinatario:conversaAberta.usuario, id_candidatura:conversaAberta.contexto || null, conteudo:texto.value.trim()})});
        await abrirConversaNaCaixa(conversaAberta.usuario, conversaAberta.contexto);
        toast('Mensagem enviada.');
      } catch(error) { toast(error.message, true); button.disabled = false; }
    });
    // Enter envia; Shift+Enter quebra a linha.
    $('#chatConversa')?.addEventListener('keydown', event => {
      if (event.target.id === 'chatTexto' && event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); $('#formChat').requestSubmit(); }
    });
    CAIXA_LADO_A_LADO.addEventListener('change', () => { if ($('#chatConversa') && conversasEmCache.length) { renderizarConversas(); if (CAIXA_LADO_A_LADO.matches && conversaAberta) abrirConversaNaCaixa(conversaAberta.usuario, conversaAberta.contexto, false).catch(() => {}); } });
    $('#fecharMensagem')?.addEventListener('click', () => $('#modalMensagem').close());
    $('#formMensagem')?.addEventListener('submit', async event => {
      event.preventDefault(); const button = event.submitter; button.disabled = true;
      try {
        await api('/mensagens', {method:'POST', body:JSON.stringify({id_destinatario:$('#msgDestinatario').value, id_candidatura:$('#msgContexto').value || null, conteudo:$('#msgConteudo').value.trim()})});
        $('#msgConteudo').value = ''; await conversation($('#msgDestinatario').value, $('#msgContexto').value); toast('Mensagem enviada.');
      } catch(error) { toast(error.message, true); } finally { button.disabled = false; }
    });
  }
  // Ícones do menu lateral: os mesmos do protótipo (js/componentes.js, TalentixUI.ic).
  const UI = window.TalentixUI;
  const icone = (nome, classe = '') => UI ? UI.ic(nome, classe) : '';
  const ICONE_DO_ITEM = {
    inicio:'home', perfil:'user', 'empresa:perfil':'building', 'recrutador:perfil':'building', conta:'user',
    vagas:'briefcase', candidaturas:'lista', 'empresa:candidaturas':'columns', 'recrutador:candidaturas':'columns', processos:'lista', pipeline:'columns', notificacoes:'bell',
    mensagens:'chat', comunicacao:'chat', recomendacoes:'compass', inteligencia:'compass',
    recrutadores:'team', equipe:'team', usuarios:'team', metricas:'home', analytics:'chart',
    empresas:'building', denuncias:'flag', catalogo:'book', contatos:'mail', scorecards:'star',
    talentos:'bookmark', agenda:'calendar', automacoes:'bolt', publicacao:'globe', privacidade:'shield',
    auditoria:'search', seguranca:'shield', 'central.html':'calendar', 'administrador:central.html':'grid', 'ats.html':'columns',
  };
  function decorateNav() {
    const painel = document.body.dataset.painel || '';
    document.querySelectorAll('.sidebar .nav-item').forEach(item => {
      if (item.querySelector('.nav-icon')) return;
      const destino = (item.getAttribute('href') || '').split('/').pop().split('?')[0];
      const chave = ICONE_DO_ITEM[`${painel}:${item.dataset.tab || destino}`] || ICONE_DO_ITEM[item.dataset.tab || destino] || 'back';
      if (!chave) return;
      item.insertAdjacentHTML('afterbegin', icone(chave, 'nav-icon'));
    });
  }
  // Contador no item do menu (protótipo): conversas com mensagem nova, denúncias abertas.
  function contador(aba, quantidade, rotulo) {
    const item = document.querySelector(`.sidebar .nav-item[data-tab="${aba}"]`);
    if (!item) return;
    let marca = item.querySelector('.cnt');
    if (!quantidade) { marca?.remove(); return; }
    if (!marca) { marca = document.createElement('span'); marca.className = 'cnt'; item.append(marca); }
    marca.innerHTML = `${quantidade > 99 ? '99+' : quantidade}<span class="visually-hidden"> ${esc(rotulo)}</span>`;
  }
  // Conversas com mensagens não lidas (quem tem a aba Mensagens; no admin a aba é só leitura).
  async function contarConversasNovas() {
    if (!document.querySelector('.nav-item[data-tab="mensagens"]') || document.body.dataset.painel === 'administrador') return;
    try {
      const novas = await api('/mensagens?apenas_nao_lidas=true');
      contador('mensagens', new Set(novas.map(m => m.ID_Remetente)).size, 'conversas com mensagens novas');
    } catch { /* sem sessão ou sem rede: fica sem número */ }
  }
  // No celular o menu rola na horizontal: mantém o item atual visível.
  function mostrarItemAtivo() {
    const nav = document.querySelector('.sidebar__nav');
    const ativo = nav?.querySelector('.nav-item.active');
    if (nav && ativo && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, ativo.offsetLeft - nav.offsetLeft - 16);
  }
  // Celular (até 767 px): o menu vira uma barra embaixo com as 4 primeiras abas e "Mais".
  // Os botões das abas são os mesmos do menu lateral (só muda o CSS); "Mais" mostra o resto.
  const CELULAR = window.matchMedia('(max-width: 767px)');
  function montarMenuCelular() {
    const sidebar = document.querySelector('.app > .sidebar');
    const nav = sidebar?.querySelector('.sidebar__nav');
    if (!nav || sidebar.querySelector('.sidebar__menu')) return;
    const menu = document.createElement('div');
    menu.className = 'sidebar__menu';
    nav.before(menu);
    menu.append(nav);
    const links = [...sidebar.querySelectorAll(':scope > a.nav-item')];
    if (links.length) {
      const grupo = document.createElement('div');
      grupo.className = 'sidebar__links';
      grupo.append(...links);
      menu.append(grupo);
    }
    const mais = document.createElement('button');
    mais.type = 'button';
    mais.className = 'nav-mais';
    mais.setAttribute('aria-expanded', 'false');
    mais.innerHTML = `${icone('grid', 'nav-icon')}<span>Mais</span>`;
    menu.append(mais);
    const fundo = document.createElement('div');
    fundo.className = 'nav-fundo';
    fundo.hidden = true;
    menu.before(fundo);

    // As 4 primeiras abas visíveis ficam na barra; as outras vão para "Mais".
    const organizar = () => {
      marcarSecundarias();
      const abas = [...nav.querySelectorAll('.nav-item')];
      const visiveis = abas.filter(item => !item.hidden);
      abas.forEach(item => item.classList.toggle('nav-item--extra', visiveis.indexOf(item) >= 4));
      // No celular "Mais" guarda o que passa de 4 abas; no computador, as abas secundárias.
      const temSecundaria = visiveis.some(item => item.classList.contains('nav-item--secundario'));
      mais.hidden = CELULAR.matches ? !links.length && visiveis.length <= 4 : !temSecundaria;
      mais.classList.toggle('nav-mais--ativo', !!nav.querySelector(CELULAR.matches ? '.nav-item--extra.active' : '.nav-item--secundario.active'));
    };
    const abrir = aberto => {
      menu.classList.toggle('aberto', aberto);
      fundo.hidden = !aberto;
      mais.setAttribute('aria-expanded', String(aberto));
      mais.querySelector('span').textContent = aberto ? (CELULAR.matches ? 'Fechar' : 'Menos') : 'Mais';
    };
    mais.addEventListener('click', () => {
      const aberto = !menu.classList.contains('aberto');
      abrir(aberto);
      if (aberto && CELULAR.matches) (nav.querySelector('.nav-item--extra:not([hidden])') || menu.querySelector('.sidebar__links a'))?.focus();
      else if (aberto) nav.querySelector('.nav-item--secundario:not([hidden])')?.focus();
    });
    fundo.addEventListener('click', () => abrir(false));
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.classList.contains('aberto')) { abrir(false); mais.focus(); }
    });
    // Escolher uma aba fecha o "Mais" (o clique do próprio painel troca a aba).
    nav.addEventListener('click', event => {
      if (!event.target.closest('.nav-item')) return;
      abrir(false);
      setTimeout(organizar, 0);
    });
    CELULAR.addEventListener('change', () => { abrir(false); organizar(); });
    new MutationObserver(organizar).observe(nav, {childList:true, subtree:true, attributes:true, attributeFilter:['hidden', 'class']});
    organizar();
  }
  // Computador (768 px ou mais): abas de uso menos frequente ficam em "Mais", no fim do menu.
  // Notificações também abrem pelo sino e Segurança pelo menu da pessoa, na barra de cima.
  const ABAS_SECUNDARIAS = ['notificacoes', 'recomendacoes', 'seguranca'];
  function marcarSecundarias() {
    document.querySelectorAll('.sidebar__nav .nav-item[data-tab]').forEach(item =>
      item.classList.toggle('nav-item--secundario', ABAS_SECUNDARIAS.includes(item.dataset.tab)));
  }

  // Barra de cima dos painéis (a partir de 768 px): busca (quando o painel tem uma busca de verdade),
  // sino com as notificações não lidas e o menu da pessoa (Segurança, Acessibilidade, Sair).
  // Os botões só acionam o que já existe na página: abas, #btnLogout e o botão de acessibilidade.
  const BUSCAS = {
    candidato: {aba: 'vagas', campo: '#fvTitulo', form: '#formFiltroVagas', rotulo: 'Buscar vagas', dica: 'Buscar vagas, empresas ou palavras-chave'},
    administrador: {aba: 'usuarios', campo: '#buscaUsuarios', rotulo: 'Buscar usuários', dica: 'Buscar usuários'},
  };
  function abrirAbaPorNome(aba) { document.querySelector(`.nav-item[data-tab="${aba}"]`)?.click(); }
  function montarTopo() {
    const main = document.querySelector('.app > main.content');
    const painel = document.body.dataset.painel || (document.body.classList.contains('candidate-dashboard') ? 'candidato' : '');
    if (!main || main.querySelector('.topo-painel') || !document.querySelector('.sidebar__nav')) return;
    const busca = BUSCAS[painel] && document.querySelector(BUSCAS[painel].campo) ? BUSCAS[painel] : null;
    const topo = document.createElement('div');
    topo.className = 'topo-painel';
    topo.innerHTML = `${busca ? `<form class="topo-busca" role="search" aria-label="Busca rápida">${icone('search')}<label class="visually-hidden" for="topoBusca">${esc(busca.rotulo)}</label><input id="topoBusca" type="search" maxlength="200" placeholder="${esc(busca.dica)}" autocomplete="off"></form>` : '<span class="topo-painel__espaco"></span>'}
      <div class="topo-painel__fim">
        <button type="button" class="topo-sino" hidden aria-label="Notificações">${icone('bell')}<span class="topo-sino__conta" hidden></span></button>
        <div class="topo-pessoa">
          <button type="button" class="topo-pessoa__botao" aria-expanded="false" aria-controls="topoMenuPessoa"><span class="topo-pessoa__avatar" aria-hidden="true"></span><span class="topo-pessoa__nome"></span>${icone('chevd')}</button>
          <div class="topo-pessoa__menu" id="topoMenuPessoa" hidden></div>
        </div>
      </div>`;
    main.prepend(topo);

    if (busca) topo.querySelector('.topo-busca').addEventListener('submit', event => {
      event.preventDefault();
      const termo = topo.querySelector('#topoBusca').value.trim();
      abrirAbaPorNome(busca.aba);
      const campo = document.querySelector(busca.campo);
      campo.value = termo;
      if (busca.form) document.querySelector(busca.form)?.requestSubmit();
      else campo.dispatchEvent(new Event('input', {bubbles: true}));
      campo.focus();
    });

    // Sino: só aparece se o painel tem a aba de notificações.
    const sino = topo.querySelector('.topo-sino');
    const contarNotificacoes = async () => {
      if (!document.querySelector('.nav-item[data-tab="notificacoes"]')) return;
      sino.hidden = false;
      try {
        const naoLidas = (await api('/notificacoes')).filter(n => !n.Lida).length;
        const conta = sino.querySelector('.topo-sino__conta');
        conta.hidden = !naoLidas; conta.textContent = naoLidas > 99 ? '99+' : String(naoLidas);
        sino.setAttribute('aria-label', naoLidas ? `Notificações, ${naoLidas} não lidas` : 'Notificações');
      } catch { /* sem sessão ou sem rede: o sino fica sem número */ }
    };
    sino.addEventListener('click', () => abrirAbaPorNome('notificacoes'));
    contarNotificacoes();
    document.querySelector('#listaNotificacoes')?.addEventListener('click', () => setTimeout(contarNotificacoes, 800));

    // Nome e iniciais vêm do cartão da pessoa no menu lateral, que cada painel preenche ao carregar.
    const nome = document.querySelector('#userName');
    const mostrarPessoa = texto => {
      const completo = texto && !/carregando/i.test(texto) ? texto.trim() : '';
      topo.querySelector('.topo-pessoa__nome').textContent = completo.split(/\s+/)[0] || 'Minha conta';
      topo.querySelector('.topo-pessoa__avatar').textContent = completo && UI ? UI.iniciais(completo) : '·';
    };
    const copiarPessoa = () => mostrarPessoa(nome?.textContent || '');
    copiarPessoa();
    // Central e ATS não têm o cartão da pessoa: o nome vem da sessão.
    if (!nome) api('/auth/me').then(eu => mostrarPessoa(String(eu?.Nome || ''))).catch(() => {});
    if (nome) new MutationObserver(copiarPessoa).observe(nome, {childList: true, characterData: true, subtree: true});

    // Menu da pessoa: montado na hora de abrir, com o que existir na página.
    const botao = topo.querySelector('.topo-pessoa__botao'), menu = topo.querySelector('.topo-pessoa__menu');
    const fechar = (devolverFoco = false) => { menu.hidden = true; botao.setAttribute('aria-expanded', 'false'); if (devolverFoco) botao.focus(); };
    const opcoes = () => {
      const lista = [];
      const perfil = document.querySelector('.nav-item[data-tab="perfil"]');
      if (perfil) lista.push([perfil.textContent.trim() || 'Meu perfil', perfil.querySelector('.nav-icon') ? (ICONE_DO_ITEM[`${painel}:perfil`] || 'user') : 'user', () => perfil.click()]);
      if (document.querySelector('.nav-item[data-tab="seguranca"]')) lista.push(['Segurança da conta', 'lock', () => abrirAbaPorNome('seguranca')]);
      const a11y = document.querySelector('.a11y-toolbar__toggle');
      if (a11y && !a11y.closest('[hidden]')) lista.push(['Acessibilidade', 'access', () => { if (a11y.getAttribute('aria-expanded') !== 'true') a11y.click(); a11y.scrollIntoView({block: 'nearest'}); a11y.focus(); }]);
      // Trocar de perfil: "Acessar outro perfil" (admin) ou "Voltar à administração".
      ['#btnModoUsuario', '#btnModoAdmin'].map(s => document.querySelector(s)).filter(b => b && !b.hidden)
        .forEach(b => lista.push([b.textContent.trim(), 'refresh', () => b.click()]));
      const sair = document.querySelector('#btnLogout');
      if (sair) lista.push(['Sair', 'logout', () => sair.click(), true]);
      return lista;
    };
    botao.addEventListener('click', () => {
      if (!menu.hidden) { fechar(); return; }
      const lista = opcoes();
      menu.innerHTML = lista.map(([texto, nomeIcone, , separar], i) => `${separar ? '<hr>' : ''}<button type="button" data-opcao="${i}">${icone(nomeIcone)}<span>${esc(texto)}</span></button>`).join('');
      menu.onclick = event => { const b = event.target.closest('[data-opcao]'); if (!b) return; fechar(); lista[+b.dataset.opcao][2](); };
      menu.hidden = false; botao.setAttribute('aria-expanded', 'true');
      menu.querySelector('button')?.focus();
    });
    menu.addEventListener('keydown', event => {
      const itens = [...menu.querySelectorAll('button')], atual = itens.indexOf(document.activeElement);
      if (event.key === 'Escape') { event.preventDefault(); fechar(true); }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); itens[(atual + (event.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length]?.focus(); }
    });
    document.addEventListener('click', event => { if (!menu.hidden && !event.target.closest('.topo-pessoa')) fechar(); });
  }

  decorateNav();
  contarConversasNovas();
  marcarSecundarias();
  montarMenuCelular();
  montarTopo();
  mostrarItemAtivo();
  return {$, esc, safeUrl, api, toast, bindTabs, abrirAbaDaUrl, bindLogout, notifications, messages, conversation, bindCommunication, decorateNav, contador};
})();
