/* TALENTIX — totais reais da plataforma (vagas, empresas, candidatos) na página inicial e no login.
   O bloco começa oculto e só aparece se a API responder: nunca mostra números inventados. */
(() => {
  const blocos = document.querySelectorAll('[data-numeros-publicos]');
  if (typeof API_BASE_URL === 'undefined') return;
  document.querySelectorAll('[data-link-vagas-publicas]').forEach(link => { link.href = API_BASE_URL + '/p/vagas'; });
  if (!blocos.length) return;
  fetch(API_BASE_URL + '/publico/numeros', {credentials: 'omit'})
    .then(resposta => resposta.ok ? resposta.json() : Promise.reject(new Error('indisponível')))
    .then(dados => {
      blocos.forEach(bloco => {
        bloco.querySelectorAll('[data-numero]').forEach(campo => {
          const valor = Number(dados[campo.dataset.numero]);
          if (!Number.isFinite(valor)) return;
          campo.textContent = valor.toLocaleString('pt-BR');
          const rotulo = campo.nextElementSibling;
          if (rotulo?.dataset.singular) rotulo.textContent = valor === 1 ? rotulo.dataset.singular : rotulo.dataset.plural;
        });
        bloco.hidden = false;
      });
    })
    .catch(() => { /* Sem API, a página segue sem os números. */ });
})();
