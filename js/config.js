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
  return { paraData, data, dataHora, plural };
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
      input.addEventListener('invalid', () => botao.focus());
      input.form?.addEventListener('reset', () => setTimeout(atualizar));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => melhorar());
  else melhorar();
  return { melhorar };
})();
