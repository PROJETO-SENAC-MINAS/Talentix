/* ============================================================
   TALENTIX — dashboard.js (Candidato)
   Perfil, currículo, experiências, formações/certificados,
   busca de vagas e candidaturas — tudo via API real.
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  const $ = (s) => document.querySelector(s);
  const $all = (s) => document.querySelectorAll(s);
  const UI = window.TalentixUI; // ícones, selos e logos do protótipo (js/componentes.js)

  let sessao = null;      // { id_usuario, tipo_usuario }
  let idCandidato = null; // ID_Candidatos do usuário logado
  let statusCandidaturaMap = {}; // { ID_Status_Candidatura: Descricao }

  /* ============================================================
     Utilitários
     ============================================================ */

  function mostrarToast(mensagem, tipo = 'ok') {
    const toast = $('#toast');
    toast.textContent = mensagem;
    toast.classList.remove('error');
    if (tipo === 'error') toast.classList.add('error');
    toast.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  async function api(path, options = {}) {
    let resposta;
    try {
      resposta = await fetch(`${API_BASE_URL}${path}`, {
        credentials: 'include',
        headers: options.body instanceof FormData
          ? undefined
          : { 'Content-Type': 'application/json' },
        ...options,
      });
    } catch {
      throw new Error(`Não foi possível conectar à API em ${API_BASE_URL}. Verifique se o FastAPI está em execução e recarregue a página.`);
    }

    if (resposta.status === 401) {
      window.location.href = 'login.html';
      throw new Error('Não autenticado');
    }

    const corpo = await resposta.json().catch(() => null);

    if (!resposta.ok) {
      const msg = Array.isArray(corpo?.detail)
        ? corpo.detail.map((d) => d.msg).join(' ')
        : (corpo?.detail || 'Ocorreu um erro inesperado.');
      if (path.endsWith('/importacao/aplicar') && msg.includes('Seleção de dados inválida')) {
        throw new Error('A API recusou a seleção da revisão. Atualize o projeto, reinicie a API e reabra esta página com Ctrl+F5.');
      }
      throw new Error(msg);
    }

    if (options.method && /candidatos|experiencias|formacoes|curriculos|foto-perfil|itens-profissionais/.test(path)) document.dispatchEvent(new Event('perfil:alterado'));
    return corpo;
  }

  function formatarData(iso) {
    if (!iso) return '';
    const [ano, mes, dia] = String(iso).slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
  }

  const escapeHtml = Talentix.esc;
  Talentix.bindCommunication();

  /* ============================================================
     Navegação entre abas
     ============================================================ */

  $all('.nav-item[data-tab]').forEach((botao) => {
    botao.addEventListener('click', () => {
      $all('.nav-item[data-tab]').forEach((b) => b.classList.remove('active'));
      $all('.tab-panel').forEach((p) => p.classList.remove('active'));
      botao.classList.add('active');
      $(`#tab-${botao.dataset.tab}`).classList.add('active');

      if (botao.dataset.tab === 'inicio') carregarInicio().catch(e => mostrarToast(e.message, 'error'));
      if (botao.dataset.tab === 'vagas' && !listaVagasCarregada) carregarVagas(null, paginaBusca);
      if (botao.dataset.tab === 'candidaturas') carregarCandidaturas();
      if (botao.dataset.tab === 'notificacoes') Talentix.notifications().catch(e => mostrarToast(e.message, 'error'));
      if (botao.dataset.tab === 'mensagens') Talentix.messages().catch(e => mostrarToast(e.message, 'error'));
      if (botao.dataset.tab === 'recomendacoes') carregarDesenvolvimento().catch(e => mostrarToast(e.message, 'error'));
    });
  });

  /* ============================================================
     Logout
     ============================================================ */

  $('#btnLogout')?.addEventListener('click', async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch { /* ignora falha de rede no logout */ }
    window.location.href = 'login.html';
  });

  async function voltarAdministracao() {
    await api('/auth/alternar-modo', {
      method: 'POST',
      body: JSON.stringify({modo_usuario: false}),
    });
    window.location.href = 'dashboard-admin.html';
  }

  /* ============================================================
     Inicialização: sessão -> candidato -> dados do perfil
     ============================================================ */

  async function inicializar() {
    try {
      sessao = await api('/auth/me');
    } catch {
      window.location.href = 'login.html';
      return;
    }

    if (sessao.tipo_usuario !== 'candidato') {
      // Este dashboard é específico para candidatos.
      mostrarToast('Esta área é exclusiva para candidatos.', 'error');
      return;
    }

    $('#userName').textContent = sessao.Nome || 'Meu perfil';
    $('#userAvatar').textContent = (sessao.Nome || '?').trim().charAt(0).toUpperCase();

    const btnModoAdmin = $('#btnModoAdmin');
    const adminEmModoUsuario = sessao.tipo_principal === 'administrador' && sessao.modo_usuario;
    if (btnModoAdmin) {
      btnModoAdmin.hidden = !adminEmModoUsuario;
      btnModoAdmin.onclick = adminEmModoUsuario
        ? () => voltarAdministracao().catch((erro) => mostrarToast(erro.message, 'error'))
        : null;
    }

    await carregarStatusCandidatura();
    await carregarCandidato();
  }

    async function carregarCandidato() {
    try {
      const meu = await api('/candidatos/me');
      idCandidato = meu.ID_Candidatos;
      preencherFormPerfil(meu);
      document.dispatchEvent(new CustomEvent('perfil:pronto', {detail: meu.ID_Candidatos}));
    } catch (erro) {
      mostrarToast(erro.message, 'error');
      return;
    }

    carregarInicio().catch((erro) => mostrarToast(erro.message, 'error'));
    carregarHabilidades();
    carregarCurriculos();
    carregarExperiencias();
    carregarFormacoes();
    Talentix.abrirAbaDaUrl();
  }

  /* ============================================================
     INÍCIO: processos ativos, próxima entrevista, perfil e vagas sugeridas
     ============================================================ */

  async function carregarInicio() {
    if (!idCandidato) return;
    const [inicio, metricas, profissional, curriculos] = await Promise.all([
      api('/dashboard/inicio/candidato'),
      api('/dashboard/candidato'),
      api(`/candidatos/${idCandidato}/profissional`).catch(() => null),
      api(`/candidatos/${idCandidato}/curriculos`).catch(() => []),
    ]);
    // Layout do protótipo 2026: saudação, busca, coluna principal e coluna do perfil.
    const nomeCompleto = ($('#userName').textContent || '').trim();
    const nome = nomeCompleto.split(' ')[0];
    const hora = new Date().getHours();
    const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    $('#inicioSaudacao').textContent = nome ? `${saudacao}, ${nome}` : 'Início';
    const completude = profissional?.completude ?? 0;
    const ativas = inicio.candidaturas_ativas || [];
    const e = inicio.proxima_entrevista;
    $('#inicioResumo').textContent = (e ? `Próxima entrevista: ${TalentixFormato.dataHora(e.DataHora)}` : 'Nenhuma entrevista marcada')
      + ` · ${TalentixFormato.plural(ativas.length, 'candidatura em andamento', 'candidaturas em andamento')}.`;
    $('#inicioMetricas').innerHTML = '';

    const principal = [];
    if (e) {
      principal.push(`<section class="next" aria-labelledby="inicioProximoTitulo">${UI.ic('calendar')}<div><h2 id="inicioProximoTitulo">Próximo passo: entrevista com ${escapeHtml(e.NomeEmpresa)}</h2><p>${escapeHtml(TalentixFormato.dataHora(e.DataHora))} · ${escapeHtml(e.TituloVaga)}${e.LocalOuLink ? ' · ' + escapeHtml(e.LocalOuLink) : ''}</p><div class="btn-row"><button type="button" class="btn btn-p btn-sm" data-ir-aba="candidaturas">Ver detalhes</button>${typeof TalentixAgenda !== 'undefined' ? TalentixAgenda.botao(e) : ''}</div></div></section>`);
    }
    // Primeiros passos: some sozinho quando tudo estiver feito.
    const passos = [
      ['Complete seu perfil (pelo menos 80%)', 'Título, cidade e um resumo curto já ajudam as empresas a encontrar você.', completude >= 80, 'perfil', 'Ir para o perfil'],
      ['Envie seu currículo', 'Envie um arquivo ou importe os dados dele para o perfil.', (curriculos || []).length > 0, 'perfil', 'Enviar currículo'],
      ['Candidate-se à primeira vaga', 'Veja as vagas e salve as que interessarem.', (metricas.total_candidaturas ?? 0) > 0, 'vagas', 'Ver vagas'],
    ];
    const feitos = passos.filter(p => p[2]).length;
    if (feitos < passos.length) {
      principal.push(secaoInicio('Comece por aqui', `<ol class="road">${passos.map(([texto, ajuda, ok, aba, botao], i) => `<li class="${ok ? 'ok' : ''}"><span class="n" aria-hidden="true">${ok ? UI.ic('check') : i + 1}</span><div><b>${escapeHtml(texto)}${ok ? '<span class="visually-hidden"> (concluído)</span>' : ''}</b><span class="meta">${ok ? 'Feito.' : escapeHtml(ajuda)}</span>${ok ? '' : `<div class="road__acao"><button type="button" class="btn btn-t btn-sm" data-ir-aba="${aba}">${botao}</button></div>`}</div></li>`).join('')}</ol>`, `<span class="meta">${feitos} de ${passos.length}</span>`));
    }
    principal.push(secaoInicio('Suas candidaturas', ativas.length
      ? ativas.slice(0, 3).map(c => `<button type="button" class="lrow" data-ir-aba="candidaturas">${UI.logo(c.NomeEmpresa, c.LogoEmpresa, true)}<span class="lrow__m"><span class="lrow__t">${escapeHtml(c.TituloVaga)}</span><span class="lrow__s">${escapeHtml(c.NomeEmpresa)} · enviada em ${escapeHtml(TalentixFormato.data(c.CriadaEm))}</span></span>${UI.selo(c.ID_Status_Candidatura, c.StatusDescricao)}</button>`).join('')
      : vazioInicio('Nenhuma candidatura em andamento.', 'Quando você se candidatar, o andamento aparece aqui.'), '<button type="button" class="btn btn-t" data-ir-aba="candidaturas">Ver todas</button>'));
    const sugeridas = inicio.vagas_recomendadas || [];
    principal.push(secaoInicio('Vagas recomendadas', sugeridas.length
      ? sugeridas.map(v => `<button type="button" class="lrow" data-inicio-vaga="${escapeHtml(v.ID_Vagas)}">${UI.logo(v.NomeEmpresa, v.LogoEmpresa, true)}<span class="lrow__m"><span class="lrow__t">${escapeHtml(v.Titulo)}</span><span class="lrow__s">${escapeHtml([v.NomeEmpresa, v.Localizacao, v.Modalidade].filter(Boolean).join(' · '))}</span></span><span class="match">${UI.ic('target')}<b>${escapeHtml(v.Score)}%</b><span class="visually-hidden"> de compatibilidade estimada</span></span></button>`).join('') + '<p class="legal">A compatibilidade é uma estimativa a partir das competências do seu perfil. Ela orienta, mas não decide nada.</p>'
      : vazioInicio('As sugestões aparecem depois que seu perfil e suas habilidades são analisados.'), '<button type="button" class="btn btn-t" data-ir-aba="vagas">Ver mais vagas</button>'));

    const titulo = ($('#pTituloProfissional')?.value || '').trim();
    // O que falta no perfil: os dois itens de maior peso que a API aponta como vazios.
    const faltantes = [...(profissional?.faltantes || [])].sort((a, b) => b.peso - a.peso).slice(0, 2);
    const conversas = await api('/mensagens').catch(() => []);
    const porPessoa = new Map();
    conversas.forEach(m => { if (!porPessoa.has(m.ID_Remetente)) porPessoa.set(m.ID_Remetente, {ultima: m, novas: 0}); if (!m.Lida) porPessoa.get(m.ID_Remetente).novas++; });
    const recentes = [...porPessoa.values()].slice(0, 2);
    const lateral = [
      `<section class="card"><div class="row">${UI.av(nomeCompleto || nome, 'm')}<div><b>${escapeHtml(nomeCompleto || 'Seu perfil')}</b><div class="meta">${escapeHtml(titulo || 'Título profissional não informado')}</div></div></div><p class="comp__n">Seu perfil está <b>${escapeHtml(completude)}%</b> completo.</p><div class="meter" aria-hidden="true"><span style="width:${Math.min(100, Number(completude) || 0)}%"></span></div>${faltantes.length ? `<ul class="sug">${faltantes.map(f => `<li><span>Adicione: ${escapeHtml(f.campo.toLowerCase())}</span><button type="button" class="btn btn-t btn-sm" data-ir-aba="perfil">Adicionar</button></li>`).join('')}</ul>` : ''}<button type="button" class="btn btn-o home-perfil__botao" data-ir-aba="perfil">Ver meu perfil</button></section>`,
      secaoInicio('Mensagens recentes', recentes.length
        ? recentes.map(({ultima: m, novas}) => `<button type="button" class="lrow" data-ir-aba="mensagens">${UI.av(m.NomeRemetente || '?', 's')}<span class="lrow__m"><span class="lrow__t">${escapeHtml(m.NomeRemetente || 'Mensagem recebida')}${novas ? ` <span class="unr unr--linha">${novas}<span class="visually-hidden"> não ${novas === 1 ? 'lida' : 'lidas'}</span></span>` : ''}</span><span class="lrow__s lrow__s--corta">${escapeHtml(m.Conteudo)}</span></span></button>`).join('')
        : '<p class="meta">Nenhuma mensagem ainda. As conversas com as empresas aparecem aqui.</p>', '<button type="button" class="btn btn-t btn-sm" data-ir-aba="mensagens">Abrir</button>', true),
      `<section class="card"><h2 class="h3">Para se desenvolver</h2><p class="meta home-dev">Cursos e competências sugeridos a partir das vagas que combinam com você. ${escapeHtml(TalentixFormato.plural(metricas.vagas_favoritadas ?? 0, 'vaga salva', 'vagas salvas'))} para ver depois.</p><button type="button" class="btn btn-s btn-sm" data-ir-aba="recomendacoes">Ver cursos sugeridos</button></section>`,
    ];
    $('#inicioCandidato').innerHTML = `<div class="stack">${principal.join('')}</div><aside class="home__side" aria-label="Seu perfil e atalhos">${lateral.join('')}</aside>`;
  }
  function secaoInicio(titulo, corpo, acao = '', pequeno = false) {
    return `<section class="card"><div class="ch"><h2 class="${pequeno ? 'h3' : 'h2'}">${escapeHtml(titulo)}</h2>${acao}</div>${corpo}</section>`;
  }
  const vazioInicio = (titulo, texto = '') => `<div class="empty"><p><b>${escapeHtml(titulo)}</b>${texto ? ' ' + escapeHtml(texto) : ''}</p></div>`;
  $('#inicioBusca')?.addEventListener('submit', (event) => {
    event.preventDefault();
    document.querySelector('.nav-item[data-tab="vagas"]')?.click();
    $('#fvTitulo').value = $('#inicioBuscaTermo').value.trim();
    $('#formFiltroVagas').requestSubmit();
  });
  $('#tab-inicio').addEventListener('click', async (event) => {
    const aba = event.target.closest('[data-ir-aba]');
    if (aba) { document.querySelector(`.nav-item[data-tab="${aba.dataset.irAba}"]`)?.click(); return; }
    const vaga = event.target.closest('[data-inicio-vaga]');
    if (!vaga) return;
    try {
      const detalhe = await api(`/vagas/${encodeURIComponent(vaga.dataset.inicioVaga)}`);
      vagasEmCache.push(detalhe);
      document.querySelector('[data-tab="vagas"]').click();
      abrirDetalheVaga(detalhe.ID_Vagas);
    } catch (erro) { mostrarToast(erro.message, 'error'); }
  });

  async function carregarStatusCandidatura() {
    try {
      const lista = await api('/dominios/status-candidatura');
      lista.forEach((s) => { statusCandidaturaMap[s.ID_Status_Candidatura] = s.Descricao; });
    } catch {
      // Segue sem os rótulos amigáveis — usa fallback numérico.
    }
  }

  /* ============================================================
     PERFIL
     ============================================================ */

  function preencherFormPerfil(c) {
    $('#pTituloProfissional').value = c.TituloProfissional || '';
    $('#pResumo').value = c.Resumo || '';
    $('#pCidade').value = c.Cidade || '';
    $('#pEstado').value = c.Estado || '';
    $('#pExperienciaAnos').value = c.ExperienciaAnos ?? '';
    $('#pPretensaoSalarial').value = c.PretensaoSalarial ?? '';
    $('#pLinkedin').value = c.LinkedinUrl || '';
    $('#pGithub').value = c.GithubUrl || '';
    $('#pPortfolio').value = c.PortfolioUrl || '';
    $('#pDisponivel').checked = !!c.Disponivel;
    const lista = v => typeof v === 'string' ? JSON.parse(v) : (v || []);
    $all('[name="pModalidade"]').forEach(el => {el.checked = lista(c.Modalidades).includes(el.value);});
    $all('[name="pContrato"]').forEach(el => {el.checked = lista(c.TiposContrato).includes(el.value);});
    $('#pSoftSkills').value = lista(c.HabilidadesComportamentais).join(', ');
    $('#pPreferencias').value = c.Preferencias || '';
  }

  $('#formPerfil')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const botao = $('#btnSalvarPerfil');
    botao.setAttribute('data-loading', 'true');

    const payload = {
      titulo_profissional: $('#pTituloProfissional').value.trim() || null,
      resumo: $('#pResumo').value.trim() || null,
      cidade: $('#pCidade').value.trim() || null,
      estado: $('#pEstado').value.trim().toUpperCase() || null,
      experiencia_anos: $('#pExperienciaAnos').value ? Number($('#pExperienciaAnos').value) : null,
      pretensao_salarial: $('#pPretensaoSalarial').value ? Number($('#pPretensaoSalarial').value) : null,
      linkedin_url: $('#pLinkedin').value.trim() || null,
      github_url: $('#pGithub').value.trim() || null,
      portfolio_url: $('#pPortfolio').value.trim() || null,
      disponivel: $('#pDisponivel').checked,
      modalidades: [...$all('[name="pModalidade"]:checked')].map(el => el.value),
      tipos_contrato: [...$all('[name="pContrato"]:checked')].map(el => el.value),
      habilidades_comportamentais: $('#pSoftSkills').value.split(',').map(s => s.trim()).filter(Boolean),
      preferencias: $('#pPreferencias').value.trim() || null,
    };

    try {
      await api(`/candidatos/${idCandidato}`, { method: 'PUT', body: JSON.stringify(payload) });
      mostrarToast('Perfil atualizado com sucesso.');
    } catch (erro) {
      mostrarToast(erro.message, 'error');
    } finally {
      botao.removeAttribute('data-loading');
    }
  });

  /* ---------- Habilidades ---------- */

  // Mesma regra da API: "Linguagem: HTML" e "html" são a habilidade "HTML".
  const limparNomeHabilidade = (nome) => {
    const texto = String(nome || '').replace(/\s+/g, ' ').trim();
    return texto.replace(/^[^:,;|/]{1,40}:(?!\/\/)\s*(?=\S)/, '').trim() || texto;
  };
  const chaveHabilidade = (nome) => limparNomeHabilidade(nome).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let habilidadesEmCache = [];

  async function carregarHabilidades() {
    const container = $('#listaHabilidades');
    try {
      const habilidades = await api(`/candidatos/${idCandidato}/habilidades`);
      habilidadesEmCache = habilidades;
      if (habilidades.length === 0) {
        container.innerHTML = '<li class="empty-state" style="list-style:none;">Nenhuma habilidade adicionada ainda.</li>';
        return;
      }
      container.innerHTML = habilidades.map((h) => `
        <li class="chip">
          ${escapeHtml(h.NomeHabilidade)}
          <button type="button" data-remover-habilidade="${h.ID_Candidato_Habilidades}" aria-label="Remover">✕</button>
        </li>
      `).join('');
    } catch (erro) {
      container.innerHTML = `<li class="empty-state" style="list-style:none;">${escapeHtml(erro.message)}</li>`;
    }
  }

  $('#formHabilidade')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = limparNomeHabilidade($('#hNome').value);
    if (!nome) return;
    const repetida = habilidadesEmCache.find((h) => chaveHabilidade(h.NomeHabilidade) === chaveHabilidade(nome));
    if (repetida) {
      mostrarToast(`Você já tem “${limparNomeHabilidade(repetida.NomeHabilidade)}” nas habilidades técnicas.`, 'error');
      return;
    }

    try {
      // Garante que a habilidade existe no catálogo (idempotente:
      // o backend retorna a existente se já houver mesmo nome).
      let habilidadeCatalogo;
      try {
        habilidadeCatalogo = await api('/habilidades', {
          method: 'POST',
          body: JSON.stringify({ nome, categoria: 'Técnica' }),
        });
      } catch {
        // Provavelmente exige admin para criar no catálogo; tenta localizar existente.
        const encontradas = await api(`/habilidades?busca=${encodeURIComponent(nome)}`);
        habilidadeCatalogo = encontradas.find((h) => chaveHabilidade(h.Nome) === chaveHabilidade(nome));
        if (!habilidadeCatalogo) throw new Error('Não foi possível adicionar esta habilidade agora.');
      }

      await api(`/candidatos/${idCandidato}/habilidades`, {
        method: 'POST',
        body: JSON.stringify({
          id_habilidade: habilidadeCatalogo.ID_Habilidades,
          nivel: $('#hNivel').value ? Number($('#hNivel').value) : null,
        }),
      });

      $('#hNome').value = '';
      $('#hNivel').value = '';
      mostrarToast('Habilidade adicionada.');
      carregarHabilidades();
    } catch (erro) {
      mostrarToast(erro.message, 'error');
    }
  });

  $('#listaHabilidades')?.addEventListener('click', async (e) => {
    const id = e.target.getAttribute('data-remover-habilidade');
    if (!id) return;
    try {
      await api(`/candidatos/${idCandidato}/habilidades/${id}`, { method: 'DELETE' });
      carregarHabilidades();
    } catch (erro) {
      mostrarToast(erro.message, 'error');
    }
  });

  /* ============================================================
     CURRÍCULO (arquivo) + EXPERIÊNCIAS
     ============================================================ */

  let curriculosEmCache = [];
  let timerCurriculos;
  let curriculoAguardandoRevisao = null;
  document.addEventListener('curriculos:atualizar', carregarCurriculos);

  function rotuloStatusImportacao(status) {
    return {
      1: 'Na fila',
      2: 'Analisando',
      3: 'Pronto para revisar',
      4: 'Falha na análise',
    }[Number(status)] || 'Não analisado';
  }

  function atualizarEstadoImportacao(curriculos) {
    const container = $('#curriculoImportacaoEstado');
    if (!container) return;
    const analisados = curriculos.filter((c) => Number(c.ImportacaoStatus) === 3);
    const falhos = curriculos.filter((c) => Number(c.ImportacaoStatus) === 4);

    if (analisados.length) {
      const atual = analisados[0];
      container.innerHTML = `
        <div class="list-item">
          <div class="list-item__main">
            <p class="list-item__title">Dados identificados em ${escapeHtml(atual.Titulo)}</p>
            <p class="list-item__sub">Revise as sugestões antes de atualizar seu perfil.</p>
          </div>
          <div class="list-item__actions">
            <button type="button" class="btn btn-primary" data-revisar-importacao="${escapeHtml(atual.ID_Curriculos)}">Revisar e importar</button>
          </div>
        </div>
      `;
      return;
    }

    if (falhos.length) {
      container.innerHTML = `<p class="empty-state">${escapeHtml(falhos[0].ImportacaoErro || 'Não foi possível analisar o currículo.')}</p>`;
      return;
    }

    container.innerHTML = '<p class="empty-state">Envie um PDF ou DOCX. O Talentix tentará identificar as informações automaticamente.</p>';
  }

  async function carregarCurriculos() {
    const container = $('#listaCurriculos');
    try {
      const curriculos = await api(`/candidatos/${idCandidato}/curriculos`);
      curriculosEmCache = curriculos;
      clearTimeout(timerCurriculos);
      if (curriculos.some(c => [1, 2].includes(Number(c.ImportacaoStatus)))) timerCurriculos = setTimeout(carregarCurriculos, 4000);
      atualizarEstadoImportacao(curriculos);

      if (curriculos.length === 0) {
        container.innerHTML = '<p class="empty-state">Nenhum currículo enviado ainda.</p>';
        return;
      }

      container.innerHTML = curriculos.map((c) => {
        const tamanhoKb = c.ArquivoTamanhoBytes ? (Number(c.ArquivoTamanhoBytes) / 1024).toFixed(0) : '—';
        const extensao = String(c.ArquivoUrl || '').split('.').pop().toLowerCase();
        const statusImportacao = Number(c.ImportacaoStatus || 0);
        const podeAnalisar = ['pdf', 'docx'].includes(extensao);
        let acaoImportacao = '';

        if (statusImportacao === 3) {
          acaoImportacao = `<button type="button" class="btn btn-primary" data-revisar-importacao="${escapeHtml(c.ID_Curriculos)}">Revisar dados</button>`;
        } else if (statusImportacao === 2 || statusImportacao === 1) {
          acaoImportacao = '<span class="badge badge--muted">Analisando…</span>';
        } else if (podeAnalisar) {
          acaoImportacao = `<button type="button" class="btn btn-secondary" data-analisar-curriculo="${escapeHtml(c.ID_Curriculos)}">Analisar currículo</button>`;
        } else {
          acaoImportacao = '<span class="badge badge--muted">Importação: somente PDF/DOCX</span>';
        }

        return `
          <div class="list-item">
            <div class="list-item__main">
              <p class="list-item__title">${escapeHtml(c.Titulo)} ${c.Principal ? '<span class="badge">Principal</span>' : ''}</p>
              <p class="list-item__sub">Versão ${Number(c.Versao || 1)} · ${tamanhoKb} KB · ${escapeHtml(c.ArquivoTipoMime || '')}</p>
              <p class="list-item__meta">Origem: ${c.Origem === 'talentix' ? 'PDF do perfil Talentix' : 'Arquivo enviado'}</p>
              <p class="list-item__meta">Preenchimento inteligente: ${escapeHtml(rotuloStatusImportacao(c.ImportacaoStatus))}</p>
              ${c.ImportacaoErro ? `<p class="list-item__meta">${escapeHtml(c.ImportacaoErro)}</p>` : ''}
            </div>
            <div class="list-item__actions">
              <a class="btn btn-secondary" style="text-decoration:none;padding:7px 12px;font-size:12.5px;" href="${API_BASE_URL}${c.ArquivoUrl}?preview=true" target="_blank" rel="noopener">Prévia</a>
              <a class="btn btn-secondary" href="${API_BASE_URL}${c.ArquivoUrl}" target="_blank" rel="noopener">Baixar</a>
              ${acaoImportacao}
              ${!c.Principal ? `<button type="button" class="btn btn-secondary" data-principal-curriculo="${escapeHtml(c.ID_Curriculos)}">Tornar principal</button>` : ''}
              <button type="button" class="btn btn-secondary" data-nome-curriculo="${escapeHtml(c.ID_Curriculos)}" data-principal="${c.Principal ? '1' : '0'}" data-titulo="${escapeHtml(c.Titulo)}">Editar nome</button>
              <button type="button" class="btn-danger-ghost" data-remover-curriculo="${escapeHtml(c.ID_Curriculos)}">Arquivar</button>
            </div>
          </div>
        `;
      }).join('');

      if (curriculoAguardandoRevisao) {
        const pendente = curriculos.find(c => c.ID_Curriculos === curriculoAguardandoRevisao);
        const statusPendente = Number(pendente?.ImportacaoStatus);
        if (statusPendente === 3) {
          const idPronto = curriculoAguardandoRevisao;
          curriculoAguardandoRevisao = null;
          await abrirImportacaoCurriculo(idPronto);
          mostrarToast('Análise concluída. Revise as sugestões; seu perfil só muda quando você confirmar a importação.');
        } else if (statusPendente === 4) {
          curriculoAguardandoRevisao = null;
          mostrarToast(pendente.ImportacaoErro || 'Não foi possível analisar este currículo.', 'error');
        }
      }
    } catch (erro) {
      container.innerHTML = `<p class="empty-state">${escapeHtml(erro.message)}</p>`;
    }
  }

  const gruposImportacao = {
    perfil: {id: 'impPerfil', nome: 'dados do perfil'},
    experiencias: {id: 'impExperiencias', nome: 'experiências'},
    formacoes: {id: 'impFormacoes', nome: 'formação acadêmica'},
    certificados: {id: 'impCertificados', nome: 'certificados'},
    projetos: {id: 'impProjetos', nome: 'projetos'},
    habilidades: {id: 'impHabilidades', nome: 'habilidades'},
    idiomas: {id: 'impIdiomas', nome: 'idiomas'},
  };

  function cabecalhoSecaoImportacao(titulo, secao) {
    const grupo = gruposImportacao[secao];
    return `<div class="import-section-header"><h3>${escapeHtml(titulo)}</h3><label class="checkbox-line"><input type="checkbox" id="${grupo.id}" data-importar-secao="${secao}" aria-label="Selecionar todos: ${escapeHtml(grupo.nome)}"> Selecionar todos</label></div>`;
  }

  function sincronizarSelecaoImportacao() {
    const itens = [...$all('#curriculoImportacaoResumo input[data-secao]')];
    const selecionados = itens.filter(item => item.checked).length;
    for (const [secao, grupo] of Object.entries(gruposImportacao)) {
      const controle = $('#' + grupo.id);
      const itensGrupo = itens.filter(item => item.dataset.secao === secao);
      const marcados = itensGrupo.filter(item => item.checked).length;
      controle.disabled = !itensGrupo.length;
      controle.checked = itensGrupo.length > 0 && marcados === itensGrupo.length;
      controle.indeterminate = marcados > 0 && marcados < itensGrupo.length;
    }
    $('#curriculoSelecaoResumo').textContent = `${selecionados} de ${itens.length} informações selecionadas.`;
    $('#btnAplicarCurriculo').disabled = selecionados === 0;
  }

  $('#curriculoImportacaoResumo')?.addEventListener('change', (e) => {
    const secao = e.target.dataset.importarSecao;
    if (secao) {
      $all(`#curriculoImportacaoResumo input[data-secao="${secao}"]`).forEach(item => {
        item.checked = e.target.checked;
      });
    }
    sincronizarSelecaoImportacao();
    $('#curriculoImportacaoErro').hidden = true;
  });

  function listaPreview(titulo, itens, renderItem, secao) {
    if (!itens?.length) {
      return `<section>${cabecalhoSecaoImportacao(titulo, secao)}<p class="curriculum-import-empty">Nada identificado.</p></section>`;
    }
    return `
      <section>
        ${cabecalhoSecaoImportacao(titulo, secao)}
        <ul class="import-item-list">${itens.map((item, i) => `<li><label class="import-item"><input type="checkbox" checked data-secao="${secao}" data-indice="${i}"><span>${renderItem(item)}</span></label></li>`).join('')}</ul>
      </section>
    `;
  }

  function renderizarPreviewImportacao(dados) {
    $('#impSobrescrever').checked = false;
    $('#curriculoImportacaoErro').hidden = true;
    $('#curriculoImportacaoErro').textContent = '';
    if (dados?.versao !== 3) {
      $('#curriculoImportacaoResumo').innerHTML = '<p>A revisão retornada está desatualizada. Atualize o projeto, reinicie a API e o worker e recarregue a página com Ctrl+F5. Depois abra “Revisar dados” novamente.</p>';
      $('#curriculoSelecaoResumo').textContent = 'Aguardando a revisão atualizada.';
      $('#btnAplicarCurriculo').disabled = true;
      return;
    }
    const perfil = dados?.perfil || {};
    const camposPerfil = [
      ['Título', perfil.titulo_profissional, 'titulo_profissional'],
      ['Resumo', perfil.resumo, 'resumo'],
      ['Cidade', perfil.cidade, 'cidade'], ['Estado', perfil.estado, 'estado'],
      ['LinkedIn', perfil.linkedin_url, 'linkedin_url'],
      ['GitHub', perfil.github_url, 'github_url'],
      ['Portfólio', perfil.portfolio_url, 'portfolio_url'],
      ['Experiência estimada', Number.isFinite(perfil.experiencia_anos) ? TalentixFormato.plural(perfil.experiencia_anos,'ano','anos') : null, 'experiencia_anos'],
    ].filter(([, valor]) => valor);

    $('#curriculoImportacaoResumo').innerHTML = `
      <div class="curriculum-import-preview">
        <section>
          ${cabecalhoSecaoImportacao('Perfil', 'perfil')}
          ${camposPerfil.length
            ? `<ul class="import-item-list">${camposPerfil.map(([nome, valor, chave]) => `<li><label class="import-item"><input type="checkbox" checked data-secao="perfil" data-campo="${chave}"><span><strong>${escapeHtml(nome)}:</strong> ${escapeHtml(String(valor))}</span></label></li>`).join('')}</ul>`
            : '<p class="curriculum-import-empty">Nenhum dado de perfil identificado.</p>'}
        </section>
        <section><h3>Contato identificado</h3><p>${escapeHtml(dados?.contato?.nome || '')} · ${escapeHtml(dados?.contato?.email || '')} · ${escapeHtml(dados?.contato?.telefone || '')}</p><p>Revise seu contato nas configurações da conta. O e-mail de acesso não é alterado por importação.</p></section>
        ${listaPreview('Experiências', dados?.experiencias, (item) =>
          `${escapeHtml(item.cargo || '')} · ${escapeHtml(item.empresa || '')} ${item.data_inicio ? `(${escapeHtml(item.data_inicio.slice(0, 4))}${item.atual ? ' — atual' : item.data_fim ? ` — ${escapeHtml(item.data_fim.slice(0, 4))}` : ''})` : ''}`
        , 'experiencias')}
        ${listaPreview('Formação acadêmica', dados?.formacoes, (item) =>
          `${escapeHtml(item.curso || '')} · ${escapeHtml(item.instituicao || '')}${item.nivel ? ` — ${escapeHtml(item.nivel)}` : ''}${item.data_inicio ? ` (${escapeHtml(item.data_inicio.slice(0, 4))}${item.data_conclusao ? ` — ${escapeHtml(item.data_conclusao.slice(0, 4))}` : ''})` : ''}`
        , 'formacoes')}
        ${listaPreview('Certificados', dados?.certificados, (item) =>
          `${escapeHtml(item.curso || '')} · ${escapeHtml(item.instituicao || '')}${item.data_conclusao ? ` — ${escapeHtml(item.data_conclusao.slice(0, 4))}` : ''}`
        , 'certificados')}
        ${listaPreview('Projetos', dados?.projetos, (item) =>
          `${escapeHtml(item.titulo || '')}${item.descricao ? ` — ${escapeHtml(item.descricao)}` : ''}${item.url ? ` · ${escapeHtml(item.url)}` : ''}`
        , 'projetos')}
        ${listaPreview('Habilidades', dados?.habilidades, (item) => escapeHtml(item.nome || ''), 'habilidades')}
        ${listaPreview('Idiomas', dados?.idiomas, (item) =>
          `${escapeHtml(item.idioma || '')}${item.nivel ? ` — ${escapeHtml(item.nivel)}` : ''}`
        , 'idiomas')}
      </div>
    `;
    sincronizarSelecaoImportacao();
  }

  async function abrirImportacaoCurriculo(idCurriculo) {
    if ($('#modalImportarCurriculo')?.open && $('#curriculoImportacaoId').value === idCurriculo) {
      curriculoAguardandoRevisao = null;
      return;
    }
    const importacao = await api(`/curriculos/${idCurriculo}/importacao`);
    if (Number(importacao.ID_Status_Processamento_IA) !== 3 || !importacao.DadosExtraidos) {
      throw new Error(importacao.ErroProcessamento || 'A análise ainda não está pronta.');
    }
    $('#curriculoImportacaoId').value = idCurriculo;
    renderizarPreviewImportacao(importacao.DadosExtraidos);
    $('#modalImportarCurriculo').showModal();
  }

  async function analisarCurriculoSelecionado(idCurriculo, botao) {
    botao?.setAttribute('data-loading', 'true');
    if (botao) botao.disabled = true;
    try {
      const importacao = await api(`/curriculos/${idCurriculo}/analisar`, { method: 'POST' });
      if (Number(importacao.ID_Status_Processamento_IA) !== 3) {
        curriculoAguardandoRevisao = idCurriculo;
        mostrarToast('Currículo na fila de análise. O resultado será atualizado automaticamente.'); await carregarCurriculos(); return;
      }
      mostrarToast('Currículo analisado. Revise os dados antes de importar.');
      await carregarCurriculos();
      renderizarPreviewImportacao(importacao.DadosExtraidos);
      $('#curriculoImportacaoId').value = idCurriculo;
      $('#modalImportarCurriculo').showModal();
    } finally {
      botao?.removeAttribute('data-loading');
      if (botao) botao.disabled = false;
    }
  }

  $('#formCurriculo')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const botao = $('#btnEnviarCurriculo');
    const arquivo = $('#cvArquivo').files[0];
    if (!arquivo) return;

    botao.setAttribute('data-loading', 'true');

    const formData = new FormData();
    formData.append('titulo', $('#cvTitulo').value.trim());
    formData.append('principal', $('#cvPrincipal').checked);
    formData.append('analisar', true);
    formData.append('arquivo', arquivo);

    try {
      const curriculo = await api(`/candidatos/${idCandidato}/curriculos`, { method: 'POST', body: formData });
      $('#formCurriculo').reset();
      if ([1, 2].includes(Number(curriculo.importacao?.ID_Status_Processamento_IA))) {
        curriculoAguardandoRevisao = curriculo.ID_Curriculos;
      }
      await carregarCurriculos();

      if (Number(curriculo.importacao?.ID_Status_Processamento_IA) === 3 && curriculo.importacao?.DadosExtraidos) {
        mostrarToast('Currículo enviado e analisado. Revise as sugestões.');
        $('#curriculoImportacaoId').value = curriculo.ID_Curriculos;
        renderizarPreviewImportacao(curriculo.importacao.DadosExtraidos);
        $('#modalImportarCurriculo').showModal();
      } else if (curriculo.importacao?.ErroProcessamento) {
        mostrarToast(`Currículo salvo. ${curriculo.importacao.ErroProcessamento}`, 'error');
      } else if ([1, 2].includes(Number(curriculo.importacao?.ID_Status_Processamento_IA)) && curriculoAguardandoRevisao === curriculo.ID_Curriculos) {
        mostrarToast('Currículo enviado e em análise. A prévia abrirá quando o processamento terminar.');
      } else {
        mostrarToast('Currículo enviado com sucesso.');
      }
    } catch (erro) {
      mostrarToast(erro.message, 'error');
    } finally {
      botao.removeAttribute('data-loading');
    }
  });

  $('#listaCurriculos')?.addEventListener('click', async (e) => {
    const botao = e.target.closest('button');
    if (!botao) return;

    const idRemover = botao.getAttribute('data-remover-curriculo');
    const idAnalisar = botao.getAttribute('data-analisar-curriculo');
    const idRevisar = botao.getAttribute('data-revisar-importacao');

    try {
      if (botao.dataset.principalCurriculo) {
        const cv = curriculosEmCache.find(c => c.ID_Curriculos === botao.dataset.principalCurriculo);
        await api(`/curriculos/${cv.ID_Curriculos}`, {method:'PUT', body:JSON.stringify({titulo:cv.Titulo, principal:true})});
        await carregarCurriculos(); return;
      }
      if (idAnalisar) {
        await analisarCurriculoSelecionado(idAnalisar, botao);
        return;
      }
      if (idRevisar) {
        await abrirImportacaoCurriculo(idRevisar);
        return;
      }
      if (!idRemover) return;
      if (!confirm('Arquivar esta versão? Candidaturas já enviadas mantêm o documento original.')) return;

      await api(`/curriculos/${idRemover}`, { method: 'DELETE' });
      mostrarToast('Versão arquivada. O histórico e as candidaturas foram preservados.');
      await carregarCurriculos();
    } catch (erro) {
      mostrarToast(erro.message, 'error');
    }
  });

  $('#curriculoImportacaoEstado')?.addEventListener('click', async (e) => {
    const botao = e.target.closest('[data-revisar-importacao]');
    if (!botao) return;
    try {
      await abrirImportacaoCurriculo(botao.dataset.revisarImportacao);
    } catch (erro) {
      mostrarToast(erro.message, 'error');
    }
  });

  function fecharImportacaoCurriculo() {
    $('#modalImportarCurriculo')?.close();
  }

  $('#fecharImportacaoCurriculo')?.addEventListener('click', fecharImportacaoCurriculo);
  $('#cancelarImportacaoCurriculo')?.addEventListener('click', fecharImportacaoCurriculo);

  $('#formAplicarCurriculo')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const botao = $('#btnAplicarCurriculo');
    if (botao.disabled) return;
    botao.disabled = true;
    botao.setAttribute('data-loading', 'true');

    const payload = {
      versao_revisao: 2,
      selecionados: {perfil:[], experiencias:[], formacoes:[], certificados:[], projetos:[], habilidades:[], idiomas:[]},
      sobrescrever_perfil: $('#impSobrescrever').checked,
    };
    $all('#curriculoImportacaoResumo input[data-secao]:checked').forEach(el => payload.selecionados[el.dataset.secao].push(el.dataset.campo || Number(el.dataset.indice)));
    for (const secao of Object.keys(gruposImportacao)) {
      payload['importar_' + secao] = payload.selecionados[secao].length > 0;
    }
    $('#curriculoImportacaoErro').hidden = true;

    try {
      const idCurriculo = $('#curriculoImportacaoId').value;
      const resultado = await api(`/curriculos/${idCurriculo}/importacao/aplicar`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      fecharImportacaoCurriculo();

      const meu = await api('/candidatos/me');
      preencherFormPerfil(meu);
      await Promise.all([
        carregarCurriculos(),
        carregarHabilidades(),
        carregarExperiencias(),
        carregarFormacoes(),
      ]);

      const total = Object.values(resultado.importados || {}).reduce((soma, valor) => soma + Number(valor || 0), 0);
      mostrarToast(total
        ? `Currículo importado: ${TalentixFormato.plural(total,'informação adicionada','informações adicionadas')}.`
        : 'Importação concluída. Os dados identificados já estavam no seu perfil.');
    } catch (erro) {
      $('#curriculoImportacaoErro').textContent = erro.message;
      $('#curriculoImportacaoErro').hidden = false;
      $('#curriculoImportacaoErro').scrollIntoView({block: 'nearest'});
      mostrarToast(erro.message, 'error');
    } finally {
      botao.removeAttribute('data-loading');
      sincronizarSelecaoImportacao();
    }
  });

  let experienciasEmCache = [], formacoesEmCache = [];
  async function carregarExperiencias() {
    const container = $('#listaExperiencias');
    try {
      const experiencias = await api(`/candidatos/${idCandidato}/experiencias`);
      experienciasEmCache = experiencias;
      if (experiencias.length === 0) {
        container.innerHTML = '<p class="empty-state">Nenhuma experiência cadastrada ainda.</p>';
        return;
      }
      // Como no protótipo: ícone, cargo, empresa, período e descrição; editar e remover como ícones.
      container.innerHTML = experiencias.map((exp) => `
        <div class="item">
          <span class="item__ic" aria-hidden="true">${UI.ic('building')}</span>
          <div class="item__m">
            <p class="item__t">${escapeHtml(exp.Cargo)}</p>
            <p class="item__s">${escapeHtml(exp.Empresa)}</p>
            <p class="meta">${formatarData(exp.DataInicio)} – ${exp.Atual ? 'atual' : formatarData(exp.DataFim) || '—'}</p>
            ${exp.Descricao ? `<p class="item__d">${escapeHtml(exp.Descricao)}</p>` : ''}
          </div>
          <div class="item__acts">
            <button type="button" class="ebtn" data-editar-experiencia="${escapeHtml(exp.ID_Experiencias)}" aria-label="Editar experiência: ${escapeHtml(exp.Cargo)}" title="Editar">${UI.ic('edit')}</button>
            <button type="button" class="ebtn ebtn--perigo" data-remover-experiencia="${escapeHtml(exp.ID_Experiencias)}" aria-label="Remover experiência: ${escapeHtml(exp.Cargo)}" title="Remover">${UI.ic('trash')}</button>
          </div>
        </div>
      `).join('');
    } catch (erro) {
      container.innerHTML = `<p class="empty-state">${escapeHtml(erro.message)}</p>`;
    }
  }

  $('#expAtual')?.addEventListener('change', (e) => {
    $('#expFim').disabled = e.target.checked;
    if (e.target.checked) $('#expFim').value = '';
  });

  $('#formExperiencia')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      empresa: $('#expEmpresa').value.trim(),
      cargo: $('#expCargo').value.trim(),
      descricao: $('#expDescricao').value.trim() || null,
      data_inicio: $('#expInicio').value,
      data_fim: $('#expAtual').checked ? null : ($('#expFim').value || null),
      atual: $('#expAtual').checked,
    };
    try {
      if(payload.data_fim && payload.data_inicio>payload.data_fim) throw new Error('O término não pode anteceder o início.');
      const editando = $('#formExperiencia').dataset.editando;
      await api(editando ? `/experiencias/${editando}` : `/candidatos/${idCandidato}/experiencias`, { method: editando ? 'PUT':'POST', body: JSON.stringify(payload) });
      mostrarToast('Experiência adicionada.');
      $('#formExperiencia').reset();
      delete $('#formExperiencia').dataset.editando; $('#expFim').disabled=false;
      carregarExperiencias();
    } catch (erro) {
      mostrarToast(erro.message, 'error');
    }
  });

  $('#listaExperiencias')?.addEventListener('click', async (e) => {
    const alvo = e.target.closest('button'); if (!alvo) return;
    if(alvo.dataset.editarExperiencia) {
      const exp=experienciasEmCache.find(v=>v.ID_Experiencias===alvo.dataset.editarExperiencia);
      $('#formExperiencia').dataset.editando=exp.ID_Experiencias;
      for(const [id,key] of Object.entries({expEmpresa:'Empresa',expCargo:'Cargo',expDescricao:'Descricao',expInicio:'DataInicio',expFim:'DataFim'})) $('#'+id).value=exp[key] || '';
      $('#expAtual').checked=!!exp.Atual; $('#expFim').disabled=!!exp.Atual; $('#expEmpresa').focus(); return;
    }
    const id = alvo.getAttribute('data-remover-experiencia');
    if (!id) return;
    try {
      await api(`/experiencias/${id}`, { method: 'DELETE' });
      carregarExperiencias();
    } catch (erro) {
      mostrarToast(erro.message, 'error');
    }
  });

  /* ============================================================
     FORMAÇÃO E CERTIFICADOS (tabela Formacoes; certificado =
     Formação com Nivel = "Certificado")
     ============================================================ */

  const fTipo = $('#fTipo');
  function atualizarCamposFormacao() {
    const ehCertificado = fTipo.value === 'certificado';
    const ehCurso = fTipo.value === 'curso';
    $('#grupoNivelFormacao').style.display = ehCertificado || ehCurso ? 'none' : '';
    $('#grupoStatusFormacao').style.display = ehCertificado || ehCurso ? 'none' : '';
    $('#grupoDetalhesCurso').hidden = !ehCurso;
    $('#grupoCertificadoImagem').hidden = !ehCertificado;
    $('#fDescricao').disabled = $('#fUrl').disabled = !ehCurso;
    $('#fInstituicao').required = !ehCurso;
    $('#fInstituicao').placeholder = ehCertificado ? 'Ex: Alura, AWS, Google...' : 'Ex: UFMG, Alura, Coursera...';
    $('#fCurso').placeholder = ehCertificado ? 'Ex: AWS Cloud Practitioner' : 'Ex: Ciência da Computação';
  }
  fTipo?.addEventListener('change', () => {delete $('#formFormacao').dataset.editando; $('#fItemId').value = ''; atualizarCamposFormacao();});
  $('#cancelarFormacao').addEventListener('click', () => {$('#formFormacao').reset(); delete $('#formFormacao').dataset.editando; $('#fItemId').value = ''; atualizarCamposFormacao();});
  document.addEventListener('curso:editar', e => {
    const curso = e.detail;
    $('#formFormacao').reset(); delete $('#formFormacao').dataset.editando;
    fTipo.value = 'curso'; atualizarCamposFormacao(); $('#fItemId').value = curso.ID_Item;
    for (const [id,key] of Object.entries({fCurso:'Titulo',fInstituicao:'Instituicao',fDescricao:'Descricao',fUrl:'Url',fInicio:'DataInicio',fConclusao:'DataFim'})) $('#'+id).value = curso[key] || '';
    $('#fCurso').focus();
  });
  atualizarCamposFormacao();

  async function carregarFormacoes() {
    const containerFormacoes = $('#listaFormacoes');
    const containerCertificados = $('#listaCertificados');
    try {
      const formacoes = await api(`/candidatos/${idCandidato}/formacoes`);
      formacoesEmCache = formacoes;

      const academicas = formacoes.filter((f) => f.Nivel !== 'Certificado');
      const certificados = formacoes.filter((f) => f.Nivel === 'Certificado');

      containerFormacoes.innerHTML = academicas.length === 0
        ? '<p class="empty-state">Nenhuma formação cadastrada ainda.</p>'
        : academicas.map((f) => itemFormacaoHtml(f, false)).join('');

      containerCertificados.innerHTML = certificados.length === 0
        ? '<p class="empty-state">Nenhum certificado cadastrado ainda.</p>'
        : certificados.map(certificadoCardHtml).join('');
    } catch (erro) {
      containerFormacoes.innerHTML = `<p class="empty-state">${escapeHtml(erro.message)}</p>`;
      containerCertificados.innerHTML = '';
    }
  }

  // A imagem do certificado é privada e só é aceita neste formato (gerado pela API).
  function urlImagemCertificado(caminho) {
    return /^\/uploads\/certificados\/[a-f0-9]{64}\.png$/.test(String(caminho || '')) ? `${API_BASE_URL}${caminho}` : '';
  }

  function certificadoCardHtml(f) {
    const imagem = urlImagemCertificado(f.CertificadoUrl);
    const id = escapeHtml(f.ID_Formacoes);
    const titulo = escapeHtml(f.Curso);
    const concluido = f.DataConclusao ? `Concluído em ${escapeHtml(formatarData(f.DataConclusao))}` : 'Sem data de conclusão';
    const miniatura = imagem
      ? `<button type="button" class="cert-card__thumb" data-ver-certificado="${id}" aria-label="Ver certificado: ${titulo}">
           <img src="${escapeHtml(imagem)}" alt="" loading="lazy" decoding="async">
           <span class="cert-card__zoom">Ver certificado</span>
         </button>`
      : `<div class="cert-card__thumb cert-card__thumb--vazio">
           <svg class="cert-card__selo" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="20" r="11"/><path d="m18 29-3 13 9-5 9 5-3-13"/><path d="m20 20 3 3 6-6"/></svg>
           <span>Sem foto do certificado</span>
         </div>`;
    return `
      <article class="cert-card">
        ${miniatura}
        <div class="cert-card__body">
          <h3 class="cert-card__title">${titulo}</h3>
          <p class="cert-card__issuer">${escapeHtml(f.Instituicao)}</p>
          <p class="cert-card__meta">${concluido}</p>
        </div>
        <div class="cert-card__actions">
          ${imagem
            ? `<button type="button" class="btn btn-secondary btn-small" data-ver-certificado="${id}">Ver certificado</button>`
            : `<button type="button" class="btn btn-secondary btn-small" data-imagem-certificado="${id}">Adicionar foto</button>`}
          <button type="button" class="btn btn-secondary btn-small" data-editar-formacao="${id}">Editar certificado</button>
          ${imagem ? `<button type="button" class="btn-danger-ghost btn-small" data-remover-imagem-certificado="${id}">Remover foto</button>` : ''}
          <button type="button" class="btn-danger-ghost btn-small" data-remover-formacao="${id}">Remover</button>
        </div>
      </article>`;
  }

  function itemFormacaoHtml(f, ehCertificado) {
    const periodo = ehCertificado
      ? (f.DataConclusao ? `Concluído em ${formatarData(f.DataConclusao)}` : '')
      : `${formatarData(f.DataInicio) || '—'} — ${formatarData(f.DataConclusao) || (f.Status || '—')}`;

    const tipo = ehCertificado ? 'certificado' : 'formação';
    return `
      <div class="item">
        <span class="item__ic" aria-hidden="true">${UI.ic(ehCertificado ? 'award' : 'cap')}</span>
        <div class="item__m">
          <p class="item__t">${escapeHtml(f.Curso)}</p>
          <p class="item__s">${escapeHtml(f.Instituicao)}</p>
          <p class="meta">${[!ehCertificado ? f.Nivel : '', periodo].filter(Boolean).map(escapeHtml).join(' · ')}</p>
        </div>
        <div class="item__acts">
          <button type="button" class="ebtn" data-editar-formacao="${escapeHtml(f.ID_Formacoes)}" aria-label="Editar ${tipo}: ${escapeHtml(f.Curso)}" title="Editar">${UI.ic('edit')}</button>
          <button type="button" class="ebtn ebtn--perigo" data-remover-formacao="${escapeHtml(f.ID_Formacoes)}" aria-label="Remover ${tipo}: ${escapeHtml(f.Curso)}" title="Remover">${UI.ic('trash')}</button>
        </div>
      </div>
    `;
  }

  $('#formFormacao')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ehCertificado = fTipo.value === 'certificado';
    if (fTipo.value === 'curso') {
      try {
        const curso = {tipo:'curso',titulo:$('#fCurso').value.trim(),instituicao:$('#fInstituicao').value.trim() || null,descricao:$('#fDescricao').value.trim() || null,url:$('#fUrl').value.trim() || null,data_inicio:$('#fInicio').value || null,data_fim:$('#fConclusao').value || null};
        if (curso.data_inicio && curso.data_fim && curso.data_inicio > curso.data_fim) throw new Error('A conclusão não pode anteceder o início.');
        const id = $('#fItemId').value;
        await api(id ? `/itens-profissionais/${id}` : `/candidatos/${idCandidato}/itens`, {method:id ? 'PUT':'POST',body:JSON.stringify(curso)});
        $('#cancelarFormacao').click(); mostrarToast('Curso salvo.');
      } catch (erro) {mostrarToast(erro.message, 'error');}
      return;
    }

    const payload = {
      instituicao: $('#fInstituicao').value.trim(),
      curso: $('#fCurso').value.trim(),
      nivel: ehCertificado ? 'Certificado' : ($('#fNivel').value || null),
      data_inicio: $('#fInicio').value || null,
      data_conclusao: $('#fConclusao').value || null,
      status_formacao: ehCertificado ? 'Concluído' : ($('#fStatus').value || null),
    };

    if (!ehCertificado && !payload.nivel) {
      mostrarToast('Selecione o nível da formação.', 'error');
      return;
    }

    try {
      if(payload.data_inicio && payload.data_conclusao && payload.data_inicio>payload.data_conclusao) throw new Error('A conclusão não pode anteceder o início.');
      const editando = $('#formFormacao').dataset.editando;
      const salva = await api(editando ? `/formacoes/${editando}` : `/candidatos/${idCandidato}/formacoes`, { method: editando ? 'PUT':'POST', body: JSON.stringify(payload) });
      const foto = ehCertificado ? $('#fCertificadoImagem').files[0] : null;
      if (foto) {
        try { await enviarImagemCertificado(salva.ID_Formacoes, foto); }
        catch (erro) { mostrarToast(`Certificado salvo, mas a foto não foi enviada: ${erro.message}`, 'error'); }
      } else {
        mostrarToast(ehCertificado ? 'Certificado salvo.' : 'Formação salva.');
      }
      $('#formFormacao').reset();
      delete $('#formFormacao').dataset.editando;
      $('#fItemId').value = '';
      atualizarCamposFormacao();
      carregarFormacoes();
    } catch (erro) {
      mostrarToast(erro.message, 'error');
    }
  });

  async function enviarImagemCertificado(idFormacao, arquivo) {
    if (!arquivo || arquivo.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
      throw new Error('Use JPG, PNG ou WebP de até 5 MB.');
    }
    const dados = new FormData();
    dados.append('arquivo', arquivo);
    await api(`/uploads/certificado/${idFormacao}`, { method: 'POST', body: dados });
    mostrarToast('Foto do certificado salva.');
  }

  // Seletor único de imagem, aberto pelo botão "Adicionar foto" do cartão.
  const seletorImagemCertificado = document.createElement('input');
  seletorImagemCertificado.type = 'file';
  seletorImagemCertificado.accept = 'image/jpeg,image/png,image/webp';
  seletorImagemCertificado.hidden = true;
  seletorImagemCertificado.dataset.arquivoPt = '1';
  seletorImagemCertificado.setAttribute('aria-label', 'Escolher a foto do certificado');
  document.body.append(seletorImagemCertificado);
  let certificadoEmEnvio = null;
  seletorImagemCertificado.addEventListener('change', async () => {
    const arquivo = seletorImagemCertificado.files[0];
    const id = certificadoEmEnvio;
    seletorImagemCertificado.value = '';
    if (!arquivo || !id) return;
    try { await enviarImagemCertificado(id, arquivo); } catch (erro) { mostrarToast(erro.message, 'error'); }
    carregarFormacoes();
  });

  // Visualizador do certificado (janela modal: Esc fecha e o foco volta ao botão).
  const modalCertificado = $('#modalCertificado');
  function abrirCertificado(id) {
    const f = formacoesEmCache.find((v) => v.ID_Formacoes === id);
    const imagem = f && urlImagemCertificado(f.CertificadoUrl);
    if (!imagem) return;
    $('#modalCertificadoTitulo').textContent = f.Curso;
    $('#modalCertificadoSub').textContent = [f.Instituicao, f.DataConclusao ? `concluído em ${formatarData(f.DataConclusao)}` : ''].filter(Boolean).join(' · ');
    const img = $('#modalCertificadoImagem');
    img.alt = `Foto do certificado ${f.Curso}, emitido por ${f.Instituicao}`;
    img.src = imagem;
    modalCertificado.showModal();
  }
  function fecharCertificado() { modalCertificado.close(); }
  $('#fecharCertificado').addEventListener('click', fecharCertificado);
  modalCertificado.addEventListener('click', (e) => { if (e.target === modalCertificado) fecharCertificado(); });
  modalCertificado.addEventListener('close', () => { $('#modalCertificadoImagem').removeAttribute('src'); });

  $('#listaCertificados').addEventListener('click', async (e) => {
    const ver = e.target.closest('[data-ver-certificado]');
    if (ver) { abrirCertificado(ver.dataset.verCertificado); return; }
    const adicionar = e.target.closest('[data-imagem-certificado]');
    if (adicionar) { certificadoEmEnvio = adicionar.dataset.imagemCertificado; seletorImagemCertificado.click(); return; }
    const remover = e.target.closest('[data-remover-imagem-certificado]');
    if (remover) {
      try { await api(`/uploads/certificado/${remover.dataset.removerImagemCertificado}`, { method: 'DELETE' }); mostrarToast('Foto do certificado removida.'); carregarFormacoes(); }
      catch (erro) { mostrarToast(erro.message, 'error'); }
    }
  });

  $all('#listaFormacoes, #listaCertificados').forEach((lista) => {
    lista.addEventListener('click', async (e) => {
      const alvo = e.target.closest('button'); if (!alvo) return;
      if(alvo.dataset.editarFormacao) {
        const f=formacoesEmCache.find(v=>v.ID_Formacoes===alvo.dataset.editarFormacao);
        $('#fItemId').value = '';
        $('#formFormacao').dataset.editando=f.ID_Formacoes; $('#fTipo').value=f.Nivel==='Certificado' ? 'certificado':'formacao'; atualizarCamposFormacao();
        for(const [id,key] of Object.entries({fInstituicao:'Instituicao',fCurso:'Curso',fNivel:'Nivel',fInicio:'DataInicio',fConclusao:'DataConclusao',fStatus:'Status'})) $('#'+id).value=f[key] || '';
        $('#fInstituicao').focus(); return;
      }
      const id = alvo.getAttribute('data-remover-formacao');
      if (!id) return;
      try {
        await api(`/formacoes/${id}`, { method: 'DELETE' });
        carregarFormacoes();
      } catch (erro) {
        mostrarToast(erro.message, 'error');
      }
    });
  });

  /* ============================================================
     VAGAS — listagem, filtro e candidatura
     ============================================================ */

  let listaVagasCarregada = false;
  let vagasEmCache = [];
  let idsVagasCandidatadas = new Set();
  let candidaturaPorVaga = new Map(); // ID_Vagas -> candidatura (para mostrar o status no cartão)
  let favoritosIds = new Set();
  let vagaSelecionada = '';
  // Lista e detalhe lado a lado a partir de 1024 px; abaixo disso o detalhe abre por cima (#modalVaga).
  const LADO_A_LADO = window.matchMedia('(min-width: 1024px)');
  let paginaBusca = 1;
  let geracaoBusca = 0;
  const camposBusca = {palavra_chave:'fvTitulo',cargo:'fvCargo',localizacao:'fvLocalizacao',modalidade:'fvModalidade',nivel:'fvNivel',salario_min:'fvSalarioMin',salario_max:'fvSalarioMax',tipo_contrato:'fvContrato',empresa:'fvEmpresa',dias:'fvDias',habilidades:'fvHabilidades',area:'fvArea',ordenar:'fvOrdenar'};
  const queryInicial = new URLSearchParams(location.search);
  const paginaInicial = Math.max(1, Math.min(10000, Math.trunc(Number(queryInicial.get('pagina'))) || 1));
  paginaBusca = paginaInicial;
  for (const [key,id] of Object.entries(camposBusca)) if(queryInicial.has(key)) $('#'+id).value = queryInicial.get(key);
  const botaoFiltros = $('#btnFiltrosVagas');
  function alternarOpcoesBusca(aberto) {
    $('#painelFiltrosVagas').hidden = !aberto;
    $('#opcoesBuscaSalva').hidden = !aberto;
    botaoFiltros.setAttribute('aria-expanded', String(aberto));
  }
  // Filtros rápidos aplicam na hora; os demais continuam no botão "Buscar vagas".
  ['fvModalidade','fvNivel','fvOrdenar'].forEach(id => $('#'+id)?.addEventListener('change', () => carregarVagas()));
  botaoFiltros?.addEventListener('click', () => alternarOpcoesBusca(botaoFiltros.getAttribute('aria-expanded') !== 'true'));
  if (Object.keys(camposBusca).some(key => key !== 'palavra_chave' && queryInicial.has(key))) alternarOpcoesBusca(true);
  function filtrosAtuais() {
    const f = {};
    for (const [key,id] of Object.entries(camposBusca)) if ($('#'+id).value.trim()) f[key] = ['salario_min','salario_max','dias'].includes(key) ? Number($('#'+id).value) : $('#'+id).value.trim();
    return f;
  }

  async function carregarVagas(filtros = null, pagina = 1) {
    const geracao = ++geracaoBusca;
    const container = $('#listaVagas');
    container.innerHTML = '<p class="empty-state">Buscando vagas…</p>';

    filtros = filtros || filtrosAtuais();
    const params = new URLSearchParams({...filtros, pagina, por_pagina:20});
    const url = new URL(location.href); url.search = params.toString(); history.replaceState(null,'',url);
    paginaBusca = pagina;

    try {
      const [resultado, minhasCandidaturas, favoritos] = await Promise.all([
        api(`/vagas/busca?${params.toString()}`),
        api(`/candidaturas?id_candidato=${idCandidato}`).catch(() => []),
        api('/favoritos').catch(() => []),
      ]);
      if(geracao !== geracaoBusca) return;
      const ultimaPagina = Math.max(1, Math.ceil(resultado.total / resultado.por_pagina));
      if (pagina > ultimaPagina) return carregarVagas(filtros, ultimaPagina);
      const vagas = resultado.resultados;
      $('#resumoBusca').textContent = TalentixFormato.plural(resultado.total,'vaga encontrada','vagas encontradas');
      $('#paginaAtual').textContent = ` Página ${pagina} de ${Math.max(1,Math.ceil(resultado.total/resultado.por_pagina))} `;
      $('#paginaAnterior').disabled = pagina <= 1;
      $('#paginaProxima').disabled = pagina * resultado.por_pagina >= resultado.total;
      vagasEmCache = vagas;
      const ativas = minhasCandidaturas.filter(c => Number(c.ID_Status_Candidatura) !== 7);
      idsVagasCandidatadas = new Set(ativas.map((c) => c.ID_Vagas));
      candidaturaPorVaga = new Map(ativas.map(c => [c.ID_Vagas, c]));
      favoritosIds = new Set(favoritos.map(f => f.ID_Vagas));
      listaVagasCarregada = true;

      renderizarVagas(vagas);
    } catch (erro) {
      if(geracao === geracaoBusca) container.innerHTML = `<p class="empty-state">${escapeHtml(erro.message)}</p>`;
    }
  }

  function faixaSalarialTexto(v) {
    if (v.SalarioConfidencial) return 'Salário confidencial';
    const brl = n => Number(n).toLocaleString('pt-BR', {style:'currency', currency:'BRL', maximumFractionDigits:0});
    if (v.SalarioMin && v.SalarioMax) return `${brl(v.SalarioMin)} a ${brl(v.SalarioMax)}`;
    if (v.SalarioMin) return `A partir de ${brl(v.SalarioMin)}`;
    if (v.SalarioMax) return `Até ${brl(v.SalarioMax)}`;
    return 'Salário a combinar';
  }

  // "hoje", "ontem" ou "há 3 dias" (vagas publicadas, candidaturas atualizadas).
  function haQuantoTempo(valor) {
    const data = TalentixFormato.paraData(valor);
    if (!data) return '';
    const dias = Math.floor((Date.now() - data.getTime()) / 86400000);
    if (dias <= 0) return 'hoje';
    if (dias === 1) return 'ontem';
    return `há ${dias} dias`;
  }
  function publicadaHa(v) {
    const quando = haQuantoTempo(v.PublicadaEm || v.CriadoEm);
    return quando ? `Publicada ${quando}` : '';
  }

  function habilidadesDaVaga(v) {
    return (v.habilidades || []).map(h => ({nome: h.Nome || h.NomeHabilidade, atende: Boolean(h.Atende)})).filter(h => h.nome);
  }

  function publicadaCurto(v) {
    const texto = publicadaHa(v);
    return texto.replace(/^Publicada /, '').replace(/^hoje$/, 'hoje');
  }

  // Compatibilidade explicada (protótipo): número, barra, o que já combina e o que falta no perfil.
  function compatibilidadeHtml(v) {
    const habilidades = habilidadesDaVaga(v);
    if (v.compatibilidade == null) {
      return habilidades.length ? `<section><h3>Habilidades pedidas</h3><ul class="tags">${habilidades.map(h => `<li class="tag">${escapeHtml(h.nome)}</li>`).join('')}</ul></section>` : '';
    }
    const valor = Math.max(0, Math.min(100, Number(v.compatibilidade)));
    const tem = habilidades.filter(h => h.atende), falta = habilidades.filter(h => !h.atende);
    return `<section class="fit" aria-label="Compatibilidade estimada"><div class="fit__n"><b>${valor}%</b><span>Compatibilidade estimada</span></div><div class="meter" aria-hidden="true"><span style="width:${valor}%"></span></div>
      ${tem.length ? `<h3 class="fit__t">Correspondem à vaga</h3><ul class="tags">${tem.map(h => `<li class="tag tag--ok">${UI.ic('check')}${escapeHtml(h.nome)}<span class="visually-hidden"> (você tem)</span></li>`).join('')}</ul>` : ''}
      ${falta.length ? `<h3 class="fit__t">Ainda não identificadas no seu perfil</h3><ul class="tags">${falta.map(h => `<li class="tag tag--falta">${escapeHtml(h.nome)}<span class="visually-hidden"> (ainda não está no seu perfil)</span></li>`).join('')}</ul>` : ''}
      ${!habilidades.length ? '<p class="meta">A empresa não informou as habilidades pedidas.</p>' : ''}
      <p class="meta fit__nota">Como estimamos: comparamos as habilidades e o nível pedidos na vaga com o seu perfil. É uma orientação, não uma garantia nem uma decisão. Quem decide é a empresa.${falta.length ? ' Se você já tem alguma das que faltam, adicione na aba Meu perfil.' : ''}</p></section>`;
  }

  const salvarVagaBotao = (v, comTexto) => {
    const salva = favoritosIds.has(v.ID_Vagas);
    return `<button type="button" class="${comTexto ? 'btn btn-secondary' : 'ebtn save'}" data-favoritar="${escapeHtml(v.ID_Vagas)}" aria-pressed="${salva}"${comTexto ? '' : ` aria-label="${salva ? 'Remover dos salvos' : 'Salvar vaga'}: ${escapeHtml(v.Titulo)}"`}>${UI.ic('bookmark')}${comTexto ? (salva ? 'Vaga salva' : 'Salvar vaga') : ''}</button>`;
  };

  function renderizarVagas(vagas) {
    const container = $('#listaVagas');
    if (vagas.length === 0) {
      container.innerHTML = `<div class="card empty empty--c">${UI.ic('search')}<p><b>Nenhuma vaga encontrada com esses filtros.</b> Tente remover algum filtro ou buscar por outra palavra.</p></div>`;
      $('#vagaDetalhe').innerHTML = '';
      return;
    }
    // No computador uma vaga fica sempre aberta ao lado (a primeira, se nenhuma foi escolhida).
    if (LADO_A_LADO.matches && !vagas.some(v => v.ID_Vagas === vagaSelecionada)) vagaSelecionada = vagas[0].ID_Vagas;
    container.innerHTML = vagas.map((v) => {
      const candidatura = candidaturaPorVaga.get(v.ID_Vagas);
      const local = [v.Localizacao, v.Modalidade, v.TipoContrato || v.Nivel].filter(Boolean).map(escapeHtml).join(' · ');
      const sinal = candidatura
        ? UI.selo(candidatura.ID_Status_Candidatura, candidatura.StatusDescricao)
        : v.compatibilidade != null ? `<span class="match">${UI.ic('target')}<b>${Math.round(Number(v.compatibilidade))}%</b> compatível</span>` : '';
      return `<div class="job" data-vaga-cartao="${escapeHtml(v.ID_Vagas)}"${LADO_A_LADO.matches && v.ID_Vagas === vagaSelecionada ? ' aria-current="true"' : ''}>${UI.logo(v.NomeEmpresa, v.LogoEmpresa)}<div class="job__m"><h2 class="job__t"><button type="button" class="job__lnk" data-ver-vaga="${escapeHtml(v.ID_Vagas)}">${escapeHtml(v.Titulo)}</button></h2><p class="job__e">${escapeHtml(v.NomeEmpresa || '')}</p>${local ? `<p class="job__x">${local}</p>` : ''}<p class="job__x">${escapeHtml(faixaSalarialTexto(v))}</p><div class="job__b">${sinal}<span class="meta">${escapeHtml(publicadaCurto(v))}</span></div></div>${salvarVagaBotao(v)}</div>`;
    }).join('');
    if (LADO_A_LADO.matches) abrirDetalheVaga(vagaSelecionada, false);
  }

  $('#formFiltroVagas')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('#fvSalarioMin').value && $('#fvSalarioMax').value && Number($('#fvSalarioMin').value)>Number($('#fvSalarioMax').value)) {mostrarToast('Revise a faixa salarial.', 'error'); return;}
    const filtros = filtrosAtuais(); carregarVagas(filtros);
    api('/buscas-historico',{method:'POST',body:JSON.stringify(filtros)}).then(carregarBuscas).catch(e => mostrarToast(e.message,'error'));
  });
  $('#paginaAnterior').addEventListener('click', () => carregarVagas(null,paginaBusca-1));
  $('#paginaProxima').addEventListener('click', () => carregarVagas(null,paginaBusca+1));
  let autocompleteTimer;
  $('#fvTitulo').addEventListener('input', () => {
    clearTimeout(autocompleteTimer);
    const term = $('#fvTitulo').value.trim();
    if (term.length<2) {$('#cargosSugeridos').replaceChildren(); return;}
    autocompleteTimer=setTimeout(async () => {
      try {const rows=await api(`/vagas/autocomplete?q=${encodeURIComponent(term)}`); if($('#fvTitulo').value.trim()===term) $('#cargosSugeridos').innerHTML=rows.map(r=>`<option value="${escapeHtml(r.Titulo)}"></option>`).join('');} catch {$('#cargosSugeridos').replaceChildren();}
    },300);
  });
  let buscasSalvas = [], historicoBuscas = [];
  async function carregarBuscas() {
    [buscasSalvas,historicoBuscas] = await Promise.all([api('/buscas'),api('/buscas-historico')]);
    $('#buscasSalvas').innerHTML = buscasSalvas.map(b=>`<div class="list-item"><p>${escapeHtml(b.Nome)} · Alertas ${b.Ativa ? 'ativos':'desativados'}</p><button type="button" class="btn btn-secondary" data-usar-busca="${escapeHtml(b.ID_Busca)}">Usar busca</button><button type="button" class="btn btn-secondary" data-alerta-busca="${escapeHtml(b.ID_Busca)}">${b.Ativa ? 'Pausar':'Ativar'} alertas</button><button type="button" class="btn-danger-ghost" data-excluir-busca="${escapeHtml(b.ID_Busca)}">Excluir busca</button></div>`).join('') || '<p>Nenhuma busca salva.</p>';
    $('#historicoBuscas').innerHTML=historicoBuscas.map((b,i)=>`<button type="button" class="btn btn-secondary" data-historico="${i}">${escapeHtml(b.Filtros.cargo || b.Filtros.palavra_chave || 'Todas as vagas')} · ${escapeHtml(TalentixFormato.dataHora(b.CriadoEm))}</button>`).join('') || '<p>Nenhuma pesquisa registrada.</p>';
  }
  function usarFiltros(f) {for (const [key,id] of Object.entries(camposBusca)) $('#'+id).value = f[key] ?? (key==='ordenar' ? 'relevancia':''); carregarVagas();}
  $('#formSalvarBusca').addEventListener('submit', async e=> {
    e.preventDefault(); try {await api('/buscas',{method:'POST',body:JSON.stringify({nome:$('#nomeBusca').value.trim(),filtros:filtrosAtuais(),ativa:$('#alertaBusca').checked})}); await carregarBuscas(); mostrarToast('Busca salva. Alertas ativos aparecem nas notificações.');} catch(error) {mostrarToast(error.message,'error');}
  });
  $('#buscasSalvas').addEventListener('click',async e=> {
    const id=e.target.dataset.usarBusca || e.target.dataset.alertaBusca || e.target.dataset.excluirBusca; if(!id)return;
    const b=buscasSalvas.find(b=>b.ID_Busca===id);
    try {if(e.target.dataset.usarBusca) usarFiltros(b.Filtros); else if(e.target.dataset.excluirBusca) await api(`/buscas/${id}`,{method:'DELETE'}); else await api(`/buscas/${id}`,{method:'PUT',body:JSON.stringify({nome:b.Nome,filtros:b.Filtros,ativa:!b.Ativa})}); await carregarBuscas();} catch(error) {mostrarToast(error.message,'error');}
  });
  $('#historicoBuscas').addEventListener('click',e=> {if(e.target.dataset.historico)usarFiltros(historicoBuscas[Number(e.target.dataset.historico)].Filtros);});
  document.addEventListener('perfil:pronto',()=> {
    carregarBuscas().catch(e=>mostrarToast(e.message,'error'));
    if(Object.keys(camposBusca).some(key=>queryInicial.has(key)) || queryInicial.has('vaga')) {
      document.querySelector('[data-tab="vagas"]').click();
      if(queryInicial.has('vaga')) api(`/vagas/${encodeURIComponent(queryInicial.get('vaga'))}`).then(v=>{vagasEmCache.push(v); abrirDetalheVaga(v.ID_Vagas);}).catch(e=>mostrarToast(e.message,'error'));
    }
  });

  async function acoesSecundariasVaga(alvo) {
    if (alvo.dataset.compartilhar) {
      const url = new URL(location.href); url.search = new URLSearchParams({vaga:alvo.dataset.compartilhar}).toString();
      try {if(navigator.share) await navigator.share({title:'Vaga no Talentix',url:url.href}); else {await navigator.clipboard.writeText(url.href); mostrarToast('Link da vaga copiado.');}} catch(error) {if(error.name!=='AbortError')mostrarToast('Não foi possível copiar. Use o endereço da página.','error');}
    }
    if (alvo.dataset.favoritar) {
      const id = alvo.dataset.favoritar, salva = favoritosIds.has(id);
      try {
        if (salva) await api(`/favoritos/${encodeURIComponent(id)}`, {method:'DELETE'});
        else await api('/favoritos', {method:'POST',body:JSON.stringify({id_vaga:id})});
        if (salva) favoritosIds.delete(id); else favoritosIds.add(id);
        mostrarToast(salva ? 'Vaga removida das salvas.' : 'Vaga salva. Ela aparece em Desenvolvimento, em Vagas favoritas.');
        if (listaVagasCarregada) renderizarVagas(vagasEmCache);
        if (modalVaga.open) abrirDetalheVaga(id);
      } catch(error) { mostrarToast(error.message,'error'); }
    }
  }

  // Clique no cartão inteiro abre a vaga; o botão de salvar só salva.
  $('#listaVagas')?.addEventListener('click', async (e) => {
    const salvar = e.target.closest('[data-favoritar]');
    if (salvar) { await acoesSecundariasVaga(salvar); return; }
    const cartao = e.target.closest('[data-vaga-cartao]');
    if (cartao) abrirDetalheVaga(cartao.dataset.vagaCartao);
  });
  $('#vagaDetalhe')?.addEventListener('click', async (e) => {
    const alvo = e.target.closest('button');
    if (!alvo) return;
    if (alvo.hasAttribute('data-acompanhar-vaga')) { acompanharCandidaturaDaVaga(); return; }
    await acoesSecundariasVaga(alvo);
    if (alvo.dataset.candidatar) await candidatarSe(alvo.dataset.candidatar, alvo);
  });
  // Ao mudar de largura (girar o tablet, redimensionar), a lista se arruma de novo.
  LADO_A_LADO.addEventListener('change', () => {
    if (LADO_A_LADO.matches && modalVaga.open) fecharModalVaga();
    if (listaVagasCarregada) renderizarVagas(vagasEmCache);
  });

  async function candidatarSe(idVaga) {
    try {
      const curriculos = await api(`/candidatos/${idCandidato}/curriculos`);
      if (!curriculos.length) {
        mostrarToast('Envie um currículo na seção Currículo e experiências do seu Perfil antes de se candidatar.', 'error');
        document.querySelector('[data-tab="perfil"]').click();
        fecharModalVaga();
        $('#secaoCurriculos')?.scrollIntoView({behavior:'smooth',block:'start'});
        $('#cvTitulo')?.focus({preventScroll:true});
        return;
      }
      $('#candidaturaVaga').value = idVaga;
      $('#candidaturaCarta').value = '';
      await carregarPerguntasTriagem(idVaga);
      $('#candidaturaCurriculo').innerHTML = curriculos.map(c => `<option value="${escapeHtml(c.ArquivoUrl)}" ${c.Principal ? 'selected' : ''}>${escapeHtml(c.Titulo)} · versão ${Number(c.Versao || 1)}${c.Principal ? ' (principal)' : ''}</option>`).join('');
      fecharModalVaga();
      $('#modalCandidatura').showModal();
    } catch (error) { mostrarToast(error.message, 'error'); }
  }

  // Perguntas de triagem definidas pela empresa para a vaga (sim/não ou resposta curta).
  let perguntasTriagem = [];
  async function carregarPerguntasTriagem(idVaga) {
    perguntasTriagem = await api(`/vagas/${encodeURIComponent(idVaga)}/perguntas`).catch(() => []);
    $('#candidaturaPerguntas').innerHTML = perguntasTriagem.length ? `<fieldset class="triage-questions"><legend>Perguntas da empresa</legend>${perguntasTriagem.map((p, i) => {
      const obrigatoria = Boolean(p.Obrigatoria);
      const rotulo = `${escapeHtml(p.Pergunta)}${obrigatoria ? '' : ' <span class="hint">(opcional)</span>'}`;
      if (p.Tipo === 'sim_nao') return `<fieldset class="triage-question"><legend>${rotulo}</legend><label><input type="radio" name="triagem${i}" value="Sim" ${obrigatoria ? 'required' : ''}> Sim</label><label><input type="radio" name="triagem${i}" value="Não"> Não</label></fieldset>`;
      return `<div class="field triage-question"><label for="triagem${i}">${rotulo}</label><input id="triagem${i}" maxlength="1000" ${obrigatoria ? 'required' : ''}></div>`;
    }).join('')}</fieldset>` : '';
  }
  function respostasTriagem() {
    return perguntasTriagem.map((p, i) => {
      const resposta = p.Tipo === 'sim_nao' ? document.querySelector(`input[name="triagem${i}"]:checked`)?.value : $('#triagem' + i)?.value.trim();
      return resposta ? {id_pergunta: p.ID_Pergunta, resposta} : null;
    }).filter(Boolean);
  }

  $('#fecharCandidatura').addEventListener('click', () => $('#modalCandidatura').close());
  $('#formCandidatura').addEventListener('submit', async event => {
    event.preventDefault(); const button = event.submitter; button.disabled = true;
    try {
      const idVaga = $('#candidaturaVaga').value;
      await api('/candidaturas', {method:'POST', body:JSON.stringify({id_vaga:idVaga, curriculo_url:$('#candidaturaCurriculo').value, carta_apresentacao:$('#candidaturaCarta').value.trim() || null, respostas:respostasTriagem()})});
      idsVagasCandidatadas.add(idVaga); await carregarVagas(null, paginaBusca);
      $('#modalCandidatura').close(); mostrarToast('Candidatura enviada com o currículo selecionado.');
    } catch (error) { mostrarToast(error.message, 'error'); } finally { button.disabled = false; }
  });

  /* ---------- Modal de detalhe da vaga ---------- */

  const modalVaga = $('#modalVaga');
  function detalheVagaHtml(vaga, idTitulo) {
    const candidatura = candidaturaPorVaga.get(vaga.ID_Vagas);
    const empresa = vaga.NomeEmpresa || '';
    const sobreEmpresa = [vaga.SetorEmpresa, vaga.PorteEmpresa].filter(Boolean).map(escapeHtml).join(' · ');
    const fatos = [
      ['pin', vaga.Localizacao], ['briefcase', vaga.Modalidade], ['file', [vaga.TipoContrato, vaga.Nivel].filter(Boolean).join(' · ')],
      ['money', faixaSalarialTexto(vaga)], ['clock', publicadaHa(vaga)], ['tag', vaga.AreaProfissional],
    ].filter(([, texto]) => texto);
    const acoes = candidatura
      ? `${UI.selo(candidatura.ID_Status_Candidatura, candidatura.StatusDescricao)}<button type="button" class="btn btn-s" data-acompanhar-vaga>Acompanhar candidatura</button>`
      : `<button type="button" class="btn btn-primary" data-candidatar="${escapeHtml(vaga.ID_Vagas)}">Candidate-se à vaga</button>`;
    return `<div class="detail__h">
        ${empresa ? `<div class="row">${UI.logo(empresa, vaga.LogoEmpresa)}<div><b>${escapeHtml(empresa)}</b>${sobreEmpresa ? `<div class="meta">${sobreEmpresa}</div>` : ''}</div></div>` : ''}
        <h2 id="${idTitulo}" tabindex="-1">${escapeHtml(vaga.Titulo)}</h2>
        <div class="facts">${fatos.map(([icone, texto]) => `<span>${UI.ic(icone)}${escapeHtml(texto)}</span>`).join('')}</div>
        <div class="btn-row detail__acoes">${acoes}${salvarVagaBotao(vaga, true)}<button type="button" class="btn btn-t" data-compartilhar="${escapeHtml(vaga.ID_Vagas)}">${UI.ic('link')}Compartilhar</button></div>
      </div>
      <div class="detail__b">
        ${compatibilidadeHtml(vaga)}
        <section><h3>Sobre a vaga</h3><p class="job-detail__descricao">${escapeHtml(vaga.Descricao || 'A empresa não incluiu uma descrição.')}</p></section>
        ${empresa && vaga.DescricaoEmpresa ? `<section><h3>Sobre a empresa</h3><div class="row">${UI.logo(empresa, vaga.LogoEmpresa, true)}<div><b>${escapeHtml(empresa)}</b>${vaga.SetorEmpresa ? `<div class="meta">${escapeHtml(vaga.SetorEmpresa)}</div>` : ''}</div></div><p class="meta detail__empresa">${escapeHtml(vaga.DescricaoEmpresa)}</p></section>` : ''}
      </div>`;
  }
  // Computador: o detalhe fica ao lado da lista. Tablet e celular: abre por cima (#modalVaga).
  function abrirDetalheVaga(idVaga, focar = true) {
    const vaga = vagasEmCache.find((v) => v.ID_Vagas === idVaga);
    if (!vaga) return;
    vagaSelecionada = idVaga;
    if (LADO_A_LADO.matches) {
      document.querySelectorAll('#listaVagas .job').forEach(cartao => {
        if (cartao.dataset.vagaCartao === idVaga) cartao.setAttribute('aria-current', 'true'); else cartao.removeAttribute('aria-current');
      });
      $('#modalVagaConteudo').innerHTML = '';
      $('#vagaDetalhe').innerHTML = `<article class="card detail" aria-labelledby="vagaDetalheTitulo">${detalheVagaHtml(vaga, 'vagaDetalheTitulo')}</article>`;
      if (focar) $('#vagaDetalheTitulo').focus?.();
      return;
    }
    $('#vagaDetalhe').innerHTML = '';
    $('#modalVagaConteudo').innerHTML = `<div class="detail detail--modal">${detalheVagaHtml(vaga, 'modalVagaTitulo')}</div>`;
    modalVaga.showModal();
  }

  // Da vaga para a candidatura dela em "Minhas candidaturas", já selecionada.
  function acompanharCandidaturaDaVaga() {
    const candidatura = candidaturaPorVaga.get(vagaSelecionada);
    if (candidatura) candidaturaSelecionada = candidatura.ID_Candidaturas;
    document.querySelector('.nav-item[data-tab="candidaturas"]')?.click();
  }

  function fecharModalVaga() {
    modalVaga.close();
  }

  $('#fecharModalVaga')?.addEventListener('click', fecharModalVaga);
  modalVaga?.addEventListener('click', (e) => { if (e.target === modalVaga) fecharModalVaga(); });
  $('#modalVagaConteudo')?.addEventListener('click', async (e) => {
    const alvo = e.target.closest('button');
    if (!alvo) return;
    if (alvo.hasAttribute('data-acompanhar-vaga')) { fecharModalVaga(); acompanharCandidaturaDaVaga(); return; }
    await acoesSecundariasVaga(alvo);
    if (alvo.dataset.candidatar) await candidatarSe(alvo.dataset.candidatar, alvo);
  });

  /* ============================================================
     MINHAS CANDIDATURAS
     ============================================================ */

  // Minhas candidaturas no visual do protótipo: lista à esquerda e detalhe à direita a partir
  // de 1024 px (abaixo disso o detalhe abre por cima, em #modalAcompanhamento).
  // Tudo vem da API: /candidaturas, /candidaturas/{id}, /agenda e a timeline da comunicação.
  const STATUS_ENTREVISTA = {1:'Agendada',2:'Realizada',3:'Reagendada',4:'Cancelada',5:'Não compareceu'};
  const TIPO_ENTREVISTA = {Online:'Entrevista online', Presencial:'Entrevista presencial', Telefone:'Entrevista por telefone'};
  let grupoCandidaturas = '';
  let candidaturasEmCache = [];
  let proximaEntrevistaPorCandidatura = new Map();
  let candidaturaSelecionada = '';
  let geracaoDetalheCandidatura = 0;

  // Data da entrevista no fuso dela (a API manda DataHoraUtc e Fuso; as antigas só DataHora).
  function dataEntrevista(en) {
    return en.DataHoraUtc ? TalentixFormato.paraData(en.DataHoraUtc) : TalentixFormato.paraData(en.DataHora);
  }
  function formatarEntrevista(en, opcoes, somarMinutos = 0) {
    const data = dataEntrevista(en);
    if (!data) return '';
    try { return new Intl.DateTimeFormat('pt-BR', {...opcoes, timeZone: en.Fuso || 'America/Sao_Paulo'}).format(new Date(data.getTime() + somarMinutos * 60000)); }
    catch { return ''; }
  }
  const horaEntrevista = (en, somar = 0) => formatarEntrevista(en, {hour:'2-digit', minute:'2-digit'}, somar).replace(':', 'h');
  const diaHoraCurto = (en) => `${formatarEntrevista(en, {day:'2-digit', month:'short'}).replace(' de ', ' ').replace('.', '')}, ${horaEntrevista(en)}`;
  // Marcada (1) ou reagendada (3) e ainda não terminou.
  function entrevistaFutura(en) {
    const data = dataEntrevista(en);
    return [1, 3].includes(Number(en.ID_Status_Entrevista)) && data && data.getTime() + (Number(en.DuracaoMin) || 30) * 60000 >= Date.now();
  }
  function proximaDe(entrevistas) {
    return entrevistas.filter(entrevistaFutura).sort((a, b) => dataEntrevista(a) - dataEntrevista(b))[0] || null;
  }

  // Linha do tempo dos status, com a data de cada passo (histórico da migration 010).
  function linhaDoTempoCandidatura(status, historico = []) {
    const dataDoPasso = (id) => {
      const registro = [...historico].reverse().find(h => Number(h.ID_Status_Candidatura) === id);
      return registro ? TalentixFormato.diaMesCurto(registro.CriadoEm) : '';
    };
    const passos = [[1,'Candidatura enviada'],[2,'Em análise'],[3,'Triagem'],[4,'Entrevista']];
    const itens = [];
    if (status <= 4) {
      passos.forEach(([id, nome]) => itens.push([nome, dataDoPasso(id), id < status ? 'ok' : id === status ? 'now' : 'fut']));
      itens.push(['Resultado', '', 'fut']);
    } else {
      // Encerrada: mostra os passos pelos quais passou e o resultado.
      passos.forEach(([id, nome]) => { const data = dataDoPasso(id); if (data || id === 1) itens.push([nome, data, 'ok']); });
      itens.push([status === 7 ? 'Cancelada por você' : statusCandidaturaMap[status] || 'Resultado', dataDoPasso(status), status === 5 ? 'ok' : 'fim']);
    }
    const leitor = {ok:' (concluída)', now:' (etapa atual)', fut:'', fim:''};
    return `<ol class="tl" aria-label="Andamento da candidatura">${itens.map(([nome, data, estado]) => `<li class="${estado}"${estado === 'now' ? ' aria-current="step"' : ''}><span class="pt" aria-hidden="true">${estado === 'ok' ? UI.ic('check') : ''}</span><b>${escapeHtml(nome)}</b>${data ? `<span class="tl__data">${escapeHtml(data)}</span>` : estado === 'fut' ? '<span>Próxima etapa</span>' : ''}<span class="sr">${leitor[estado]}</span></li>`).join('')}</ol>`;
  }

  // Etapas que a empresa definiu para este processo (Etapas_Processo).
  function etapasDoProcessoHtml(etapas) {
    if (!etapas.length) return '';
    const estado = {1:'fut', 2:'now', 3:'ok', 4:'fim'};
    const nomeStatus = {1:'Pendente', 2:'Em andamento', 3:'Concluída', 4:'Cancelada'};
    return `<section><h3>Etapas do processo</h3><ol class="tl">${etapas.map(e => {
      const classe = estado[e.ID_Status_Etapa] || 'fut';
      const data = TalentixFormato.diaMesCurto(Number(e.ID_Status_Etapa) === 3 ? e.FimEm : e.InicioEm);
      return `<li class="${classe}"><span class="pt" aria-hidden="true">${classe === 'ok' ? UI.ic('check') : ''}</span><b>${escapeHtml(e.Nome)}</b><span>${escapeHtml([nomeStatus[e.ID_Status_Etapa], data].filter(Boolean).join(' · '))}</span></li>`;
    }).join('')}</ol></section>`;
  }

  function entrevistaDestaqueHtml(en, tituloVaga) {
    const dia = formatarEntrevista(en, {weekday:'long', day:'numeric', month:'long'});
    const fim = en.DuracaoMin ? ` às ${horaEntrevista(en, Number(en.DuracaoMin))}` : '';
    const fuso = en.Fuso && en.Fuso !== 'America/Sao_Paulo' ? `Fuso ${en.Fuso}` : 'Horário de Brasília';
    return `<section class="box box--hl" aria-labelledby="entrevistaDestaque"><div class="row row--topo">${UI.ic('calendar')}<div class="box__corpo">
      <h3 id="entrevistaDestaque">${escapeHtml(TIPO_ENTREVISTA[en.Tipo] || 'Entrevista')}${Number(en.ID_Status_Entrevista) === 3 ? ' (reagendada)' : ''}</h3>
      <p>${escapeHtml(dia)}, ${escapeHtml(horaEntrevista(en))}${escapeHtml(fim)}</p>
      <p class="meta">${escapeHtml(fuso)}.${en.LocalOuLink ? ` Local ou link: ${escapeHtml(en.LocalOuLink)}` : ''}</p>
      <div class="btn-row">${TalentixAgenda.botao(en, tituloVaga, 'btn btn-o btn-sm')}<a class="btn btn-t btn-sm" href="central.html?aba=agenda">Ver na agenda</a></div>
    </div></div></section>`;
  }

  function outrasEntrevistasHtml(entrevistas, destaque) {
    const outras = entrevistas.filter(en => en !== destaque);
    if (!outras.length) return '';
    return `<section><h3>${destaque ? 'Outras entrevistas' : 'Entrevistas'}</h3><ul class="entrevistas-lista">${outras.map(en => `<li><b>${escapeHtml(STATUS_ENTREVISTA[en.ID_Status_Entrevista] || 'Entrevista')}</b> · ${escapeHtml(diaHoraCurto(en))}${en.LocalOuLink ? `<span class="meta">${escapeHtml(en.LocalOuLink)}</span>` : ''}</li>`).join('')}</ul></section>`;
  }

  function curriculoEnviadoHtml(c) {
    if (!c.CurriculoUrl) return '<section><h3>Currículo enviado</h3><p class="meta">Nenhum currículo anexado a esta candidatura.</p></section>';
    const tipo = /pdf/i.test(c.CurriculoTipoMime || c.CurriculoUrl) ? 'PDF' : 'DOC';
    const tamanho = Number(c.CurriculoTamanhoBytes) ? ` · ${Math.max(1, Math.round(Number(c.CurriculoTamanhoBytes) / 1024))} KB` : '';
    return `<section><h3>Currículo enviado</h3><div class="doc"><span class="doc__ic" aria-hidden="true">${tipo}</span><div class="item__m"><p class="item__t">Currículo anexado à candidatura</p><p class="meta">Enviado em ${escapeHtml(TalentixFormato.diaMesCurto(c.CriadaEm))}${tamanho}</p></div><a class="btn btn-t btn-sm" href="${escapeHtml(Talentix.safeUrl(c.CurriculoUrl))}" target="_blank" rel="noopener">Visualizar</a></div></section>`;
  }

  function mensagensHtml(c, linha) {
    const mensagens = (linha || []).filter(i => i.tipo === 'mensagem');
    const ultima = mensagens[mensagens.length - 1];
    const botao = (texto) => `<button type="button" class="btn btn-t btn-sm" data-empresa-mensagem="${escapeHtml(c.ID_Usuario_Empresa)}" data-contexto="${escapeHtml(c.ID_Candidaturas)}">${texto}</button>`;
    if (!ultima) return `<section><h3>Mensagens</h3><p class="meta">Nenhuma mensagem sobre esta candidatura ainda.</p>${botao('Enviar mensagem')}</section>`;
    const quem = ultima.remetente === sessao?.id_usuario ? 'Você' : (c.NomeEmpresa || 'Empresa');
    return `<section><h3>Mensagens</h3><p class="meta">${escapeHtml(quem)} · ${escapeHtml(TalentixFormato.dataHora(ultima.data))}</p><p class="mensagem-ultima">${escapeHtml(ultima.texto || '')}</p>${botao('Abrir conversa')}</section>`;
  }

  // Histórico do processo (lote 5): mensagens, entrevistas, anexos e e-mails da candidatura, em ordem.
  function historicoProcessoHtml(linha) {
    const tipos = {candidatura:['Candidatura','send'], mensagem:['Mensagem','chat'], entrevista:['Entrevista','calendar'], anexo:['Anexo','clip'], email:['E-mail','mail']};
    if (!linha) return '<section class="historico-processo"><h3>Histórico do processo</h3><p class="meta">Não foi possível carregar o histórico agora. Os dados acima continuam valendo.</p></section>';
    return `<section class="historico-processo"><h3>Histórico do processo</h3>${linha.length ? `<ol class="tl historico-processo__lista">${linha.map(i => {
      const [nome, icone] = tipos[i.tipo] || [i.tipo, 'info'];
      return `<li class="evento"><span class="pt" aria-hidden="true">${UI.ic(icone)}</span><b>${escapeHtml(nome)}</b><span><time>${escapeHtml(TalentixFormato.dataHora(i.data))}</time></span>${i.texto ? `<p>${escapeHtml(i.texto)}</p>` : ''}</li>`;
    }).join('')}</ol>` : '<p class="meta">Nada registrado ainda.</p>'}</section>`;
  }

  function detalheCandidaturaHtml(c, d, linha, idTitulo) {
    const status = Number(c.ID_Status_Candidatura);
    const local = [c.LocalizacaoVaga, c.ModalidadeVaga].filter(Boolean).map(escapeHtml).join(' · ');
    const entrevistas = d.entrevistas || [];
    const destaque = status <= 4 ? proximaDe(entrevistas) : null;
    return `<div class="detail__h">
        <div class="row">${UI.logo(c.NomeEmpresa, c.LogoEmpresa)}<div><b>${escapeHtml(c.NomeEmpresa || '')}</b>${local ? `<div class="meta">${local}</div>` : ''}</div></div>
        <h2 id="${idTitulo}" tabindex="-1">${escapeHtml(c.TituloVaga)}</h2>
        <div class="facts">${UI.selo(status, statusCandidaturaMap[status])}<span>${UI.ic('clock')}Candidatura em ${escapeHtml(TalentixFormato.diaMesCurto(c.CriadaEm))}</span><span>Atualizada ${escapeHtml(haQuantoTempo(c.AtualizadaEm || c.CriadaEm))}</span></div>
        <div class="btn-row detail__acoes"><button type="button" class="btn btn-s" data-empresa-mensagem="${escapeHtml(c.ID_Usuario_Empresa)}" data-contexto="${escapeHtml(c.ID_Candidaturas)}">${UI.ic('chat')}Abrir conversa</button><button type="button" class="btn btn-o" data-abrir-vaga="${escapeHtml(c.ID_Vagas)}">Ver vaga</button></div>
      </div>
      <div class="detail__b">
        ${destaque ? entrevistaDestaqueHtml(destaque, c.TituloVaga) : ''}
        <section><h3>Linha do tempo</h3>${linhaDoTempoCandidatura(status, d.historico_status || c.historico_status)}</section>
        ${etapasDoProcessoHtml(d.etapas || [])}
        ${outrasEntrevistasHtml(entrevistas, destaque)}
        ${curriculoEnviadoHtml(c)}
        ${(d.respostas || []).length ? `<section><h3>Suas respostas à triagem</h3>${d.respostas.map(r => `<p class="resposta-triagem"><b>${escapeHtml(r.Pergunta)}</b><br>${escapeHtml(r.Resposta)}</p>`).join('')}</section>` : ''}
        ${mensagensHtml(c, linha)}
        ${historicoProcessoHtml(linha)}
        <section><h3>Ações</h3>
          <p class="meta">Peça uma análise de compatibilidade entre seu perfil e esta vaga. O resultado aparece em Desenvolvimento.</p>
          <div class="btn-row"><button type="button" class="btn btn-o btn-sm" data-solicitar-analise="${escapeHtml(c.ID_Vagas)}" data-candidatura="${escapeHtml(c.ID_Candidaturas)}">Analisar compatibilidade</button></div>
          ${status <= 4 ? `<p class="meta acao-cancelar">Se não quiser mais participar, você pode cancelar. A empresa será avisada.</p><button type="button" class="btn btn-d" data-cancelar-candidatura="${escapeHtml(c.ID_Candidaturas)}" data-titulo="${escapeHtml(c.TituloVaga)}">Cancelar candidatura</button>` : ''}
        </section>
      </div>`;
  }

  function itemCandidaturaHtml(c) {
    const status = Number(c.ID_Status_Candidatura);
    const prox = status <= 4 ? proximaEntrevistaPorCandidatura.get(c.ID_Candidaturas) : null;
    const selecionada = LADO_A_LADO.matches && c.ID_Candidaturas === candidaturaSelecionada;
    return `<button type="button" class="app-i" data-acompanhar="${escapeHtml(c.ID_Candidaturas)}"${selecionada ? ' aria-current="true"' : ''}>${UI.logo(c.NomeEmpresa, c.LogoEmpresa)}<span class="app-i__m"><b class="app-i__t">${escapeHtml(c.TituloVaga)}</b><span class="meta">${escapeHtml(c.NomeEmpresa || '')} · candidatura em ${escapeHtml(TalentixFormato.diaMesCurto(c.CriadaEm))}</span></span><span class="app-i__r">${UI.selo(status, statusCandidaturaMap[status])}${prox ? `<span class="nexta">${UI.ic('calendar')}Entrevista em ${escapeHtml(diaHoraCurto(prox))}</span>` : `<span class="meta">Atualizada ${escapeHtml(haQuantoTempo(c.AtualizadaEm || c.CriadaEm))}</span>`}</span></button>`;
  }

  $('#gruposCandidaturas')?.addEventListener('click', event => {
    const b = event.target.closest('[data-grupo]'); if (!b) return;
    grupoCandidaturas = b.dataset.grupo; candidaturaSelecionada = ''; renderizarCandidaturas();
  });

  async function carregarCandidaturas() {
    const container = $('#listaCandidaturas');
    if (!candidaturasEmCache.length) container.innerHTML = '<p class="empty-state">Carregando suas candidaturas…</p>';
    try {
      const [candidaturas, agenda] = await Promise.all([
        api(`/candidaturas?id_candidato=${idCandidato}`),
        api('/agenda').catch(() => []), // sem a agenda, a lista só não mostra a próxima entrevista
      ]);
      candidaturasEmCache = candidaturas;
      proximaEntrevistaPorCandidatura = new Map();
      for (const c of candidaturas) {
        const prox = proximaDe(agenda.filter(en => en.ID_Candidaturas === c.ID_Candidaturas));
        if (prox) proximaEntrevistaPorCandidatura.set(c.ID_Candidaturas, prox);
      }
      renderizarCandidaturas();
    } catch (erro) {
      container.innerHTML = `<p class="empty-state">${escapeHtml(erro.message)}</p>`;
    }
  }

  function renderizarCandidaturas() {
    const container = $('#listaCandidaturas');
    const split = $('#candidaturasSplit');
    const candidaturas = candidaturasEmCache;
    split.classList.toggle('split--vazio', !candidaturas.length);
    if (!candidaturas.length) {
      $('#gruposCandidaturas').innerHTML = '';
      $('#candidaturaDetalhe').innerHTML = '';
      container.innerHTML = `<div class="card"><div class="empty empty--c">${UI.ic('lista')}<p><b>Você ainda não se candidatou a nenhuma vaga.</b></p><p>Quando você se candidatar, cada etapa do processo aparece aqui.</p><button type="button" class="btn btn-p" data-ir-vagas>Encontrar vagas</button></div></div>`;
      return;
    }
    // Abas do protótipo: em andamento (até a etapa de entrevista) e encerradas.
    const ativa = c => Number(c.ID_Status_Candidatura) <= 4;
    const qtdAtivas = candidaturas.filter(ativa).length;
    const selecionada = candidaturas.find(c => c.ID_Candidaturas === candidaturaSelecionada);
    if (selecionada) grupoCandidaturas = ativa(selecionada) ? 'andamento' : 'encerradas';
    if (!grupoCandidaturas) grupoCandidaturas = qtdAtivas ? 'andamento' : 'encerradas';
    $('#gruposCandidaturas').innerHTML = [['andamento', 'Em andamento', qtdAtivas], ['encerradas', 'Encerradas', candidaturas.length - qtdAtivas]]
      .map(([id, nome, n]) => `<button type="button" class="segmentos__item" data-grupo="${id}"${id === grupoCandidaturas ? ' aria-current="page"' : ''}>${nome} <span class="segmentos__conta">${n}</span></button>`).join('');
    const visiveis = candidaturas.filter(c => (grupoCandidaturas === 'andamento') === ativa(c));
    if (!visiveis.some(c => c.ID_Candidaturas === candidaturaSelecionada)) candidaturaSelecionada = visiveis[0]?.ID_Candidaturas || '';
    container.innerHTML = visiveis.length
      ? visiveis.map(itemCandidaturaHtml).join('')
      : `<div class="card"><div class="empty empty--c">${UI.ic('archive')}<p>${grupoCandidaturas === 'andamento' ? 'Nenhuma candidatura em andamento.' : 'Nenhuma candidatura encerrada.'}</p></div></div>`;
    if (LADO_A_LADO.matches && candidaturaSelecionada) abrirDetalheCandidatura(candidaturaSelecionada, false);
    else if (!candidaturaSelecionada) $('#candidaturaDetalhe').innerHTML = `<div class="card detail"><div class="empty empty--c">${UI.ic('lista')}<p>Selecione uma candidatura para ver a linha do tempo, a entrevista e as mensagens.</p></div></div>`;
  }

  // Computador: o detalhe fica ao lado da lista. Tablet e celular: abre por cima (#modalAcompanhamento).
  async function abrirDetalheCandidatura(id, focar = true) {
    const c = candidaturasEmCache.find(x => x.ID_Candidaturas === id);
    if (!c) return;
    candidaturaSelecionada = id;
    const geracao = ++geracaoDetalheCandidatura;
    const aoLado = LADO_A_LADO.matches;
    document.querySelectorAll('#listaCandidaturas .app-i').forEach(item => {
      if (aoLado && item.dataset.acompanhar === id) item.setAttribute('aria-current', 'true'); else item.removeAttribute('aria-current');
    });
    const alvo = aoLado ? $('#candidaturaDetalhe') : $('#acompanhamentoConteudo');
    const idTitulo = aoLado ? 'candidaturaDetalheTitulo' : 'modalAcompanhamentoTitulo';
    if (!aoLado) {
      alvo.innerHTML = `<h2 id="${idTitulo}">${escapeHtml(c.TituloVaga)}</h2><p class="meta">Carregando…</p>`;
      if (!$('#modalAcompanhamento').open) $('#modalAcompanhamento').showModal();
    } else if (!alvo.querySelector(`[data-detalhe-de="${CSS.escape(id)}"]`)) {
      alvo.innerHTML = `<article class="card detail" aria-busy="true"><div class="detail__h"><h2 id="${idTitulo}">${escapeHtml(c.TituloVaga)}</h2><p class="meta">Carregando…</p></div></article>`;
    }
    try {
      const [d, linha] = await Promise.all([
        api(`/candidaturas/${encodeURIComponent(id)}`),
        api(`/comunicacao/candidaturas/${encodeURIComponent(id)}/timeline`).catch(() => null),
      ]);
      if (geracao !== geracaoDetalheCandidatura) return;
      const html = detalheCandidaturaHtml({...c, ...d, NomeEmpresa: c.NomeEmpresa, LogoEmpresa: c.LogoEmpresa}, d, linha, idTitulo);
      alvo.innerHTML = aoLado
        ? `<article class="card detail" data-detalhe-de="${escapeHtml(id)}" aria-labelledby="${idTitulo}">${html}</article>`
        : `<div class="detail detail--modal" data-detalhe-de="${escapeHtml(id)}">${html}</div>`;
      if (focar && aoLado) $('#' + idTitulo)?.focus?.();
    } catch (erro) {
      if (geracao === geracaoDetalheCandidatura) mostrarToast(erro.message, 'error');
    }
  }

  // O candidato desiste do processo; a empresa é avisada e a vaga não aceita nova candidatura dele.
  async function cancelarCandidatura(botao) {
    const titulo = botao.dataset.titulo || 'esta vaga';
    if (!window.confirm(`Cancelar sua candidatura para "${titulo}"? A empresa será avisada e não será possível se candidatar de novo a esta vaga.`)) return;
    botao.disabled = true;
    try {
      await api(`/candidaturas/${botao.dataset.cancelarCandidatura}`, { method: 'DELETE' });
      mostrarToast('Candidatura cancelada. A empresa foi avisada.');
      candidaturaSelecionada = botao.dataset.cancelarCandidatura;
      await carregarCandidaturas();
      if (!LADO_A_LADO.matches && $('#modalAcompanhamento').open) abrirDetalheCandidatura(candidaturaSelecionada, false);
    } finally {
      botao.disabled = false;
    }
  }

  // Abre a vaga da candidatura na aba Vagas (mesmo caminho do Início).
  async function abrirVagaDaCandidatura(idVaga) {
    const detalhe = await api(`/vagas/${encodeURIComponent(idVaga)}`);
    if (!vagasEmCache.some(v => v.ID_Vagas === detalhe.ID_Vagas)) vagasEmCache.push(detalhe);
    if ($('#modalAcompanhamento').open) $('#modalAcompanhamento').close();
    document.querySelector('.nav-item[data-tab="vagas"]')?.click();
    abrirDetalheVaga(detalhe.ID_Vagas);
  }

  // Ações do detalhe (ao lado ou por cima) e da lista.
  async function acaoCandidatura(event) {
    const botao = event.target.closest('button');
    if (!botao) return;
    try {
      if (botao.dataset.acompanhar) { await abrirDetalheCandidatura(botao.dataset.acompanhar); return; }
      if (botao.hasAttribute('data-ir-vagas')) { document.querySelector('.nav-item[data-tab="vagas"]')?.click(); return; }
      if (botao.dataset.empresaMensagem) { await Talentix.conversation(botao.dataset.empresaMensagem, botao.dataset.contexto); return; }
      if (botao.dataset.abrirVaga) { await abrirVagaDaCandidatura(botao.dataset.abrirVaga); return; }
      if (botao.dataset.cancelarCandidatura) { await cancelarCandidatura(botao); return; }
      if (botao.dataset.solicitarAnalise) {
        botao.disabled = true;
        try {
          await api('/analises-ia', {method:'POST', body:JSON.stringify({id_candidato:idCandidato, id_vaga:botao.dataset.solicitarAnalise, id_candidatura:botao.dataset.candidatura})});
          mostrarToast('Análise solicitada. Acompanhe na aba Desenvolvimento.');
        } finally { botao.disabled = false; }
      }
    } catch (error) { mostrarToast(error.message, 'error'); }
  }
  $('#listaCandidaturas').addEventListener('click', acaoCandidatura);
  $('#candidaturaDetalhe').addEventListener('click', acaoCandidatura);
  $('#acompanhamentoConteudo').addEventListener('click', acaoCandidatura);
  $('#fecharAcompanhamento').addEventListener('click', () => $('#modalAcompanhamento').close());
  $('#modalAcompanhamento').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  // Ao passar para a largura de computador, o detalhe volta para o lado da lista.
  LADO_A_LADO.addEventListener('change', () => {
    if (LADO_A_LADO.matches && $('#modalAcompanhamento').open) $('#modalAcompanhamento').close();
    if (candidaturasEmCache.length) renderizarCandidaturas();
  });

  let developmentTimer;
  async function carregarDesenvolvimento() {
    clearTimeout(developmentTimer);
    const [analyses,jobs,courses,favorites] = await Promise.all([api(`/analises-ia?id_candidato=${idCandidato}`),api(`/candidatos/${idCandidato}/recomendacoes-vaga`),api(`/candidatos/${idCandidato}/recomendacoes-curso`),api('/favoritos')]);
    const statuses = {1:'Na fila',2:'Processando',3:'Concluída',4:'Falhou'};
    $('#listaAnalises').innerHTML = analyses.length ? analyses.map(a => `<article class="list-item"><div><h3>${escapeHtml(statuses[a.ID_Status_Processamento_IA])}${a.ID_Status_Processamento_IA === 3 ? ` · ${escapeHtml(a.ScoreCompatibilidade)}% de compatibilidade` : ''}</h3><p>${escapeHtml(a.Justificativa)}</p>${a.PontosFortes ? `<p>Pontos fortes: ${escapeHtml(a.PontosFortes)}</p>` : ''}${a.Lacunas ? `<p>A desenvolver: ${escapeHtml(a.Lacunas)}</p>` : ''}</div></article>`).join('') : '<p class="empty-state">Solicite uma análise pelo acompanhamento de uma candidatura.</p>';
    $('#listaRecomendacoesVaga').innerHTML = jobs.length ? jobs.map(r => `<article class="list-item"><div><h3>${escapeHtml(r.Titulo)} · ${escapeHtml(r.Score)}%</h3><p>${escapeHtml(r.Motivo)}</p></div></article>`).join('') : '<p class="empty-state">Nenhuma vaga recomendada ainda.</p>';
    $('#listaRecomendacoesCurso').innerHTML = courses.length ? courses.map(r => `<article class="list-item"><div><h3>${escapeHtml(r.Titulo)}</h3><p>${escapeHtml(r.Motivo)}</p>${r.Url ? `<a href="${escapeHtml(Talentix.safeUrl(r.Url))}" target="_blank" rel="noopener">Acessar curso</a>` : ''}</div>${r.Concluida ? '<span class="badge">Concluído</span>' : `<button class="btn btn-secondary" data-concluir-curso="${escapeHtml(r.ID_Recomendacoes_Curso)}">Marcar concluído</button>`}</article>`).join('') : '<p class="empty-state">Nenhum curso recomendado ainda.</p>';
    $('#listaFavoritos').innerHTML = favorites.length ? favorites.map(f => `<article class="list-item"><h3>${escapeHtml(f.Titulo)}</h3><button class="btn-danger-ghost" data-remover-favorito="${escapeHtml(f.ID_Vagas)}">Remover</button></article>`).join('') : '<p class="empty-state">Nenhuma vaga favorita.</p>';
    if (analyses.some(a=>[1,2].includes(a.ID_Status_Processamento_IA))) developmentTimer = setTimeout(() => { if ($('#tab-recomendacoes').classList.contains('active')) carregarDesenvolvimento().catch(e=>mostrarToast(e.message,'error')); },5000);
  }
  $('#tab-recomendacoes').addEventListener('click', async event => {
    try {
      if (event.target.dataset.concluirCurso) await api(`/recomendacoes-curso/${event.target.dataset.concluirCurso}/concluir`,{method:'PATCH'});
      else if (event.target.dataset.removerFavorito) await api(`/favoritos/${event.target.dataset.removerFavorito}`,{method:'DELETE'});
      else return;
      await carregarDesenvolvimento();
    } catch(error) { mostrarToast(error.message,'error'); }
  });

  inicializar();
});
