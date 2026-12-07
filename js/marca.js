/* Movimento da marca: revelação ao rolar, inclinação dos cards e da cena 3D.
   Tudo é opcional: sem JavaScript ou com movimento reduzido, a página continua completa. */
(() => {
  const root = document.documentElement;
  const reduz = () => matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.reducedMotion === 'true';
  root.classList.add('tx-js');

  // 1) Revelação ao entrar na tela
  const alvos = [...document.querySelectorAll('.tx-reveal')];
  if (!alvos.length) return iniciarInclinacao();
  if (reduz() || !('IntersectionObserver' in window)) {
    alvos.forEach(el => el.classList.add('is-visible'));
  } else {
    const io = new IntersectionObserver(entradas => {
      for (const e of entradas) if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    alvos.forEach(el => io.observe(el));
    // Rede de segurança: nada fica escondido se o observador falhar.
    setTimeout(() => alvos.forEach(el => el.classList.add('is-visible')), 4000);
  }
  iniciarInclinacao();

  // 2) Inclinação suave seguindo o ponteiro
  function iniciarInclinacao() {
    if (reduz() || !matchMedia('(hover: hover)').matches) return;
    // Cards: até 5° de inclinação
    document.querySelectorAll('.tilt').forEach(card => {
      let quadro = 0;
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        cancelAnimationFrame(quadro);
        quadro = requestAnimationFrame(() => {
          card.style.setProperty('--ry', (px * 8).toFixed(2) + 'deg');
          card.style.setProperty('--rx', (-py * 8).toFixed(2) + 'deg');
        });
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
    // Cena 3D: acompanha o ponteiro em toda a seção
    document.querySelectorAll('[data-stage]').forEach(host => {
      const tilt = host.querySelector('.stage__tilt');
      if (!tilt) return;
      const area = host.closest('[data-stage-area]') || host;
      area.addEventListener('pointermove', e => {
        const r = area.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        tilt.style.setProperty('--tilt-y', (px * 16).toFixed(2) + 'deg');
        tilt.style.setProperty('--tilt-x', (-py * 12).toFixed(2) + 'deg');
      });
      area.addEventListener('pointerleave', () => {
        tilt.style.setProperty('--tilt-x', '0deg');
        tilt.style.setProperty('--tilt-y', '0deg');
      });
    });
  }
})();
