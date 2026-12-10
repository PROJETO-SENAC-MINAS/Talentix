/* TALENTIX — configuração compartilhada de acesso à API. */
const API_BASE_URL = (() => {
  const definida = String(window.TALENTIX_API_BASE_URL || '').trim().replace(/\/$/, '');
  if (definida) return definida;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return 'http://' + host + ':8000';
  if (window.location.protocol === 'file:' || !host) return 'http://127.0.0.1:8000';
  return window.location.origin;
})();

(function configurarFetchSeguro() {
  const fetchOriginal = window.fetch.bind(window);
  const metodosMutaveis = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

  function lerCookie(nome) {
    const prefixo = encodeURIComponent(nome) + '=';
    const parte = document.cookie.split('; ').find((item) => item.startsWith(prefixo));
    return parte ? decodeURIComponent(parte.slice(prefixo.length)) : '';
  }

  function mesmaApi(input) {
    try {
      const valor = typeof input === 'string' ? input : input.url;
      return new URL(valor, window.location.href).origin === new URL(API_BASE_URL).origin;
    } catch {
      return false;
    }
  }

  window.fetch = function talentixFetch(input, init = {}) {
    const opcoes = { ...init };
    const metodo = String(opcoes.method || 'GET').toUpperCase();
    if (mesmaApi(input)) {
      opcoes.credentials = 'include';
      const headers = new Headers(opcoes.headers || {});
      const requestUrl = new URL(typeof input === 'string' ? input : input.url, window.location.href);
      const organizacao = localStorage.getItem('talentix_organizacao');
      if (organizacao && !headers.has('X-Organization-ID') && !['/auth/login','/auth/logout','/organizacoes/convites/aceitar'].includes(requestUrl.pathname)) {
        headers.set('X-Organization-ID', organizacao);
      }
      opcoes.headers = headers;
      if (metodosMutaveis.has(metodo)) {
        const csrf = lerCookie('talentix_csrf');
        if (csrf) {
          headers.set('X-CSRF-Token', csrf);
          opcoes.headers = headers;
        }
      }
    }
    return fetchOriginal(input, opcoes);
  };
})();

/* Formatação compartilhada: datas no padrão brasileiro e plurais corretos. */
window.TalentixFormato = (() => {
  const FUSO = 'America/Sao_Paulo';
  // O banco grava em UTC e devolve datas sem fuso ("2026-12-06T03:45:29"): trata-as como UTC.
  function paraData(valor) {
    if (!valor) return null;
    if (valor instanceof Date) return valor;
    let texto = String(valor).trim().replace(' ', 'T');
    if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) texto += 'T12:00:00Z';
    else if (/T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(texto)) texto += 'Z';
    const data = new Date(texto);
    return Number.isNaN(data.getTime()) ? null : data;
  }
  function data(valor) {
    const d = paraData(valor);
    return d ? d.toLocaleDateString('pt-BR', { timeZone: FUSO }) : '';
  }
  // "06/12": para espaços curtos, como a linha do tempo da candidatura.
  function diaMes(valor) {
    const d = paraData(valor);
    return d ? d.toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' }) : '';
  }
  // "06 dez": como no protótipo (datas da candidatura e da linha do tempo).
  function diaMesCurto(valor) {
    const d = paraData(valor);
    return d ? d.toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: 'short' }).replace(' de ', ' ').replace('.', '') : '';
  }
  function dataHora(valor) {
    const d = paraData(valor);
    if (!d) return '';
    const dia = d.toLocaleDateString('pt-BR', { timeZone: FUSO, weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
    const hora = d.toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
    return `${dia} às ${hora}`;
  }
  function plural(n, singular, pluralTexto) {
    const quantidade = Number(n) || 0;
    return `${quantidade} ${quantidade === 1 ? singular : pluralTexto}`;
  }
  return { paraData, data, diaMes, diaMesCurto, dataHora, plural };
})();

