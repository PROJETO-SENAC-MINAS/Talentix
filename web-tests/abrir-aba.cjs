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
