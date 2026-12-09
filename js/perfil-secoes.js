/* Perfil do candidato em modo de leitura, com edição por seção (redesign 2026, lote 3).
   Antes, os 4 formulários grandes do perfil ficavam sempre abertos e a página passava de
   5.900 px. Agora cada um fica fechado atrás de um botão ("Editar dados do perfil",
   "Adicionar projeto"...). Os dados salvos continuam visíveis: as listas da própria seção e,
   para os dados principais, um resumo montado a partir dos campos do formulário.
   Não muda nenhuma regra de negócio: os formulários, os ids e as rotas da API são os mesmos
   de dashboard-candidato.js e perfil-profissional.js; este arquivo só abre e fecha. */
(() => {
  const d = document;
  const $ = (s, r = d) => r.querySelector(s);
  const $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // formulário → texto do botão que abre, botões da lista que também abrem (editar um item)
  const SECOES = [
    { form: '#formPerfil', abrir: 'Editar dados do perfil', resumo: true },
    { form: '#formItemProfissional', abrir: 'Adicionar projeto', editar: '#listaItensProfissionais [data-editar-item]' },
    { form: '#formExperiencia', abrir: 'Adicionar experiência', editar: '[data-editar-experiencia]' },
    { form: '#formFormacao', abrir: 'Adicionar formação, curso ou certificado', editar: '[data-editar-formacao], #listaCursosAcademicos [data-editar-item]' }
  ];

  function rotulo(campo) {
    const l = campo.labels?.[0] || (campo.id && $(`label[for="${campo.id}"]`));
    return (l?.textContent || campo.getAttribute('aria-label') || '').replace(/\(opcional\)/g, '').replace(/\s+/g, ' ').trim();
  }
  // Resumo dos dados principais: rótulo e valor de cada campo preenchido.
  function montarResumo(form, alvo) {
    const linhas = [];
    const vistos = new Set();
    $$('input, select, textarea', form).forEach(campo => {
      if (campo.type === 'hidden' || campo.type === 'file' || campo.type === 'submit') return;
      if (campo.type === 'checkbox' || campo.type === 'radio') {
        const grupo = campo.name || campo.id;
        if (vistos.has(grupo)) return; vistos.add(grupo);
        const marcados = campo.name ? $$(`[name="${campo.name}"]:checked`, form) : (campo.checked ? [campo] : []);
        if (!marcados.length) return;
        const titulo = campo.closest('fieldset')?.querySelector('legend')?.textContent.trim() || '';
        const valores = marcados.map(rotulo).filter(Boolean).join(', ');
        if (titulo) linhas.push([titulo, valores]);
        else if (valores) linhas.push([valores, 'Sim']);
        return;
      }
      const valor = campo.tagName === 'SELECT' ? (campo.value ? campo.selectedOptions[0]?.textContent : '') : campo.value.trim();
      if (valor) linhas.push([rotulo(campo) || campo.id, valor]);
    });
    alvo.innerHTML = linhas.length
      ? `<dl class="perfil-resumo">${linhas.map(([r, v]) => `<div><dt>${esc(r)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`
      : '<p class="empty-state">Você ainda não preencheu os dados do perfil. Use “Editar dados do perfil”.</p>';
  }

  function preparar(secao) {
    const form = $(secao.form); if (!form || form.dataset.secao) return;
    form.dataset.secao = 'pronta';
    const barra = d.createElement('div');
    barra.className = 'perfil-secao__acoes';
    const abrir = d.createElement('button');
    abrir.type = 'button'; abrir.className = 'btn btn-secondary perfil-secao__abrir';
    abrir.textContent = secao.abrir;
    abrir.setAttribute('aria-expanded', 'false');
    if (!form.id) form.id = 'form-' + Math.random().toString(36).slice(2);
    abrir.setAttribute('aria-controls', form.id);
    barra.append(abrir);
    form.before(barra);
    let resumo = null;
    if (secao.resumo) { resumo = d.createElement('div'); resumo.className = 'perfil-resumo__caixa'; barra.before(resumo); }

    const fechar = d.createElement('button');
    fechar.type = 'button'; fechar.className = 'btn btn-secondary perfil-secao__fechar';
    fechar.textContent = 'Fechar';
    (form.querySelector('.form-actions') || form).append(fechar);

    const atualizarResumo = () => { if (resumo) montarResumo(form, resumo); };
    const mostrar = (aberto, foco = true) => {
      form.hidden = !aberto;
      form.classList.toggle('perfil-secao__form--aberto', aberto);
      barra.hidden = aberto;
      if (resumo) resumo.hidden = aberto;
      abrir.setAttribute('aria-expanded', String(aberto));
      if (aberto && foco) $('input:not([type=hidden]), select, textarea', form)?.focus();
      if (!aberto) { atualizarResumo(); if (foco) abrir.focus(); }
    };
    form._mostrarSecao = mostrar;
    abrir.addEventListener('click', () => mostrar(true));
    // Fechar sem salvar: nos dados do perfil volta ao que estava ao abrir (reset apagaria os
    // dados carregados da API); nos formulários de adicionar, descarta o rascunho.
    let copia = [];
    abrir.addEventListener('click', () => { copia = $$('input, select, textarea', form).map(c => [c, c.value, c.checked]); });
    fechar.addEventListener('click', () => {
      if (secao.resumo) copia.forEach(([c, v, marcado]) => { if (c.type !== 'file') c.value = v; c.checked = marcado; });
      else {
        const cancelar = $$('button[type="button"]', form).find(b => b !== fechar && /cancelar/i.test(b.textContent));
        if (cancelar) cancelar.click();
        else {
          form.reset(); form.removeAttribute('data-editando');
          // avisa os scripts da página (ex.: "Trabalho aqui atualmente" libera a data de fim)
          $$('input[type="checkbox"]', form).forEach(c => c.dispatchEvent(new Event('change', { bubbles: true })));
        }
      }
      mostrar(false);
    });
    // "Cancelar edição" dos formulários também fecha.
    $$('button[type="button"]', form).forEach(b => { if (b !== fechar && /cancelar/i.test(b.textContent)) b.addEventListener('click', () => setTimeout(() => mostrar(false), 0)); });
    // Salvou (os scripts do perfil limpam o formulário com reset): fecha.
    form.addEventListener('reset', () => setTimeout(() => { if (!form.hidden && !form.dataset.editando && !$('#fItemId', form)?.value) mostrar(false, false); }, 0));
    // Dados do perfil não usam reset: fecha quando o aviso de sucesso aparece.
    if (secao.resumo) form.addEventListener('submit', () => {
      const toast = $('#toast'); if (!toast) return;
      const obs = new MutationObserver(() => {
        if (!toast.classList.contains('show')) return;
        obs.disconnect();
        if (!toast.classList.contains('error')) mostrar(false, false);
      });
      obs.observe(toast, { attributes: true, attributeFilter: ['class'] });
      setTimeout(() => obs.disconnect(), 15000);
    });
    // Editar um item da lista abre o formulário já preenchido.
    if (secao.editar) d.addEventListener('click', e => {
      if (!e.target.closest(secao.editar)) return;
      setTimeout(() => { mostrar(true, false); form.scrollIntoView({ block: 'nearest' }); }, 0);
    });
    mostrar(false, false);
    // Os dados chegam da API depois: atualiza o resumo quando o perfil é aberto.
    if (resumo) {
      [600, 1500, 3000].forEach(ms => setTimeout(atualizarResumo, ms));
      $('.nav-item[data-tab="perfil"]')?.addEventListener('click', () => setTimeout(atualizarResumo, 300));
    }
  }

  function iniciar() { SECOES.forEach(preparar); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
