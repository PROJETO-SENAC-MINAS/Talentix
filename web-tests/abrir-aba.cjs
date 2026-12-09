/* Abre uma aba dos painéis em qualquer largura.
   No celular (até 767 px) só as 4 primeiras abas ficam na barra de baixo; as outras
   ficam em "Mais". Os testes usam esta função para chegar em qualquer aba. */
async function abrirAba(page, aba) {
  const botao = page.locator(`.nav-item[data-tab="${aba}"]`);
  if (!(await botao.isVisible())) {
    const mais = page.locator('.nav-mais');
    if (await mais.isVisible()) await mais.click();
  }
  await botao.click();
}
module.exports = {abrirAba};

/* Perfil do candidato: os formulários grandes ficam fechados até a pessoa tocar no botão
   da seção ("Editar dados do perfil", "Adicionar projeto"...). Abre se estiver fechado. */
async function abrirFormulario(page, seletor) {
  const form = page.locator(seletor);
  if (await form.isVisible()) return;
  const id = await form.getAttribute('id');
  await page.locator(`.perfil-secao__abrir[aria-controls="${id}"]`).click();
  await form.waitFor({state:'visible'});
}
module.exports.abrirFormulario = abrirFormulario;