// Campo de arquivo em português: o botão nativo segue o idioma do navegador
// ("Choose File"), então o input fica oculto e um botão próprio abre o seletor.
window.TalentixArquivo = (() => {
  const VAZIO = 'Nenhum arquivo selecionado';
  function melhorar(raiz = document) {
    raiz.querySelectorAll('input[type="file"]:not([data-arquivo-pt])').forEach((input) => {
      input.dataset.arquivoPt = '1';
      const rotulo = input.id ? document.querySelector(`label[for="${input.id}"]`)?.textContent.trim() : '';
      const caixa = document.createElement('div');
      caixa.className = 'file-picker';
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'btn btn-secondary file-picker__btn';
      botao.textContent = 'Escolher arquivo';
      if (rotulo) botao.setAttribute('aria-label', `Escolher arquivo: ${rotulo}`);
      const nome = document.createElement('span');
      nome.className = 'file-picker__name';
      nome.setAttribute('aria-live', 'polite');
      nome.textContent = VAZIO;
      input.classList.add('file-picker__input');
      input.tabIndex = -1;
      input.parentNode.insertBefore(caixa, input);
      caixa.append(input, botao, nome);
      const atualizar = () => {
        nome.textContent = input.files?.length ? [...input.files].map((f) => f.name).join(', ') : VAZIO;
      };
      botao.addEventListener('click', () => input.click());
      input.addEventListener('change', atualizar);
      // Também aceita arrastar o arquivo para a caixa ("Arraste aqui ou clique para escolher").
      const dica = document.createElement('span');
      dica.className = 'file-picker__dica';
      dica.textContent = 'ou arraste o arquivo para cá';
      caixa.insertBefore(dica, nome);
      const aceita = (arquivo) => {
        const tipos = (input.accept || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
        if (!tipos.length) return true;
        const nomeArquivo = arquivo.name.toLowerCase();
        return tipos.some((t) => t.startsWith('.') ? nomeArquivo.endsWith(t) : t.endsWith('/*') ? arquivo.type.startsWith(t.slice(0, -1)) : arquivo.type === t);
      };
      ['dragenter', 'dragover'].forEach((evento) => caixa.addEventListener(evento, (e) => {
        if (input.disabled || !e.dataTransfer?.types?.includes('Files')) return;
        e.preventDefault();
        caixa.classList.add('file-picker--arrastando');
      }));
      ['dragleave', 'dragend'].forEach((evento) => caixa.addEventListener(evento, (e) => {
        if (!caixa.contains(e.relatedTarget)) caixa.classList.remove('file-picker--arrastando');
      }));
      caixa.addEventListener('drop', (e) => {
        e.preventDefault();
        caixa.classList.remove('file-picker--arrastando');
        const arquivos = [...(e.dataTransfer?.files || [])];
        if (!arquivos.length || input.disabled) return;
        const escolhidos = input.multiple ? arquivos : arquivos.slice(0, 1);
        if (!escolhidos.every(aceita)) { nome.textContent = 'Tipo de arquivo não aceito aqui.'; return; }
        const transferencia = new DataTransfer();
        escolhidos.forEach((arquivo) => transferencia.items.add(arquivo));
        input.files = transferencia.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      input.addEventListener('invalid', () => botao.focus());
      input.form?.addEventListener('reset', () => setTimeout(atualizar));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => melhorar());
  else melhorar();
  return { melhorar };
})();

/* "Adicionar à agenda": gera um arquivo .ics (aceito por Google Agenda, Outlook e Apple)
   no próprio navegador, sem enviar os dados da entrevista a nenhum serviço externo. */
window.TalentixAgenda = (() => {
  const escapar = v => String(v || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const carimbo = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  function arquivo({inicio, titulo, local, descricao, duracaoMin = 60}) {
    const comeco = TalentixFormato.paraData(inicio);
    if (!comeco) return null;
    const fim = new Date(comeco.getTime() + duracaoMin * 60000);
    const uid = carimbo(comeco) + '-' + Math.random().toString(36).slice(2) + '@talentix';
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Talentix//Agenda//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', 'UID:' + uid, 'DTSTAMP:' + carimbo(new Date()), 'DTSTART:' + carimbo(comeco), 'DTEND:' + carimbo(fim),
      'SUMMARY:' + escapar(titulo), local ? 'LOCATION:' + escapar(local) : '', descricao ? 'DESCRIPTION:' + escapar(descricao) : '',
      'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:' + escapar(titulo), 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  }
  function baixar(dados) {
    const conteudo = arquivo(dados);
    if (!conteudo) return false;
    const url = URL.createObjectURL(new Blob([conteudo], {type: 'text/calendar;charset=utf-8'}));
    const link = Object.assign(document.createElement('a'), {href: url, download: 'entrevista-talentix.ics'});
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Botão pronto para listas de entrevistas; o clique é tratado abaixo, por delegação.
  function botao(entrevista, tituloVaga, classe = 'btn btn-secondary btn-small') {
    const titulo = 'Entrevista' + ((tituloVaga || entrevista.TituloVaga) ? ' · ' + (tituloVaga || entrevista.TituloVaga) : '');
    return `<button type="button" class="${esc(classe)}" data-agenda-inicio="${esc(entrevista.DataHora)}" data-agenda-titulo="${esc(titulo)}" data-agenda-local="${esc(entrevista.LocalOuLink || '')}">Adicionar à agenda</button>`;
  }
  document.addEventListener('click', event => {
    const alvo = event.target.closest('[data-agenda-inicio]');
    if (!alvo) return;
    baixar({inicio: alvo.dataset.agendaInicio, titulo: alvo.dataset.agendaTitulo, local: alvo.dataset.agendaLocal, descricao: 'Agendada pelo Talentix.'});
  });
  return {arquivo, baixar, botao};
})();
