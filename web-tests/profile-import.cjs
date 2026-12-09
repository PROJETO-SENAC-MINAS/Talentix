/* Regressões da revisão: grupos, itens, consentimento, erros e reflow. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');
const {audit} = require('./axe.cjs');const {abrirAba,abrirFormulario}=require('./abrir-aba.cjs');
process.env.A11Y_REPORT = 'profile';
const root = path.resolve(__dirname, '..');
const out = process.env.TEST_RESULTS_DIR || path.join(root, 'test-results');
const mime = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript'};
const server = http.createServer((req, res) => {
  const filename = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if (!filename.startsWith(root + path.sep) || !mime[path.extname(filename)]) {
    res.writeHead(404); res.end(); return;
  }
  fs.readFile(filename, (error, data) => {
    res.writeHead(error ? 404 : 200, {'Content-Type': mime[path.extname(filename)]});
    res.end(error ? '' : data);
  });
});
const controls = ['impPerfil', 'impExperiencias', 'impFormacoes', 'impCertificados', 'impProjetos', 'impHabilidades', 'impIdiomas'];
const fixture = {
  versao: 3,
  perfil: {titulo_profissional:'Analista de qualidade', cidade:'Contagem', estado:'MG', github_url:'https://github.com/exemplo', portfolio_url:'https://novo.example.com'},
  experiencias: [{empresa:'Empresa A',cargo:'Assistente',data_inicio:'2025-01-01'}, {empresa:'Empresa B',cargo:'Analista',data_inicio:'2026-01-01',atual:true}],
  formacoes: [{instituicao:'Escola A',curso:'Sistemas'}, {instituicao:'Escola B',curso:'Testes'}],
  certificados: [{instituicao:'IFMG',curso:'Python Avançado',nivel:'Certificado'}, {instituicao:'IFRS',curso:'Java Básico',nivel:'Certificado'}],
  projetos: [{titulo:'Talentix',descricao:'Plataforma de empregos'}, {titulo:'Biblioteca',descricao:'Gestão de empréstimos'}],
  habilidades: [{nome:'Python'}, {nome:'SQL'}],
  idiomas: [{idioma:'Inglês',nivel:'intermediario'}, {idioma:'Espanhol',nivel:'basico'}],
};

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const front = 'http://127.0.0.1:' + server.address().port;
  let browser;
  const errors = [];
  const cases = [];
  fs.mkdirSync(out, {recursive:true});
  try {
    browser = await chromium.launch({executablePath:process.env.TEST_CHROMIUM_EXECUTABLE || undefined, args:['--no-sandbox']});
    for (const [width, height] of [[1440,900], [768,900], [390,844], [683,450]]) {
      const context = await browser.newContext({viewport:{width,height}});
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      let extracted = structuredClone(fixture);
      const applied = [];
      let reject = false;
      const candidate = {ID_Candidatos:'c-ui',ID_Usuarios:'u-ui',Nome:'Candidato de teste',Disponivel:true,PortfolioUrl:'https://atual.example.com',Modalidades:['remoto'],TiposContrato:['CLT'],HabilidadesComportamentais:['Comunicação']};
      const curriculum = {ID_Curriculos:'cv-ui',Titulo:'Currículo de teste',ArquivoUrl:'/uploads/curriculos/teste.pdf',Principal:true,ImportacaoStatus:3,Versao:2,Ativo:true};
      await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin === front) return route.continue();
        if (url.origin !== 'http://127.0.0.1:8000') return route.abort();
        let data = [];
        if (url.pathname === '/auth/me') data = {id_usuario:'u-ui',tipo_usuario:'candidato',Nome:'Candidato de teste'};
        else if (url.pathname === '/candidatos/me') data = candidate;
        else if (url.pathname === '/candidatos/c-ui/profissional') data = {
          perfil:candidate,completude:27,itens:[{ID_Item:'curso-antigo',Tipo:'curso',Titulo:'Curso já cadastrado',Instituicao:'SENAC',Descricao:'Descrição preservada',Url:'https://example.com/curso'},{ID_Item:'projeto-antigo',Tipo:'projeto',Titulo:'Projeto já cadastrado'}],idiomas:[],habilidades:[],experiencias:[],formacoes:[],faltantes:[
            {campo:'Foto de perfil',peso:5},{campo:'Experiência profissional',peso:10},
            {campo:'Formação acadêmica',peso:10},{campo:'Idioma',peso:3},
          ],
        };
        else if (url.pathname === '/candidatos/c-ui/curriculos') data = [curriculum];
        else if (url.pathname === '/candidatos/c-ui/curriculos/historico') data = [{...curriculum,CandidaturasEnviadas:1},{...curriculum,ID_Curriculos:'cv-old',Titulo:'Versão anterior',Versao:1,Ativo:false,Principal:false,CandidaturasEnviadas:2}];
        else if (url.pathname === '/curriculos/cv-ui' && route.request().method() === 'PUT') {curriculum.Titulo = route.request().postDataJSON().titulo; data = curriculum;}
        else if (url.pathname === '/vagas/busca') data = {resultados:[],total:21,pagina:Number(url.searchParams.get('pagina')),por_pagina:20};
        else if (url.pathname === '/curriculos/cv-ui/importacao') data = {ID_Status_Processamento_IA:3,DadosExtraidos:extracted};
        else if (url.pathname === '/curriculos/cv-ui/importacao/aplicar') {
          const payload = route.request().postDataJSON();
          applied.push(payload);
          if (reject) return route.fulfill({status:422,contentType:'application/json',body:JSON.stringify({detail:'Revise o dado identificado antes de confirmar.'})});
          const map = {titulo_profissional:'TituloProfissional',cidade:'Cidade',estado:'Estado',github_url:'GithubUrl',portfolio_url:'PortfolioUrl'};
          for (const key of payload.selecionados.perfil) {
            if (payload.sobrescrever_perfil || !candidate[map[key]]) candidate[map[key]] = extracted.perfil[key];
          }
          data = {importados:{perfil:payload.selecionados.perfil.length}};
        } else if (url.pathname === '/vagas/busca') data = {resultados:[],total:0,pagina:1,total_paginas:1};
        return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
      });
      await page.goto(front + '/html/dashboard-candidato.html');
      await abrirAba(page,'perfil');
      await page.locator('#completudeTexto').filter({hasText:'27%'}).waitFor();
      await page.locator('[data-revisar-importacao]').first().waitFor();
      await page.locator('#secaoFormacaoAcademica #listaCursosAcademicos').filter({hasText:'Curso já cadastrado'}).waitFor();
      assert.ok(!(await page.locator('#secaoProjetos').textContent()).includes('Curso já cadastrado'));
      assert.equal(await page.locator('#itemTipo').count(), 0);
      await page.locator('#listaCursosAcademicos [data-editar-item]').click();
      assert.equal(await page.locator('#fTipo').inputValue(), 'curso');
      assert.equal(await page.locator('#fItemId').inputValue(), 'curso-antigo');
      assert.equal(await page.locator('#fDescricao').inputValue(), 'Descrição preservada');
      assert.equal(await page.locator('#fUrl').inputValue(), 'https://example.com/curso');
      await page.locator('#cancelarFormacao').click();
      assert.equal(await page.locator('#fItemId').inputValue(), '');
      assert.equal(await page.locator('#formCurriculo').count(), 1);
      assert.equal(await page.locator('#tab-curriculo,#tab-formacao').count(), 0);
      assert.equal(await page.locator('#tab-perfil .perfil-principal > .card:not(.perfil-capa)').first().getAttribute('id'), 'secaoCurriculos');
      assert.equal(await page.locator('main > :last-child').getAttribute('class'), 'page-footer');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      // Layout do protótipo 2026: as pendências ficam na coluna lateral do perfil, uma por linha.
      assert.equal(await page.locator('.perfil-lateral #perfilFaltantes').count(), 1, 'Pendências ficam na coluna lateral.');
      const photo = await page.locator('#formFoto').evaluate(form => ({
        gap:form.querySelector('button[type="submit"]').getBoundingClientRect().top - (form.querySelector('.file-picker') || form.querySelector('input')).getBoundingClientRect().bottom,
        next:form.nextElementSibling.getBoundingClientRect().top - form.getBoundingClientRect().bottom,
      }));
      assert.ok(photo.gap >= 16 && photo.next >= 20, 'Foto e próximo formulário têm espaço.');
      await page.locator('.page-footer').scrollIntoViewIfNeeded();
      const bottom = await page.evaluate(() => ({gap:document.documentElement.scrollHeight - (document.querySelector('.page-footer').getBoundingClientRect().bottom + scrollY),height:document.documentElement.scrollHeight,body:document.body.scrollHeight,scrollY,rects:['.app','.sidebar','.content','.page-footer'].map(s=>({s,rect:document.querySelector(s).getBoundingClientRect().toJSON()}))}));
      await page.screenshot({path:path.join(out,'perfil-bottom-'+width+'.png')});
      assert.ok(bottom.gap <= 32, 'Sem rolagem vazia depois do rodapé: '+JSON.stringify(bottom));
      await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}));
      await page.screenshot({path:path.join(out,'perfil-final-'+width+'.png')});
      if (width === 1440 || width === 390) await audit(page, 'perfil-organizado-'+width);
      if (width === 390) {
        const normalBackground = await page.locator('#gerarCurriculoTalentix').evaluate(el => getComputedStyle(el).backgroundColor);
        await page.evaluate(()=>{const b=document.querySelector('.a11y-toolbar__toggle');if(b&&b.getAttribute('aria-expanded')!=='true')b.click();});await page.locator('[aria-label="Alternar alto contraste"]').click();
        await audit(page, 'perfil-alto-contraste');
        await page.evaluate(()=>{const b=document.querySelector('.a11y-toolbar__toggle');if(b&&b.getAttribute('aria-expanded')!=='true')b.click();});await page.locator('[aria-label="Alternar alto contraste"]').click();
        assert.equal(await page.locator('#gerarCurriculoTalentix').evaluate(el => getComputedStyle(el).backgroundColor), normalBackground, 'O contraste dos botões deve voltar imediatamente após trocar a preferência.');
        await page.evaluate(()=>{const b=document.querySelector('.a11y-toolbar__toggle');if(b&&b.getAttribute('aria-expanded')!=='true')b.click();});await page.locator('[aria-label="Alternar texto ampliado"]').click();
        await audit(page, 'perfil-texto-ampliado');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.evaluate(()=>{const b=document.querySelector('.a11y-toolbar__toggle');if(b&&b.getAttribute('aria-expanded')!=='true')b.click();});await page.locator('[aria-label="Alternar texto ampliado"]').click();
      }

      await page.locator('[data-revisar-importacao]').first().click();
      await page.locator('#modalImportarCurriculo[open]').waitFor();
      assert.equal(await page.locator('#curriculoImportacaoId').inputValue(), 'cv-ui');
      for (const id of controls) assert.equal(await page.locator('#'+id).isChecked(), true);
      const github = page.locator('input[data-campo="github_url"]');
      await github.uncheck();
      assert.equal(await page.locator('#impPerfil').evaluate(el => el.indeterminate), true);
      await page.locator('#impPerfil').check();
      assert.equal(await github.isChecked(), true);
      await page.locator('#impPerfil').uncheck();
      assert.equal(await page.locator('input[data-secao="perfil"]:checked').count(), 0);
      await github.focus(); await page.keyboard.press('Space');
      assert.equal(await github.isChecked(), true);
      assert.equal(await page.locator('#impPerfil').evaluate(el => el.indeterminate), true);
      await page.locator('input[data-secao="habilidades"][data-indice="0"]').uncheck();
      assert.equal(await page.locator('#impHabilidades').evaluate(el => el.indeterminate), true);
      await page.locator('#impFormacoes').uncheck();
      assert.equal(await page.locator('#impCertificados').isChecked(), true, 'Desmarcar formação preserva certificados.');
      await page.locator('input[data-secao="certificados"][data-indice="0"]').uncheck();
      assert.equal(await page.locator('#impCertificados').evaluate(el => el.indeterminate), true);
      await page.locator('#impProjetos').uncheck();
      assert.equal(await page.locator('input[data-secao="certificados"]:checked').count(), 1, 'Projetos e certificados têm seleções independentes.');
      const before = await page.locator('#pGithub').inputValue();
      assert.equal(before, '', 'Nenhum dado aplicado sem confirmação.');
      await page.screenshot({path:path.join(out,'revisao-final-'+width+'.png')});
      if (width === 1440 || width === 390) await audit(page, 'revisao-seletiva-'+width);
      const buttonBox = await page.locator('#btnAplicarCurriculo').boundingBox();
      assert.ok(buttonBox.y >= 0 && buttonBox.y + buttonBox.height <= height, 'A confirmação permanece acessível na janela.');
      reject = true;
      await page.locator('#btnAplicarCurriculo').click();
      await page.locator('#curriculoImportacaoErro').filter({hasText:'Revise o dado'}).waitFor();
      assert.equal(await page.locator('#modalImportarCurriculo').isVisible(), true);
      assert.equal(await github.isChecked(), true);
      assert.equal(await page.locator('#btnAplicarCurriculo').isEnabled(), true);
      const payload = applied[0];
      assert.equal(payload.versao_revisao, 2);
      assert.deepEqual(payload.selecionados, {perfil:['github_url'],experiencias:[0,1],formacoes:[],certificados:[1],projetos:[],habilidades:[1],idiomas:[0,1]});
      assert.equal(payload.importar_certificados, true);
      assert.equal(payload.importar_projetos, false);
      assert.equal(payload.importar_perfil, true, 'Grupo parcial também importa seus itens.');
      assert.equal(payload.importar_formacoes, false);
      reject = false;
      await page.locator('#btnAplicarCurriculo').click();
      await page.locator('#modalImportarCurriculo').waitFor({state:'hidden'});
      await page.waitForFunction(() => document.querySelector('#pGithub').value === 'https://github.com/exemplo');
      assert.equal(await page.locator('#pPortfolio').inputValue(), 'https://atual.example.com');

      await page.locator('[data-revisar-importacao]').first().click();
      await page.locator('#modalImportarCurriculo[open]').waitFor();
      for (const id of controls) await page.locator('#'+id).uncheck();
      assert.equal(await page.locator('#btnAplicarCurriculo').isDisabled(), true);
      const sent = applied.length;
      await page.locator('#formAplicarCurriculo').evaluate(form => form.requestSubmit());
      assert.equal(applied.length, sent, 'Não envia importação vazia.');
      await page.locator('#cancelarImportacaoCurriculo').click();
      extracted.idiomas = [];
      await page.locator('[data-revisar-importacao]').first().click();
      await page.locator('#modalImportarCurriculo[open]').waitFor();
      assert.equal(await page.locator('#impIdiomas').isDisabled(), true);
      assert.equal(await page.locator('#impIdiomas').isChecked(), false);
      assert.equal(await page.locator('#impSobrescrever').isChecked(), false);
      assert.equal(await page.locator('#curriculoImportacaoErro').isHidden(), true);
      await page.locator('#btnAplicarCurriculo').click();
      await page.locator('#modalImportarCurriculo').waitFor({state:'hidden'});
      const complete = applied.at(-1);
      assert.deepEqual(complete.selecionados.experiencias, [0,1]);
      assert.deepEqual(complete.selecionados.formacoes, [0,1]);
      assert.deepEqual(complete.selecionados.certificados, [0,1]);
      assert.deepEqual(complete.selecionados.projetos, [0,1]);
      assert.deepEqual(complete.selecionados.habilidades, [0,1]);
      assert.equal(complete.importar_perfil, true);
      assert.equal(complete.importar_idiomas, false);
      extracted = {...structuredClone(fixture), versao:1};
      await page.locator('[data-revisar-importacao]').first().click();
      await page.locator('#modalImportarCurriculo[open]').waitFor();
      assert.ok((await page.locator('#curriculoImportacaoResumo').textContent()).includes('reinicie a API'));
      assert.equal(await page.locator('#btnAplicarCurriculo').isDisabled(), true, 'Não envia índices de uma revisão incompatível.');
      const beforeOld = applied.length;
      await page.locator('#formAplicarCurriculo').evaluate(form => form.requestSubmit());
      assert.equal(applied.length, beforeOld);
      await page.locator('#cancelarImportacaoCurriculo').click();
      extracted = structuredClone(fixture);
      await abrirFormulario(page,'#formPerfil');await page.locator('#pTituloProfissional').fill('Alteração ainda não salva');
      await page.locator('#visualizarPerfil').click();
      await page.locator('#modalPerfilSalvo[open]').waitFor();
      const estudos = page.locator('#previaPerfilSalvo section').filter({has:page.getByRole('heading',{name:'Formação acadêmica e cursos',exact:true})});
      assert.ok((await estudos.textContent()).includes('Curso já cadastrado'));
      assert.ok(!(await page.locator('#previaPerfilSalvo').textContent()).includes('Alteração ainda não salva'));
      if (width === 390 || width === 1440) await audit(page, 'previa-perfil-' + width);
      await page.keyboard.press('Escape');
      await page.locator('#verHistoricoCurriculos').click();
      await page.locator('#modalHistoricoCurriculos[open]').waitFor();
      await page.locator('#historicoCurriculos').filter({hasText:'Arquivada'}).waitFor();
      if (width === 390 || width === 1440) await audit(page, 'historico-versoes-' + width);
      await page.keyboard.press('Escape');
      await page.locator('[data-nome-curriculo]').click();
      await page.locator('#nomeCurriculoTexto').fill('Versão para tecnologia');
      if (width === 390) await audit(page, 'nome-versao');
      await page.locator('#formNomeCurriculo button[type="submit"]').click();
      await page.locator('#listaCurriculos').filter({hasText:'Versão para tecnologia'}).waitFor();
      assert.equal(curriculum.Principal,true);
      await page.goto(front + '/html/dashboard-candidato.html?cargo=Analista&pagina=2');
      await page.locator('#paginaAtual').filter({hasText:'Página 2 de 2'}).waitFor();
      await page.reload();
      await page.locator('#paginaAtual').filter({hasText:'Página 2 de 2'}).waitFor();
      await abrirAba(page,'notificacoes');
      await page.locator('#listaNotificacoes .empty-state').waitFor();
      assert.ok(await page.evaluate(() => document.querySelector('.page-footer').getBoundingClientRect().top - document.querySelector('#tab-notificacoes').getBoundingClientRect().bottom < 40));
      await abrirAba(page,'seguranca');
      assert.equal(await page.locator('main > :last-child').getAttribute('class'), 'page-footer');
      await context.close();
      cases.push({width,height,passed:true});
    }
    assert.deepEqual(errors, []);
    console.log('Perfil e importação: grupos e itens sincronizados, confirmação, erros, teclado e quatro tamanhos aprovados.');
  } finally {
    fs.writeFileSync(path.join(out,'profile-import.json'), JSON.stringify({cases,errors}, null, 2));
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
