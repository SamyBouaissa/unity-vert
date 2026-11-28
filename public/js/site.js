// Unity Vert : menu mobile, visionneuse photos, formulaire de contact
(() => {
  const ICON = (name) => `<svg aria-hidden="true"><use href="/img/icons.svg#${name}"/></svg>`;

  /* Menu mobile */
  const menuBtn = document.querySelector('.menu-btn');
  const nav = document.getElementById('menu');
  if (menuBtn && nav) {
    const setOpen = (open) => {
      nav.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
      menuBtn.querySelector('use').setAttribute('href', `/img/icons.svg#${open ? 'close' : 'menu'}`);
    };
    menuBtn.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); menuBtn.focus(); } });
    document.addEventListener('click', (e) => {
      const path = e.composedPath();
      if (nav.classList.contains('open') && !path.includes(nav) && !path.includes(menuBtn)) setOpen(false);
    });
  }

  /* Visionneuse photos */
  let box, img, caption, count, items = [], index = 0, lastFocus = null;

  function buildBox() {
    box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Photo agrandie');
    box.innerHTML = `
      <span class="lb-count"></span>
      <button class="lb-btn lb-close" type="button" aria-label="Fermer">${ICON('close')}</button>
      <button class="lb-btn lb-prev" type="button" aria-label="Photo précédente">${ICON('prev')}</button>
      <figure><img alt=""><figcaption></figcaption></figure>
      <button class="lb-btn lb-next" type="button" aria-label="Photo suivante">${ICON('next')}</button>`;
    img = box.querySelector('img');
    caption = box.querySelector('figcaption');
    count = box.querySelector('.lb-count');
    box.querySelector('.lb-close').addEventListener('click', close);
    box.querySelector('.lb-prev').addEventListener('click', () => show(index - 1));
    box.querySelector('.lb-next').addEventListener('click', () => show(index + 1));
    box.addEventListener('click', (e) => { if (e.target === box || e.target.tagName === 'FIGURE') close(); });

    let startX = null;
    box.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
      startX = null;
    });
    document.body.appendChild(box);
  }

  function show(i) {
    index = (i + items.length) % items.length;
    const a = items[index];
    img.src = a.href;
    img.alt = a.querySelector('img')?.alt || '';
    caption.textContent = a.dataset.caption || '';
    count.textContent = `${index + 1} / ${items.length}`;
    const multi = items.length > 1;
    box.querySelector('.lb-prev').hidden = !multi;
    box.querySelector('.lb-next').hidden = !multi;
    // Précharge la suivante
    if (multi) new Image().src = items[(index + 1) % items.length].href;
  }

  function open(a) {
    items = [...a.closest('[data-gallery]').querySelectorAll('a[data-lightbox]')];
    if (!box) buildBox();
    lastFocus = document.activeElement;
    box.hidden = false;
    document.body.style.overflow = 'hidden';
    show(items.indexOf(a));
    box.querySelector('.lb-close').focus();
  }

  function close() {
    box.hidden = true;
    img.removeAttribute('src');
    document.body.style.overflow = '';
    lastFocus?.focus();
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-lightbox]');
    if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    open(a);
  });
  document.addEventListener('keydown', (e) => {
    if (!box || box.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });

  /* Formulaire de contact (Web3Forms : le message part directement par email) */
  const form = document.getElementById('contact-form');
  if (form) {
    const status = form.querySelector('.form-status');
    const success = form.querySelector('.form-success');
    const button = form.querySelector('button[type="submit"]');

    form.addEventListener('input', (e) => e.target.classList.remove('invalid'));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      status.textContent = '';
      status.classList.remove('error');

      const invalid = [...form.querySelectorAll('[required]')].filter((el) => !el.checkValidity());
      invalid.forEach((el) => el.classList.add('invalid'));
      if (invalid.length) {
        status.textContent = invalid.some((el) => el.type === 'checkbox')
          ? 'Merci de cocher la case de consentement et de remplir les champs marqués *.'
          : 'Merci de remplir correctement les champs marqués *.';
        status.classList.add('error');
        invalid[0].focus();
        return;
      }

      const data = Object.fromEntries(new FormData(form));
      if (data.botcheck) return; // robot
      data.subject = `Nouvelle demande de devis : ${data.name}`;
      data.replyto = data.email;

      button.disabled = true;
      button.textContent = 'Envoi en cours...';
      try {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || !out.success) throw new Error(out.message || 'Erreur');
        form.reset();
        [...form.children].forEach((el) => { if (el !== success) el.hidden = true; });
        success.hidden = false;
        success.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch {
        const tel = document.querySelector('[data-href="tel:site.telephone"]');
        status.innerHTML = `Le message n'a pas pu partir. Réessayez, ou appelez-nous${tel ? ` au <a href="${tel.getAttribute('href')}">${tel.textContent.trim() || 'téléphone'}</a>` : ''}.`;
        status.classList.add('error');
      } finally {
        button.disabled = false;
        button.textContent = 'Envoyer ma demande';
      }
    });
  }
})();
