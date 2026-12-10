/* Perfil em uma tela; usa somente a sessão e dados oficiais retornados pela API. */
document.addEventListener('DOMContentLoaded', () => {
  const {$, esc, api, toast} = Talentix;
  const ic = (nome) => window.TalentixUI ? TalentixUI.ic(nome) : '';
  let candidato, itens = [], idiomas = [], atualizarTimer;
  const limites = {pTituloProfissional:150,pResumo:5000,pCidade:100,pLinkedin:300,pGithub:300,pPortfolio:300,expEmpresa:150,expCargo:150,expDescricao:5000,fInstituicao:200,fCurso:200,hNome:100,cvTitulo:150};
  for (const [id, n] of Object.entries(limites)) if ($('#'+id)) $('#'+id).maxLength = n;
  ['pLinkedin','pGithub','pPortfolio'].forEach(id => $('#'+id).pattern = 'https?://.*');
  $('#pPretensaoSalarial').max = '99999999.99';
  $('#pEstado').pattern = '[Aa][CcLlMmPp]|[Bb][Aa]|[Cc][Ee]|[Dd][Ff]|[Ee][Ss]|[Gg][Oo]|[Mm][AaGgSsTt]|[Pp][AaBbEeIiRr]|[Rr][JjNnOoRrSs]|[Ss][CcEePp]|[Tt][Oo]';
  $('#pSoftSkills').addEventListener('input',()=> {
    const skills=$('#pSoftSkills').value.split(',').map(s=>s.trim()).filter(Boolean);
    $('#pSoftSkills').setCustomValidity(skills.length>30 || skills.some(s=>s.length>100) ? 'Use até 30 habilidades, com até 100 caracteres cada.' : '');
  });

  const NIVEIS_IDIOMA = {basico:'Básico', intermediario:'Intermediário', avancado:'Avançado', fluente:'Fluente', nativo:'Nativo'};
  // Cartão de site/projeto: barra de navegador com o domínio, descrição e ações.
  function dominioDe(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
  }
  function cartaoSiteHtml(i) {
    const url = i.Url ? Talentix.safeUrl(i.Url) : '';
    const dominio = url ? dominioDe(url) : '';
    const id = esc(i.ID_Item);
    return `<article class="site-card">
      <div class="site-card__chrome" aria-hidden="true"><span></span><span></span><span></span><b>${esc(dominio || 'sem endereço publicado')}</b></div>
      <div class="site-card__body">
        <h3 class="site-card__title">${esc(i.Titulo)}</h3>
        ${i.Instituicao ? `<p class="site-card__meta">${esc(i.Instituicao)}</p>` : ''}
        ${i.Descricao ? `<p class="site-card__desc">${esc(i.Descricao)}</p>` : ''}
      </div>
      <div class="site-card__actions">
        ${url && dominio ? `<a class="btn btn-secondary btn-small" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Visitar site<span class="visually-hidden"> ${esc(dominio)} (abre em nova aba)</span></a>` : ''}
        <button type="button" class="btn btn-secondary btn-small" data-editar-item="${id}">Editar projeto</button>
        <button type="button" class="btn-danger-ghost btn-small" data-remover-item="${id}">Remover projeto</button>
      </div>
    </article>`;
  }

  async function atualizar() {
    if (!candidato) return;
    const d = await api(`/candidatos/${candidato}/profissional`);
    const completude = Number.isFinite(Number(d.completude)) ? Number(d.completude) : 0;
    $('#completudeTexto').textContent = `Completude do perfil: ${completude}%`;
    $('#completudeBarra').value = completude;
    d.faltantes = Array.isArray(d.faltantes) ? d.faltantes : [];
    $('#perfilFaltantes').innerHTML = d.faltantes.map(f => `<li><span>${esc(f.campo)}</span><strong>+${esc(f.peso)}%</strong></li>`).join('');
    $('#perfilFaltantes').hidden = !d.faltantes.length;
    $('#fotoProfissional').hidden = !d.perfil.FotoUrl;
    if (d.perfil.FotoUrl) $('#fotoProfissional').src = API_BASE_URL + d.perfil.FotoUrl;
    itens = d.itens; idiomas = d.idiomas;
    for (const [tipo, destino] of [['projeto','#listaItensProfissionais'],['curso','#listaCursosAcademicos']]) {
      const grupo = itens.filter(i => i.Tipo === tipo);
      if (tipo === 'projeto') {
        $(destino).innerHTML = grupo.map(cartaoSiteHtml).join('') || '<p class="empty-state">Nenhum projeto cadastrado.</p>';
        continue;
      }
      // Cursos no visual do protótipo: ícone, título, instituição e descrição; editar e remover como ícones.
      $(destino).innerHTML = grupo.map(i => `<article class="item"><span class="item__ic" aria-hidden="true">${ic('book')}</span><div class="item__m"><h3 class="item__t">${esc(i.Titulo)}</h3><p class="item__s">${esc(i.Instituicao || 'Curso')}</p>${i.Descricao ? `<p class="item__d">${esc(i.Descricao)}</p>` : ''}${i.Url ? `<a class="item__link" href="${esc(Talentix.safeUrl(i.Url))}" target="_blank" rel="noopener noreferrer">Abrir ${esc(i.Tipo)}</a>` : ''}</div><div class="item__acts"><button type="button" class="ebtn" data-editar-item="${esc(i.ID_Item)}" aria-label="Editar ${esc(i.Tipo)}: ${esc(i.Titulo)}" title="Editar">${ic('edit')}</button><button type="button" class="ebtn ebtn--perigo" data-remover-item="${esc(i.ID_Item)}" aria-label="Remover ${esc(i.Tipo)}: ${esc(i.Titulo)}" title="Remover">${ic('trash')}</button></div></article>`).join('');
    }
    $('#listaIdiomasProfissionais').innerHTML = idiomas.map(i => `<div class="lrow"><span class="item__ic" aria-hidden="true">${ic('lang')}</span><div class="lrow__m"><p class="lrow__t">${esc(i.Nome)}</p><p class="lrow__s">${esc(NIVEIS_IDIOMA[i.Nivel] || i.Nivel || '')}</p></div><div class="item__acts"><button type="button" class="ebtn" data-editar-idioma="${esc(i.ID_Candidato_Idiomas)}" aria-label="Editar ${esc(i.Nome)}" title="Editar">${ic('edit')}</button><button type="button" class="ebtn ebtn--perigo" data-remover-idioma="${esc(i.ID_Candidato_Idiomas)}" aria-label="Remover ${esc(i.Nome)}" title="Remover">${ic('trash')}</button></div></div>`).join('') || '<p class="empty-state">Nenhum idioma cadastrado.</p>';
  }
  const refresh = () => {clearTimeout(atualizarTimer); atualizarTimer = setTimeout(() => atualizar().catch(e => toast(e.message, true)), 100);};
  document.addEventListener('perfil:alterado', refresh);
  document.addEventListener('perfil:pronto', async e => {
    candidato = e.detail;
    try {
      const catalogo = await api('/idiomas');
      $('#idiomaCatalogo').innerHTML = '<option value="">Selecione um idioma</option>' + catalogo.map(i => `<option value="${esc(i.ID_Idiomas)}">${esc(i.Nome)}</option>`).join('');
      await atualizar();
    } catch(error) {toast(error.message, true);}
  });
  $('#formFoto').addEventListener('submit', async e => {
    e.preventDefault();
    const file = $('#fotoArquivo').files[0];
    if (!file || file.size > 5*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) {toast('Use JPG, PNG ou WebP de até 5 MB.', true); return;}
    const form = new FormData(); form.append('arquivo',file);
    try {await api('/uploads/foto-perfil',{method:'POST',body:form}); await atualizar(); toast('Foto atualizada.');} catch(error) {toast(error.message,true);}
  });
  $('#formItemProfissional').addEventListener('submit', async e => {
    e.preventDefault();
    if ($('#itemInicio').value && $('#itemFim').value && $('#itemInicio').value > $('#itemFim').value) {toast('Revise as datas do item.',true); return;}
    const id = $('#itemId').value;
    const payload = {tipo:'projeto',titulo:$('#itemTitulo').value.trim(),instituicao:$('#itemInstituicao').value.trim() || null,descricao:$('#itemDescricao').value.trim() || null,url:$('#itemUrl').value.trim() || null,data_inicio:$('#itemInicio').value || null,data_fim:$('#itemFim').value || null};
    try {await api(id ? `/itens-profissionais/${id}` : `/candidatos/${candidato}/itens`,{method:id ? 'PUT':'POST',body:JSON.stringify(payload)}); $('#formItemProfissional').reset(); $('#itemId').value = ''; await atualizar(); toast('Item salvo.');} catch(error) {toast(error.message,true);}
  });
  $('#cancelarItem').addEventListener('click', () => {$('#formItemProfissional').reset(); $('#itemId').value='';});
  for (const lista of ['#listaItensProfissionais','#listaCursosAcademicos']) $(lista).addEventListener('click', async e => {
    const alvo = e.target.closest('button'); if (!alvo) return;
    const id = alvo.dataset.editarItem || alvo.dataset.removerItem; if (!id) return;
    try {
      if (alvo.dataset.removerItem) {await api(`/itens-profissionais/${id}`,{method:'DELETE'}); await atualizar();}
      else {
        const i = itens.find(v => v.ID_Item === id);
        if (i.Tipo === 'curso') {document.dispatchEvent(new CustomEvent('curso:editar',{detail:i})); return;}
        $('#itemId').value = id;
        for (const [idCampo,key] of Object.entries({itemTitulo:'Titulo',itemInstituicao:'Instituicao',itemDescricao:'Descricao',itemUrl:'Url',itemInicio:'DataInicio',itemFim:'DataFim'})) $('#'+idCampo).value = i[key] || '';
        $('#itemTitulo').focus();
      }
    } catch(error) {toast(error.message,true);}
  });
  let idiomaEditado;
  $('#formIdioma').addEventListener('submit', async e => {
    e.preventDefault();
    try {await api(`/candidatos/${candidato}/idiomas${idiomaEditado ? '/'+idiomaEditado : ''}`,{method:idiomaEditado ? 'PUT':'POST',body:JSON.stringify({id_idioma:$('#idiomaCatalogo').value,nivel:$('#idiomaNivel').value})}); idiomaEditado=null; await atualizar(); toast('Idioma salvo.');} catch(error) {toast(error.message,true);}
  });
  $('#listaIdiomasProfissionais').addEventListener('click', async e => {
    const alvo = e.target.closest('button'); if (!alvo) return;
    try {
      if (alvo.dataset.removerIdioma) {await api(`/candidatos/${candidato}/idiomas/${alvo.dataset.removerIdioma}`,{method:'DELETE'}); await atualizar();}
      if (alvo.dataset.editarIdioma) {idiomaEditado=alvo.dataset.editarIdioma; const i=idiomas.find(i => i.ID_Candidato_Idiomas===idiomaEditado); $('#idiomaCatalogo').value=i.ID_Idiomas; $('#idiomaNivel').value=i.Nivel || 'basico'; $('#idiomaCatalogo').focus();}
    } catch(error) {toast(error.message,true);}
  });
  $('#gerarCurriculoTalentix').addEventListener('click', async e => {
    e.target.disabled = true;
    try {await api(`/candidatos/${candidato}/curriculo-talentix`,{method:'POST'}); document.dispatchEvent(new Event('curriculos:atualizar')); toast('PDF Talentix gerado. Abra a prévia ou baixe a nova versão.');} catch(error) {toast(error.message,true);} finally {e.target.disabled=false;}
  });
});
