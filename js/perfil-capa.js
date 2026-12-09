/* Perfil do candidato no layout do protótipo 2026: cartão de capa no alto, coluna principal com
   as seções e coluna lateral com a completude e o índice das seções.
   Não cria regra nova: os dados vêm dos campos já preenchidos pelo dashboard-candidato.js
   (formPerfil, foto e nome da sessão). Os blocos de completude e o índice são os mesmos
   elementos de antes, só mudam de lugar; os ids e as rotas da API continuam iguais. */
(() => {
  const d = document;
  const $ = (s, r = d) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const valor = id => ($(`#${id}`)?.value || '').trim();

  function montarLayout() {
    const aba = $('#tab-perfil');
    if (!aba || $('.perfil-layout', aba)) return null;
    const header = $(':scope > .content__header', aba);
    const layout = d.createElement('div');
    layout.className = 'perfil-layout';
    layout.innerHTML = '<div class="perfil-principal"><section class="card perfil-capa" aria-label="Resumo do seu perfil"></section></div><aside class="perfil-lateral" aria-label="Completude e seções do perfil"><section class="card perfil-completo"><h2 class="home-card__title">Complete seu perfil</h2></section></aside>';
    const principal = $('.perfil-principal', layout), lateral = $('.perfil-lateral', layout);
    // Tudo o que vinha depois do título passa para a coluna principal.
    [...aba.children].filter(el => el !== header).forEach(el => principal.append(el));
    aba.append(layout);

    // Completude, sugestões e "Visualizar perfil salvo" vão para a coluna lateral.
    const completo = $('.perfil-completo', lateral);
    ['#completudeTexto', '#completudeBarra', '#perfilFaltantes'].forEach(sel => { const el = $(sel); if (el) completo.append(el); });
    const visualizar = $('#visualizarPerfil')?.closest('.form-actions');
    if (visualizar) completo.append(visualizar);
    const indice = $('.profile-index', principal);
    if (indice) { const caixa = d.createElement('section'); caixa.className = 'card perfil-indice'; caixa.innerHTML = '<h2 class="home-card__title">Seções</h2>'; caixa.append(indice); lateral.append(caixa); }
    return $('.perfil-capa', layout);
  }

  function linkExterno(id, rotulo) {
    const url = valor(id);
    const seguro = url && window.Talentix?.safeUrl ? Talentix.safeUrl(url) : '';
    return seguro && seguro !== '#' ? `<a class="perfil-capa__link" href="${esc(seguro)}" target="_blank" rel="noopener noreferrer">${esc(rotulo)}<span class="visually-hidden"> (abre em nova aba)</span></a>` : '';
  }

  function desenharCapa(capa) {
    if (!capa) return;
    const nome = ($('#userName')?.textContent || '').trim();
    const foto = $('#fotoProfissional');
    const temFoto = foto && !foto.hidden && foto.getAttribute('src');
    const cidade = [valor('pCidade'), valor('pEstado')].filter(Boolean).join(', ');
    const anos = Number(valor('pExperienciaAnos'));
    const detalhes = [cidade, anos > 0 ? `${anos} ${anos === 1 ? 'ano' : 'anos'} de experiência` : ''].filter(Boolean);
    const disponivel = $('#pDisponivel')?.checked;
    const links = [linkExterno('pPortfolio', 'Portfólio'), linkExterno('pGithub', 'GitHub'), linkExterno('pLinkedin', 'LinkedIn')].filter(Boolean).join('');
    const resumo = valor('pResumo');
    capa.innerHTML = `<div class="perfil-capa__faixa" aria-hidden="true"></div>
      <div class="perfil-capa__corpo">
        <span class="perfil-capa__avatar">${temFoto ? `<img src="${esc(foto.getAttribute('src'))}" alt="">` : esc((nome.charAt(0) || '·').toUpperCase())}</span>
        <div class="perfil-capa__acoes">
          <button type="button" class="btn btn-primary btn-small" data-capa="editar">Editar dados</button>
        </div>
        <h2 class="perfil-capa__nome">${esc(nome || 'Seu perfil')}</h2>
        <p class="perfil-capa__titulo">${esc(valor('pTituloProfissional') || 'Título profissional não informado')}</p>
        ${detalhes.length ? `<p class="perfil-capa__meta">${detalhes.map(esc).join(' · ')}</p>` : ''}
        ${disponivel ? '<p class="perfil-capa__selo">Disponível para oportunidades</p>' : ''}
        ${links ? `<p class="perfil-capa__links">${links}</p>` : ''}
        ${resumo ? `<div class="perfil-capa__sobre"><h3>Sobre</h3><p>${esc(resumo)}</p></div>` : ''}
      </div>`;
  }

  function iniciar() {
    const capa = montarLayout();
    if (!capa) return;
    const redesenhar = () => desenharCapa(capa);
    redesenhar();
    capa.addEventListener('click', e => {
      const b = e.target.closest('[data-capa]');
      if (!b) return;
      const abrir = $('.perfil-secao__abrir[aria-controls="formPerfil"]');
      if (abrir && abrir.getAttribute('aria-expanded') !== 'true') abrir.click();
      $('#formPerfil')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      setTimeout(() => $('#formPerfil input:not([type=hidden])')?.focus({ preventScroll: true }), 300);
    });
    // Os campos são preenchidos pela API depois do carregamento e mudam ao salvar.
    d.addEventListener('perfil:pronto', () => setTimeout(redesenhar, 0));
    d.addEventListener('perfil:alterado', () => setTimeout(redesenhar, 600));
    $('#formPerfil')?.addEventListener('submit', () => setTimeout(redesenhar, 800));
    const foto = $('#fotoProfissional');
    if (foto) new MutationObserver(redesenhar).observe(foto, { attributes: true, attributeFilter: ['src', 'hidden'] });
    const nome = $('#userName');
    if (nome) new MutationObserver(redesenhar).observe(nome, { childList: true, characterData: true, subtree: true });
    $('.nav-item[data-tab="perfil"]')?.addEventListener('click', () => setTimeout(redesenhar, 0));
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
