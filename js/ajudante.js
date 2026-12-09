/* Tix, o ajudante do Talentix (aprovado em 08/12/2026).
   O T do Talentix em 3D, com olhos, no canto da tela. Ele:
   - dá uma dica curta na primeira vez que a pessoa abre cada página ou aba;
   - responde às dúvidas comuns da tela quando alguém toca nele;
   - avisa quais campos faltam quando um formulário não passa na validação.
   O conteúdo é fixo e escrito à mão (não usa IA nem servidor) e só fala do que o site já faz.
   Preferências no navegador: talentix-tix ('off' desliga), talentix-tix-auto ('off' = só fala
   quando tocado ou num erro) e talentix-tix-vistas (telas que já mostraram a dica).
   Os botões para ligar e desligar ficam no menu "Acessibilidade". */
(() => {
  const d = document;
  const $ = (s, r = d) => r.querySelector(s);
  const $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* modo privado: segue sem guardar */ } };
  const ler = k => { try { return localStorage.getItem(k); } catch { return null; } };

  // ---------- Conteúdo: página → aba → { dica, perguntas: [pergunta, resposta, onde mostrar?] } ----------
  const nav = aba => `.nav-item[data-tab="${aba}"]`;
  const SEGURANCA = { dica: 'Aqui você vê as sessões ativas, troca a senha e liga a verificação em duas etapas.', perguntas: [] };
  const EMPRESA = {
    inicio: { dica: 'O resumo da empresa: vagas, candidaturas recebidas e o que mudou desde a última visita.',
      perguntas: [['Como crio uma vaga?', 'Na aba Vagas, use “Criar vaga”. Você preenche os dados, pode adicionar perguntas de triagem e salva.', nav('vagas')],
        ['Onde vejo quem se candidatou?', 'Na aba Candidatos. Abra um candidato para ver o processo, mudar o status, as etapas e agendar entrevista.', nav('candidaturas')]] },
    vagas: { dica: 'Aqui ficam as vagas da empresa. Use “Criar vaga” para publicar uma nova.',
      perguntas: [['Para que servem as perguntas da vaga?', 'São perguntas de triagem que o candidato responde ao se candidatar. Use “Adicionar pergunta” na janela da vaga.'],
        ['Como crio uma vaga?', 'Use “Criar vaga”, preencha os campos e salve.', '#novaVaga']] },
    candidaturas: { dica: 'As candidaturas recebidas. Abra uma para atualizar o status, as etapas e agendar entrevista.',
      perguntas: [['O candidato vê o status que eu escolho?', 'Sim. Quando você salva o status, ele aparece na candidatura do candidato.'],
        ['Como falo com o candidato?', 'Pela aba Mensagens. As conversas ficam ligadas à candidatura.', nav('mensagens')]] },
    mensagens: { dica: 'As conversas com os candidatos ficam aqui.', perguntas: [] },
    notificacoes: { dica: 'Os avisos da empresa: candidaturas novas, mensagens e mudanças nos processos.', perguntas: [] },
    recrutadores: { dica: 'A equipe que recruta pela empresa. Use “Adicionar recrutador” para incluir alguém.', perguntas: [] },
    perfil: { dica: 'Os dados públicos da empresa. Eles aparecem para os candidatos junto com as vagas.', perguntas: [] },
    seguranca: SEGURANCA
  };
  const TELAS = {
    'dashboard-candidato': {
      inicio: { dica: 'O resumo da sua conta: candidaturas, mensagens e vagas que combinam com você.',
        perguntas: [['Como completo meu perfil?', 'Na aba Perfil. Você pode enviar seu currículo para o Talentix sugerir os dados; nada entra no perfil sem você revisar.', nav('perfil')],
          ['Onde vejo minhas candidaturas?', 'Na aba Minhas candidaturas, com o status de cada uma.', nav('candidaturas')]] },
      perfil: { dica: 'Este é o perfil que as empresas veem. Comece enviando seu currículo: o Talentix sugere os dados e você revisa antes de importar.',
        perguntas: [['Como importo meu currículo?', 'Use “Enviar currículo”. Depois revise o que o Talentix encontrou e confirme em “Importar para meu perfil”.', '#btnEnviarCurriculo'],
          ['Posso baixar meu perfil em PDF?', 'Sim. Use “Gerar PDF com meu perfil”.', '#gerarCurriculoTalentix'],
          ['Como vejo o perfil salvo?', 'Use “Visualizar perfil salvo” para conferir como ele ficou.', '#visualizarPerfil']] },
      vagas: { dica: 'Busque por cargo, empresa ou palavra-chave. Em “Mais filtros e buscas salvas” você refina a busca e pode salvá-la.',
        perguntas: [['O que é uma busca salva?', 'Ela guarda os filtros que você está usando, para repetir a busca depois sem montar tudo de novo.', '#btnFiltrosVagas'],
          ['Como me candidato?', 'Abra a vaga e use “Enviar candidatura”. Se a vaga tiver perguntas, você responde antes de enviar.']] },
      candidaturas: { dica: 'Cada candidatura mostra o status atual. Abra uma para acompanhar o processo.',
        perguntas: [['Posso cancelar uma candidatura?', 'Sim. Abra a candidatura e use a opção de cancelar.'],
          ['Como falo com a empresa?', 'Pela aba Mensagens, quando a empresa abre a conversa.', nav('mensagens')]] },
      notificacoes: { dica: 'Seus avisos: mudanças nas candidaturas, mensagens e entrevistas.', perguntas: [] },
      mensagens: { dica: 'As conversas com as empresas ficam aqui.', perguntas: [] },
      recomendacoes: { dica: 'Aqui você vê a compatibilidade com as vagas, vagas e cursos recomendados e seus favoritos.',
        perguntas: [['De onde vêm os cursos?', 'Do catálogo de cursos do Talentix, escolhidos pelas competências das vagas que combinam com você.']] },
      seguranca: SEGURANCA
    },
    'dashboard-empresa': EMPRESA,
    'dashboard-recrutador': EMPRESA,
    'dashboard-admin': {
      metricas: { dica: 'O resumo da plataforma e a evolução semanal.', perguntas: [] },
      usuarios: { dica: 'Os usuários da plataforma. No menu “⋯” de cada linha você edita, desativa ou reativa.', perguntas: [] },
      empresas: { dica: 'As empresas cadastradas. No menu “⋯” você edita, verifica, desativa ou reativa.', perguntas: [] },
      denuncias: { dica: 'As denúncias enviadas pelos usuários. Resolva ou rejeite cada uma.', perguntas: [] },
      catalogo: { dica: 'O catálogo de cursos e idiomas usado nos perfis e nas recomendações.', perguntas: [] },
      contatos: { dica: 'As mensagens do formulário de contato do site. Marque como lida depois de responder.', perguntas: [] },
      notificacoes: { dica: 'Os avisos da administração, como denúncias novas.', perguntas: [] },
      mensagens: { dica: 'As mensagens trocadas na plataforma, só para consulta.', perguntas: [] },
      seguranca: SEGURANCA
    },
    dashboard: {
      conta: { dica: 'Sua conta ainda não está ligada a uma empresa. Passe o seu ID para o responsável pela empresa e depois use “Verificar vínculo”.', perguntas: [] },
      seguranca: SEGURANCA
    },
    central: {
      processos: { dica: 'Seus processos e as tarefas da equipe, com o próximo passo de cada um.', perguntas: [] },
      agenda: { dica: 'A agenda de entrevistas. Use “Registrar entrevista” para incluir uma nova.', perguntas: [] },
      comunicacao: { dica: 'Mensagens, anexos e modelos. “Abrir timeline” mostra o histórico de uma candidatura.', perguntas: [] },
      inteligencia: { dica: 'A orientação de IA é informativa: ela explica a análise, mas quem decide é sempre a equipe.', perguntas: [] },
      privacidade: { dica: 'Suas preferências de comunicação, notificações no navegador e a exportação dos seus dados.', perguntas: [] }
    },
    ats: {
      pipeline: { dica: 'O pipeline da vaga, em etapas. Selecione candidatos para comparar lado a lado.', perguntas: [] },
      scorecards: { dica: 'Crie critérios e scorecards para avaliar todos os candidatos do mesmo jeito.', perguntas: [] },
      talentos: { dica: 'O banco de talentos: pessoas guardadas em pools para vagas futuras.', perguntas: [] }
    },
    index: { _: { dica: 'Oi! Eu sou o Tix. No Talentix, candidatos encontram vagas e empresas encontram talentos.',
      perguntas: [['Como crio uma conta?', 'Use “Criar conta”, no topo da página, e escolha se você é candidato ou empresa.']] } },
    login: { _: { dica: 'Entre com seu e-mail e senha, ou crie uma conta nova.',
      perguntas: [['Esqueci minha senha. E agora?', 'Use o link de recuperar a senha na tela de entrada. Você recebe um código por e-mail para criar uma senha nova.']] } },
    contato: { _: { dica: 'Mande sua dúvida ou sugestão pelo formulário. A equipe do Talentix responde pelo e-mail que você informar.', perguntas: [] } }
  };
  const FORMS = {
    modalVagaEmpresa: 'Preencha os dados da vaga. Se quiser, use “Adicionar pergunta” para incluir perguntas de triagem.',
    modalProcesso: 'Escolha o status e salve. Nesta janela você também controla as etapas e agenda entrevistas.',
    modalCandidatura: 'Confira os dados e responda às perguntas da vaga, se houver, antes de enviar.',
    modalImportarCurriculo: 'Revise o que o Talentix encontrou no seu currículo. Nada entra no perfil até você importar.',
    modalRecuperar: 'Informe o e-mail da sua conta para receber o código de recuperação.',
    modalNovaSenha: 'Digite o código que chegou por e-mail e a nova senha.'
  };

  const pagina = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
  const S = { on: ler('talentix-tix') !== 'off', auto: ler('talentix-tix-auto') !== 'off', modo: '', aba: '', timers: {} };
  let vistas = [];
  try { vistas = JSON.parse(ler('talentix-tix-vistas') || '[]'); } catch { vistas = []; }

  const movimento = () => d.documentElement.dataset.reducedMotion !== 'true' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tela = () => (TELAS[pagina] || {})[S.aba || '_'];
  const dialogAberto = () => $$('dialog[open]').at(-1) || null;

  // ---------- Desenho ----------
  const CAMADAS = ['#071016', '#08131A', '#0A161E', '#0C1A23', '#0E1D27', '#10212B', '#12242F', '#142833', '#162B37'];
  const boneco = () => `<span class="tix__pulo"><span class="tix__flut"><span class="tix__cena"><span class="tix__corpo">${CAMADAS.map((c, i) => `<i class="tix__l" style="--z:${(-13.5 + i * 1.5)}px;--c:${c}"></i>`).join('')}<span class="tix__frente"><span class="tix__sob"></span><span class="tix__sob"></span><span class="tix__olho"><i></i></span><span class="tix__olho"><i></i></span><span class="tix__boca"></span></span></span></span></span></span><span class="tix__sombra"></span>`;

  let raiz, balao, botao, voz;
  function montar() {
    raiz = d.createElement('aside'); // região própria (landmark), para leitores de tela
    raiz.className = 'tix'; raiz.id = 'tix'; raiz.dataset.lado = 'dir'; raiz.setAttribute('aria-label', 'Tix, o ajudante');
    raiz.innerHTML = `<div class="tix__balao" id="tix-balao" hidden></div><button type="button" class="tix__btn" aria-label="Tix, o ajudante: tirar uma dúvida" aria-expanded="false" aria-controls="tix-balao"><span aria-hidden="true">${boneco()}</span></button><p class="tix__voz" role="status" aria-live="polite"></p>`;
    balao = $('.tix__balao', raiz); botao = $('.tix__btn', raiz); voz = $('.tix__voz', raiz);
    d.body.appendChild(raiz);
    botao.addEventListener('click', () => { if (S.modo === 'menu' || S.modo === 'resposta') fechar(true); else { menu(); animar('tix--pulo'); } });
    balao.addEventListener('click', clicouNoBalao);
    balao.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); fechar(true); } });
    balao.addEventListener('mouseenter', () => clearTimeout(S.timers.fim));
    balao.addEventListener('focusin', () => clearTimeout(S.timers.fim));
    aplicarPreferencia();
  }
  function aplicarPreferencia() {
    raiz.hidden = !S.on;
    d.documentElement.dataset.tix = S.on ? 'on' : '';
    if (!S.on) fechar();
    atualizarBotoesAcessibilidade();
  }

  // ---------- Expressões e animações ----------
  function humor(h, ms = 2200) {
    raiz.dataset.humor = h || ''; clearTimeout(S.timers.humor);
    if (h && ms) S.timers.humor = setTimeout(() => { raiz.dataset.humor = S.modo ? 'fala' : ''; }, ms);
  }
  function animar(cls) {
    if (raiz.hidden || !movimento()) return;
    raiz.classList.remove('tix--pulo', 'tix--acena', 'tix--treme', 'tix--olha'); void raiz.offsetWidth; raiz.classList.add(cls);
    clearTimeout(S.timers.anim); S.timers.anim = setTimeout(() => raiz.classList.remove(cls), 2500);
  }
  let quadro = 0, ponto = null, ultimoMovimento = Date.now();
  function olhar() {
    quadro = 0;
    if (!ponto || raiz.hidden || !movimento()) return;
    const f = $('.tix__frente', raiz).getBoundingClientRect();
    const dx = ponto[0] - (f.left + f.width / 2), dy = ponto[1] - (f.top + f.height * .25);
    const dist = Math.hypot(dx, dy) || 1, k = Math.min(1, dist / 120);
    raiz.style.setProperty('--ox', (dx / dist * 2.4 * k).toFixed(2) + 'px');
    raiz.style.setProperty('--oy', (dy / dist * 2.4 * k).toFixed(2) + 'px');
  }
  d.addEventListener('pointermove', e => { ponto = [e.clientX, e.clientY]; ultimoMovimento = Date.now(); if (raiz && !quadro && !S.modo) quadro = requestAnimationFrame(olhar); }, { passive: true });
  d.addEventListener('keydown', () => { ultimoMovimento = Date.now(); }, true);
  setInterval(() => { // parado há um tempo: o Tix olha em volta
    if (!raiz || !S.on || S.modo || Date.now() - ultimoMovimento < 22000) return;
    ultimoMovimento = Date.now(); animar('tix--olha');
  }, 4000);

  // ---------- Posição: no canto, ou dentro da janela aberta ----------
  function posicionar() {
    if (!raiz) return;
    const dlg = dialogAberto();
    delete raiz.dataset.oculto;
    if (dlg) {
      // A janela fica na "camada de cima" do navegador; o Tix entra nela para continuar visível.
      if (raiz.parentElement !== dlg) dlg.appendChild(raiz);
      const r = dlg.getBoundingClientRect();
      if (innerWidth < 768 || r.left < 96) { raiz.dataset.oculto = '1'; if (S.modo) fechar(); }
    } else {
      if (raiz.parentElement !== d.body) d.body.appendChild(raiz);
      // Com o "Mais" da barra de baixo aberto (celular), o Tix sai da frente.
      if ($('.sidebar__menu.aberto')) { raiz.dataset.oculto = '1'; if (S.modo) fechar(); return; }
    }
    // Fora das janelas, o Tix fica acima do que estiver fixo no canto de baixo:
    // a barra de acessibilidade das páginas públicas (aberta ou fechada) e o aviso de cookies.
    raiz.style.bottom = '';
    if (!dlg) {
      const margem = innerWidth < 768 ? 12 : 20;
      let fundo = margem;
      const tix = raiz.getBoundingClientRect();
      [$('.a11y-toolbar'), $('.cookie-banner.cookie-banner--visible'), $('.sidebar__menu')].forEach(el => {
        if (!el || el.hidden || getComputedStyle(el).position !== 'fixed') return;
        const r = el.getBoundingClientRect();
        if (!r.width || r.right < tix.left - 8 || r.left > tix.right + 8) return;
        fundo = Math.max(fundo, Math.round(innerHeight - r.top + 8));
      });
      raiz.style.bottom = fundo + 'px';
    }
    const base = raiz.getBoundingClientRect().top;
    raiz.style.setProperty('--tix-max', Math.max(160, Math.round(base - 24)) + 'px');
  }

  // ---------- Balão ----------
  function falar(t) { voz.textContent = ''; setTimeout(() => { voz.textContent = 'Tix: ' + t; }, 60); }
  function abrirBalao(modo, html, o = {}) {
    if (!S.on || raiz.hidden || raiz.dataset.oculto) return false;
    clearTimeout(S.timers.fim);
    balao.innerHTML = `<div class="tix__bh"><b>Tix</b><button type="button" class="tix__x" data-tix="fechar" aria-label="Fechar o balão do Tix">×</button></div>${html}`;
    balao.hidden = false; S.modo = modo;
    const conversa = modo === 'menu' || modo === 'resposta';
    if (conversa) { balao.setAttribute('role', 'dialog'); balao.setAttribute('aria-label', 'Tix, o ajudante'); }
    else { balao.removeAttribute('role'); balao.removeAttribute('aria-label'); }
    botao.setAttribute('aria-expanded', String(conversa));
    if (o.foco) requestAnimationFrame(() => $(o.foco, balao)?.focus({ preventScroll: true }));
    if (o.fala) falar(o.fala);
    if (o.fecha) S.timers.fim = setTimeout(() => { if (!balao.contains(d.activeElement)) fechar(); }, o.fecha);
    humor(o.humor || 'fala', o.humor ? 2600 : 1600);
    raiz.style.setProperty('--ox', '-2px'); raiz.style.setProperty('--oy', '-2px');
    return true;
  }
  function fechar(devolverFoco) {
    clearTimeout(S.timers.fim);
    if (!balao || balao.hidden) { S.modo = ''; return; }
    const dentro = balao.contains(d.activeElement);
    balao.hidden = true; balao.innerHTML = ''; S.modo = '';
    botao.setAttribute('aria-expanded', 'false');
    if ((devolverFoco || dentro) && !raiz.dataset.oculto) botao.focus({ preventScroll: true });
    humor('');
  }
  function dica(texto, extra = '') {
    return abrirBalao('dica', `<p class="tix__t">${esc(texto)}</p><div class="tix__acoes"><button type="button" class="tix__b" data-tix="fechar">Entendi</button>${extra}</div>`, { fala: texto, fecha: 11000 });
  }
  function formAtual() { const dlg = dialogAberto(); return dlg && FORMS[dlg.id] ? dlg.id : ''; }
  function menu() {
    const t = tela(), f = formAtual(), qs = t?.perguntas || [];
    const itens = [f ? '<li><button type="button" data-tix="form">Como preencher esta janela?</button></li>' : '',
      ...qs.map(([q], i) => `<li><button type="button" data-tix="q" data-i="${i}">${esc(q)}</button></li>`)].join('');
    const corpo = itens ? `<ul class="tix__lista">${itens}</ul>` : `<p class="tix__t">${esc(t?.dica || 'Nesta tela não tenho dicas específicas. Toque em mim de novo em outra tela.')}</p>`;
    abrirBalao('menu', `<p class="tix__q">Posso ajudar?</p>${corpo}<div class="tix__rod"><span>Dicas sobre esta tela</span><button type="button" class="tix__b tix__b--link" data-tix="desligar">Desligar o Tix</button></div>`, { foco: '.tix__lista button, [data-tix="desligar"]' });
  }
  function achar(sel) {
    if (!sel) return null;
    const el = $(sel);
    return el && el.getClientRects().length && !el.closest('.tix') ? el : null;
  }
  function resposta(q, r, alvo) {
    const onde = achar(alvo) ? `<button type="button" class="tix__b" data-tix="onde" data-alvo="${esc(alvo)}">Mostrar onde</button>` : '';
    abrirBalao('resposta', `<p class="tix__q">${esc(q)}</p><p class="tix__t">${esc(r)}</p><div class="tix__acoes">${onde}<button type="button" class="tix__b tix__b--sec" data-tix="menu">Voltar</button></div>`, { foco: '.tix__acoes button', fala: r });
  }
  function mostrarOnde(sel) {
    const alvo = achar(sel); fechar(); if (!alvo) return;
    $$('.tix-alvo').forEach(x => x.classList.remove('tix-alvo'));
    alvo.scrollIntoView({ block: 'center', inline: 'nearest', behavior: movimento() ? 'smooth' : 'auto' });
    alvo.classList.add('tix-alvo');
    if (alvo.matches('button,a[href],input,select,textarea')) alvo.focus({ preventScroll: true });
    setTimeout(() => { const e = alvo.getBoundingClientRect(); ponto = [e.left + e.width / 2, e.top + e.height / 2]; olhar(); animar('tix--pulo'); }, 380);
    setTimeout(() => alvo.classList.remove('tix-alvo'), 4200);
  }
  function clicouNoBalao(e) {
    const b = e.target.closest('[data-tix]'); if (!b) return;
    const acao = b.dataset.tix;
    if (acao === 'fechar') fechar(true);
    else if (acao === 'menu') menu();
    else if (acao === 'q') { const q = tela()?.perguntas[+b.dataset.i]; if (q) resposta(...q); }
    else if (acao === 'form') resposta('Como preencher esta janela?', FORMS[formAtual()] || '');
    else if (acao === 'onde') mostrarOnde(b.dataset.alvo);
    else if (acao === 'desligar') { definir('talentix-tix', false); avisar('Tix desligado. Para ligar de novo, use o menu Acessibilidade.'); }
  }
  function avisar(msg) { // usa o aviso da página quando existe
    const t = $('#toast');
    if (t) { t.textContent = msg; t.classList.remove('error'); t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3500); }
  }

  // ---------- Quando o Tix fala sozinho ----------
  function trocouDeTela() {
    fechar(); clearTimeout(S.timers.tela);
    if (!S.on || !S.auto) return;
    const chave = pagina + ':' + (S.aba || '_'), t = tela(), primeira = !vistas.includes('oi');
    if (!primeira && (!t || vistas.includes(chave))) return;
    S.timers.tela = setTimeout(() => {
      if (S.modo || dialogAberto() || !S.on) return;
      if (primeira) {
        vistas.push('oi'); guardar('talentix-tix-vistas', JSON.stringify(vistas));
        if (dica('Oi, eu sou o Tix! Fico aqui no canto. Quando tiver uma dúvida, toque em mim: tenho dicas para cada tela.', '<button type="button" class="tix__b tix__b--sec" data-tix="menu">Ver dicas desta tela</button>')) animar('tix--acena');
        return;
      }
      vistas.push(chave); guardar('talentix-tix-vistas', JSON.stringify(vistas.slice(-80)));
      if (dica(t.dica, t.perguntas.length ? '<button type="button" class="tix__b tix__b--sec" data-tix="menu">Outras dúvidas</button>' : '')) animar('tix--pulo');
    }, primeira ? 1200 : 800);
  }
  function abaAtiva() {
    const a = $('.nav-item.active[data-tab]');
    return a ? a.dataset.tab : '';
  }
  d.addEventListener('click', e => {
    const item = e.target.closest('.nav-item[data-tab]'); if (!item) return;
    setTimeout(() => { const aba = abaAtiva() || item.dataset.tab; if (aba !== S.aba) { S.aba = aba; trocouDeTela(); } }, 0);
  });

  // ---------- Erros de formulário ----------
  function rotulo(campo) {
    const l = campo.labels?.[0]?.textContent || campo.getAttribute('aria-label') || campo.placeholder || campo.name || '';
    return l.replace(/\*|\(opcional\)/g, '').replace(/\s+/g, ' ').trim();
  }
  function erroFormulario(campos) {
    if (!S.on || !campos.length) return;
    const nomes = [...new Set(campos.map(rotulo).filter(Boolean))].slice(0, 4);
    if (!nomes.length) return;
    const lista = nomes.length === 1 ? `“${nomes[0]}”` : nomes.slice(0, -1).map(x => `“${x}”`).join(', ') + ` e “${nomes.at(-1)}”`;
    posicionar();
    if (dica(nomes.length === 1 ? `Falta um detalhe em ${lista}.` : `Confira estes campos: ${lista}.`)) { humor('preocupado', 3200); animar('tix--treme'); }
  }
  let invalidos = [];
  d.addEventListener('invalid', e => { // validação do próprio navegador (required, type, min...)
    invalidos.push(e.target); clearTimeout(S.timers.invalido);
    S.timers.invalido = setTimeout(() => { erroFormulario(invalidos); invalidos = []; }, 60);
  }, true);
  d.addEventListener('submit', e => { // formulários com validação própria marcam aria-invalid
    const form = e.target;
    setTimeout(() => erroFormulario($$('[aria-invalid="true"]', form).filter(c => c.getClientRects().length)), 250);
  }, true);

  // Aviso de erro da página (#toast com .error): o Tix só faz cara de preocupado.
  function observarToast() {
    const t = $('#toast'); if (!t) return;
    new MutationObserver(() => {
      if (S.on && t.classList.contains('error') && t.classList.contains('show')) { humor('preocupado', 2600); animar('tix--treme'); }
    }).observe(t, { attributes: true, attributeFilter: ['class'] });
  }

  // ---------- Janelas (dialog): o Tix acompanha e oferece ajuda se a pessoa ficar parada ----------
  function observarJanelas() {
    new MutationObserver(lista => {
      if (!lista.some(m => m.target.tagName === 'DIALOG')) return;
      fechar(); posicionar(); clearTimeout(S.timers.form);
      const dlg = dialogAberto(), f = formAtual();
      if (!dlg || !f) return;
      const reiniciar = () => {
        clearTimeout(S.timers.form);
        S.timers.form = setTimeout(() => {
          if (dialogAberto() === dlg && S.on && S.auto && !S.modo && dica('Precisa de ajuda? ' + FORMS[f])) animar('tix--acena');
        }, 20000);
      };
      if (!dlg.dataset.tixOuvindo) { dlg.dataset.tixOuvindo = '1'; dlg.addEventListener('input', reiniciar); dlg.addEventListener('change', reiniciar); }
      reiniciar();
    }).observe(d.body, { attributes: true, attributeFilter: ['open'], subtree: true });
  }

  // ---------- Preferências no menu "Acessibilidade" ----------
  function definir(chave, ligado) {
    guardar(chave, ligado ? 'on' : 'off');
    if (chave === 'talentix-tix') { S.on = ligado; aplicarPreferencia(); if (ligado) { posicionar(); setTimeout(() => dica('Voltei! Toque em mim quando tiver uma dúvida.'), 300); } }
    else { S.auto = ligado; atualizarBotoesAcessibilidade(); }
  }
  function atualizarBotoesAcessibilidade() {
    const op = $('#a11y-opcoes'); if (!op) return;
    let on = $('[data-tix-pref="talentix-tix"]', op), auto = $('[data-tix-pref="talentix-tix-auto"]', op);
    if (!on) {
      const criar = (chave, texto) => {
        const b = d.createElement('button'); b.type = 'button'; b.textContent = texto; b.dataset.tixPref = chave;
        b.addEventListener('click', () => definir(chave, b.getAttribute('aria-pressed') !== 'true'));
        op.appendChild(b); return b;
      };
      on = criar('talentix-tix', 'Ajudante Tix');
      auto = criar('talentix-tix-auto', 'Dicas automáticas do Tix');
    }
    on.setAttribute('aria-pressed', String(S.on));
    auto.setAttribute('aria-pressed', String(S.auto));
    auto.hidden = !S.on;
  }

  function iniciar() {
    montar();
    S.aba = abaAtiva();
    posicionar();
    observarToast();
    observarJanelas();
    addEventListener('resize', posicionar, { passive: true });
    const cookie = $('.cookie-banner');
    if (cookie) new MutationObserver(posicionar).observe(cookie, { attributes: true, attributeFilter: ['class'] });
    // A barra de acessibilidade muda de altura ao abrir as opções ou ampliar o texto.
    if ('ResizeObserver' in window) {
      const medir = new ResizeObserver(() => requestAnimationFrame(posicionar));
      [$('.a11y-toolbar'), $('.sidebar__menu')].forEach(el => el && medir.observe(el));
    }
    addEventListener('talentix:preferences-changed', () => requestAnimationFrame(posicionar));
    trocouDeTela();
  }
  // Roda depois de acessibilidade.js, que cria o menu onde ficam os botões do Tix.
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', () => setTimeout(iniciar, 0));
  else setTimeout(iniciar, 0);
})();
