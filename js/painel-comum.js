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
      mostrarItemAtivo();
      Promise.resolve(onChange(button.dataset.tab)).catch(error => toast(error.message, true));
    }));
  }
  function bindLogout() { $('#btnLogout')?.addEventListener('click', async () => { try { await api('/auth/logout', {method:'POST'}); localStorage.removeItem('talentix_organizacao'); window.location.assign('login.html'); } catch(error) { toast(error.message, true); } }); }
  async function notifications() {
    const target = $('#listaNotificacoes'); if (!target) return;
    const records = await api('/notificacoes');
    target.innerHTML = records.length ? records.map(n => `<article class="list-item"><div class="list-item__main"><h2 class="list-item__heading">${esc(n.Titulo)}</h2><p>${esc(n.Mensagem)}</p></div>${n.Lida ? '<span class="badge">Lida</span>' : `<button class="btn btn-secondary" data-notificacao="${esc(n.ID_Notificacoes)}">Marcar como lida</button>`}</article>`).join('') : '<p class="empty-state">Nenhuma notificação.</p>';
  }
  async function messages() {
    const target = $('#listaMensagens'); if (!target) return;
    const records = await api('/mensagens');
    target.innerHTML = records.length ? records.map(m => `<article class="list-item"><div class="list-item__main"><h2 class="list-item__heading">${esc(m.NomeRemetente || 'Mensagem recebida')}</h2><p>${esc(m.Conteudo)}</p><p>${esc(TalentixFormato.dataHora(m.EnviadaEm))}</p></div><button class="btn btn-secondary" data-responder="${esc(m.ID_Remetente)}" data-contexto="${esc(m.ID_Candidaturas || '')}" data-msg="${esc(m.ID_Mensagens)}">Responder</button></article>`).join('') : '<p class="empty-state">Nenhuma mensagem recebida.</p>';
  }
  async function conversation(user, context) {
    $('#msgDestinatario').value = user; $('#msgContexto').value = context || '';
    const records = await api(`/mensagens/conversas/${encodeURIComponent(user)}`);
    $('#conversa').innerHTML = records.map(m => `<p><strong>${esc(m.NomeRemetente || 'Usuário')}:</strong> ${esc(m.Conteudo)}</p>`).join('') || '<p>Inicie a conversa.</p>';
    $('#modalMensagem').showModal(); $('#msgConteudo').focus();
  }
  function bindCommunication() {
    $('#listaNotificacoes')?.addEventListener('click', async event => {
      const id = event.target.dataset.notificacao; if (!id) return;
      try { await api(`/notificacoes/${id}/marcar-lida`, {method:'PATCH'}); await notifications(); } catch(error) { toast(error.message, true); }
    });
    $('#listaMensagens')?.addEventListener('click', async event => {
      const button = event.target.closest('[data-responder]'); if (!button) return;
      try { await api(`/mensagens/${button.dataset.msg}/marcar-lida`, {method:'PATCH'}); await conversation(button.dataset.responder, button.dataset.contexto); } catch(error) { toast(error.message, true); }
    });
    $('#fecharMensagem')?.addEventListener('click', () => $('#modalMensagem').close());
    $('#formMensagem')?.addEventListener('submit', async event => {
      event.preventDefault(); const button = event.submitter; button.disabled = true;
      try {
        await api('/mensagens', {method:'POST', body:JSON.stringify({id_destinatario:$('#msgDestinatario').value, id_candidatura:$('#msgContexto').value || null, conteudo:$('#msgConteudo').value.trim()})});
        $('#msgConteudo').value = ''; await conversation($('#msgDestinatario').value, $('#msgContexto').value); toast('Mensagem enviada.');
      } catch(error) { toast(error.message, true); } finally { button.disabled = false; }
    });
  }
  // Ícones do menu lateral: um conjunto único (traço, 24×24) para todos os painéis.
  const ICONES = {
    usuario:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    maleta:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',
    lista:'<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
    sino:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21h4"/>',
    conversa:'<path d="M21 12a8 8 0 0 1-12 7l-6 2 2-5a8 8 0 1 1 16-4z"/>',
    ideia:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z"/>',
    predio:'<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M10 21v-4h4v4"/>',
    equipe:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2.5.5 4 2.5 4 5.5"/>',
    grafico:'<path d="M5 20V10M11 20V4M17 20v-7M2 20h20"/>',
    bandeira:'<path d="M5 21V4h11l-2 4 2 4H5"/>',
    livro:'<path d="M4 19a2 2 0 0 1 2-2h14V3H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 0 2 2h14v-4"/>',
    envelope:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    estrela:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    marcador:'<path d="M6 3h12v18l-6-4-6 4z"/>',
    calendario:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    raio:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    globo:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    escudo:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    lupa:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
    camadas:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    colunas:'<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>',
    voltar:'<path d="M15 18l-6-6 6-6"/>',
    inicio:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  };
  const ICONE_DO_ITEM = {
    inicio:'inicio', perfil:'usuario', 'empresa:perfil':'predio', 'recrutador:perfil':'predio', conta:'usuario',
    vagas:'maleta', candidaturas:'lista', processos:'lista', pipeline:'colunas', notificacoes:'sino',
    mensagens:'conversa', comunicacao:'conversa', recomendacoes:'ideia', inteligencia:'ideia',
    recrutadores:'equipe', equipe:'equipe', usuarios:'equipe', metricas:'grafico', analytics:'grafico',
    empresas:'predio', denuncias:'bandeira', catalogo:'livro', contatos:'envelope', scorecards:'estrela',
    talentos:'marcador', agenda:'calendario', automacoes:'raio', publicacao:'globo', privacidade:'escudo',
    auditoria:'lupa', seguranca:'escudo', 'central.html':'camadas', 'ats.html':'colunas',
  };
  function decorateNav() {
    const painel = document.body.dataset.painel || '';
    document.querySelectorAll('.sidebar .nav-item').forEach(item => {
      if (item.querySelector('.nav-icon')) return;
      const destino = (item.getAttribute('href') || '').split('/').pop();
      const chave = item.dataset.tab ? (ICONE_DO_ITEM[`${painel}:${item.dataset.tab}`] || ICONE_DO_ITEM[item.dataset.tab]) : (ICONE_DO_ITEM[destino] || 'voltar');
      if (!chave) return;
      item.insertAdjacentHTML('afterbegin', `<svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONES[chave]}</svg>`);
    });
  }
  // No celular o menu rola na horizontal: mantém o item atual visível.
  function mostrarItemAtivo() {
    const nav = document.querySelector('.sidebar__nav');
    const ativo = nav?.querySelector('.nav-item.active');
    if (nav && ativo && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, ativo.offsetLeft - nav.offsetLeft - 16);
  }
  decorateNav();
  mostrarItemAtivo();
  return {$, esc, safeUrl, api, toast, bindTabs, bindLogout, notifications, messages, conversation, bindCommunication, decorateNav};
})();
