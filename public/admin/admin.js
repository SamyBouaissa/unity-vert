// Espace d'administration Unity Vert
const $ = (sel, root = document) => root.querySelector(sel);

const state = {
  sections: [],
  fields: [],
  saved: {},      // valeurs enregistrées en base (clé absente = texte d'origine)
  drafts: {},     // modifications pas encore enregistrées (null = revenir au texte d'origine)
  canUndo: false,
  photos: [],
  tab: 'accueil',
};

const PHOTOS_TAB = { id: 'photos', label: 'Photos', preview: '/realisations' };

/* ---------------------------------------------------------------- API */

async function api(path, { method = 'GET', body, form } = {}) {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      'X-Requested-With': 'unity-vert-admin',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: form || (body ? JSON.stringify(body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login' && path !== '/api/me') {
    showLogin('Votre session a expiré, reconnectez-vous.');
    throw new Error('401');
  }
  if (!res.ok) throw new Error(data.error || 'Une erreur est survenue, réessayez.');
  return data;
}

/* ---------------------------------------------------------------- Rendu (identique au site) */

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function renderValue(type, value) {
  const v = String(value ?? '');
  if (type === 'multiline') {
    return v.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
  }
  if (type === 'list') return v.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => `<li>${escapeHtml(l)}</li>`).join('');
  return escapeHtml(v);
}

function telHref(phone) {
  let d = String(phone).replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = '+' + d.slice(2);
  if (d.startsWith('0')) d = '+33' + d.slice(1);
  return 'tel:' + d;
}

/* ---------------------------------------------------------------- Valeurs */

const fieldOf = (key) => state.fields.find((f) => f.key === key);
const savedValue = (key) => state.saved[key] ?? fieldOf(key).default;
function currentValue(key) {
  if (key in state.drafts) return state.drafts[key] === null ? fieldOf(key).default : state.drafts[key];
  return savedValue(key);
}

function setDraft(key, value) {
  const def = fieldOf(key).default;
  const v = value === null ? def : value;
  if (v === savedValue(key)) delete state.drafts[key];   // rien n'a changé
  else if (v === def) state.drafts[key] = null;          // retour au texte d'origine
  else state.drafts[key] = v;
  applyToPreview(key);
  updateSaveBar();
  updateTabs();
}

/* ---------------------------------------------------------------- Aperçu */

const iframe = $('#preview');

function previewDoc() {
  try { return iframe.contentDocument; } catch { return null; }
}

function applyToPreview(key) {
  const doc = previewDoc();
  if (!doc) return;
  const field = fieldOf(key);
  const value = currentValue(key);
  doc.querySelectorAll(`[data-edit="${key}"]`).forEach((el) => { el.innerHTML = renderValue(field.type, value); });
  doc.querySelectorAll(`[data-href="tel:${key}"]`).forEach((el) => el.setAttribute('href', telHref(value)));
  doc.querySelectorAll(`[data-href="mailto:${key}"]`).forEach((el) => el.setAttribute('href', 'mailto:' + value));
  doc.querySelectorAll(`[data-show-if="${key}"]`).forEach((el) => { el.hidden = !String(value).trim(); });
}

iframe.addEventListener('load', () => {
  Object.keys(state.drafts).forEach(applyToPreview);
  const doc = previewDoc();
  if (!doc) return;
  // Repère visuel : la zone modifiée clignote quand on tape
  const style = doc.createElement('style');
  style.textContent = '.uv-flash{outline:3px solid #e6a23c;outline-offset:4px;border-radius:4px;transition:outline-color .6s}';
  doc.head.appendChild(style);
  // Les liens de l'aperçu ne doivent pas faire quitter la page en cours
  doc.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (a && !a.hasAttribute('data-lightbox')) e.preventDefault();
  }, true);
});

function loadPreview(path) {
  const url = path + (path.includes('?') ? '&' : '?') + 'apercu=' + Date.now();
  iframe.src = url;
}

function flash(key) {
  const doc = previewDoc();
  const el = doc?.querySelector(`[data-edit="${key}"]`);
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.add('uv-flash');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('uv-flash'), 900);
}

/* ---------------------------------------------------------------- Onglets */

function allTabs() {
  const tabs = [...state.sections, PHOTOS_TAB];
  const order = ['accueil', 'prestations', 'realisations', 'photos', 'contact', 'site', 'mentions'];
  return order.map((id) => tabs.find((t) => t.id === id)).filter(Boolean);
}

function updateTabs() {
  const nav = $('#tabs');
  nav.innerHTML = '';
  for (const t of allTabs()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(t.id === state.tab));
    b.textContent = t.label;
    if (Object.keys(state.drafts).some((k) => fieldOf(k)?.section === t.id)) {
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.title = 'Modifications non enregistrées';
      b.appendChild(dot);
    }
    b.addEventListener('click', () => selectTab(t.id));
    nav.appendChild(b);
  }
}

function selectTab(id) {
  state.tab = id;
  updateTabs();
  const tab = allTabs().find((t) => t.id === id);
  if (id === 'photos') renderPhotos(); else renderFields(id);
  loadPreview(tab.preview);
  $('#panel').scrollTop = 0;
}

/* ---------------------------------------------------------------- Champs de texte */

const SECTION_INTRO = {
  site: 'Ces informations apparaissent sur toutes les pages (en-tête, pied de page, bouton Appeler, page Contact).',
  accueil: "Les textes de la page d'accueil. Les photos se gèrent dans l'onglet Photos.",
  prestations: 'Pour les listes, écrivez une prestation par ligne.',
  realisations: "Le texte en haut de la page des photos. Pour ajouter ou retirer des photos, allez dans l'onglet Photos.",
  contact: 'Les messages du formulaire arrivent directement par email.',
  mentions: 'Obligatoire pour un site professionnel. Remplacez les « À compléter ».',
};

function renderFields(sectionId) {
  const panel = $('#panel');
  const section = state.sections.find((s) => s.id === sectionId);
  panel.innerHTML = `<h2>${escapeHtml(section.label)}</h2><p class="panel-intro">${escapeHtml(SECTION_INTRO[sectionId] || '')}</p>`;

  for (const field of state.fields.filter((f) => f.section === sectionId)) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const id = 'f-' + field.key.replace(/\W/g, '-');
    const multi = field.type === 'multiline' || field.type === 'list';
    const hint = field.type === 'multiline' ? 'Laissez une ligne vide pour changer de paragraphe.' : '';
    wrap.innerHTML = `
      <label for="${id}">${escapeHtml(field.label)}${hint ? `<span class="hint">${hint}</span>` : ''}</label>
      ${multi ? `<textarea id="${id}" rows="${field.type === 'list' ? 6 : 5}"></textarea>`
        : `<input id="${id}" type="${field.type === 'email' ? 'email' : field.type === 'tel' ? 'tel' : 'text'}" ${field.type === 'tel' ? 'inputmode="tel"' : ''}>`}
      <div class="error-msg" hidden></div>
      <div class="field-foot"><button type="button" class="link-btn reset">Remettre le texte d'origine</button></div>`;
    const input = wrap.querySelector('input, textarea');
    const reset = wrap.querySelector('.reset');
    input.value = currentValue(field.key);

    const refresh = () => {
      wrap.classList.toggle('changed', field.key in state.drafts);
      reset.hidden = currentValue(field.key) === field.default;
    };
    input.addEventListener('input', () => {
      setDraft(field.key, input.value);
      wrap.querySelector('.error-msg').hidden = true;
      refresh();
      flash(field.key);
    });
    input.addEventListener('focus', () => flash(field.key));
    reset.addEventListener('click', () => {
      input.value = field.default;
      setDraft(field.key, null);
      refresh();
      flash(field.key);
    });
    refresh();
    panel.appendChild(wrap);
  }
}

/* ---------------------------------------------------------------- Enregistrement */

function updateSaveBar() {
  const n = Object.keys(state.drafts).length;
  const status = $('#save-status');
  status.textContent = n ? `${n} modification${n > 1 ? 's' : ''} pas encore en ligne` : 'Tout est enregistré';
  status.classList.toggle('dirty', n > 0);
  $('#save').disabled = n === 0;
  $('#discard').hidden = n === 0;
  $('#undo').hidden = n > 0 || !state.canUndo;
}

$('#save').addEventListener('click', async () => {
  const btn = $('#save');
  btn.disabled = true;
  btn.textContent = 'Enregistrement...';
  try {
    const data = await api('/api/content', { method: 'PUT', body: { changes: state.drafts } });
    applyContent(data);
    state.drafts = {};
    updateTabs();
    updateSaveBar();
    if (state.tab !== 'photos') renderFields(state.tab);
    toast('C’est en ligne ✔', true);
  } catch (err) {
    if (err.message !== '401') toast(err.message, false, true);
    btn.disabled = false;
  } finally {
    btn.textContent = 'Enregistrer';
  }
});

$('#discard').addEventListener('click', () => {
  if (!confirm('Abandonner les modifications pas encore enregistrées ?')) return;
  state.drafts = {};
  updateSaveBar();
  selectTab(state.tab);
});

$('#undo').addEventListener('click', async () => {
  if (!confirm('Revenir aux textes d’avant la dernière sauvegarde ?')) return;
  try {
    applyContent(await api('/api/undo', { method: 'POST' }));
    updateSaveBar();
    selectTab(state.tab);
    toast('Dernière sauvegarde annulée, le site est revenu en arrière.');
  } catch (err) {
    if (err.message !== '401') toast(err.message, false, true);
  }
});

window.addEventListener('beforeunload', (e) => {
  if (Object.keys(state.drafts).length) { e.preventDefault(); e.returnValue = ''; }
});

function applyContent(data) {
  state.sections = data.sections;
  state.fields = data.fields;
  state.saved = data.saved;
  state.canUndo = data.canUndo;
}

/* ---------------------------------------------------------------- Photos */

function renderPhotos() {
  const panel = $('#panel');
  panel.innerHTML = `
    <h2>Photos</h2>
    <p class="panel-intro">Les photos apparaissent sur la page Réalisations, et les 6 premières sur l'accueil. Chaque changement est en ligne tout de suite.</p>
    <label class="upload" id="drop">
      <input type="file" id="file" accept="image/*" multiple>
      <strong>+ Ajouter des photos</strong>
      <span>Depuis votre téléphone ou votre ordinateur. Elles sont réduites automatiquement.</span>
    </label>
    <p class="progress" id="progress" hidden></p>
    <ul class="photo-list" id="photo-list"></ul>`;

  const input = $('#file');
  input.addEventListener('change', () => uploadFiles([...input.files]));
  const drop = $('#drop');
  drop.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); drop.classList.add('drag'); } });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('drag');
    uploadFiles([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')));
  });
  renderPhotoList();
}

function renderPhotoList() {
  const list = $('#photo-list');
  if (!list) return;
  list.innerHTML = '';
  if (!state.photos.length) {
    list.innerHTML = '<li class="panel-intro">Aucune photo pour le moment.</li>';
    return;
  }
  state.photos.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = 'photo';
    li.draggable = true;
    li.dataset.id = p.id;
    li.innerHTML = `
      <img src="${escapeHtml(p.thumb)}" alt="" loading="lazy">
      <div class="photo-body">
        ${i < 6 ? '<span class="photo-badge">Visible sur l’accueil</span>' : ''}
        <label>Description (aide Google à comprendre la photo)
          <input type="text" maxlength="200" placeholder="Ex. : taille d'une haie de thuyas" value="${escapeHtml(p.caption)}">
        </label>
        <div class="photo-actions">
          <button type="button" class="btn btn-ghost up" ${i === 0 ? 'disabled' : ''} aria-label="Monter">↑ Monter</button>
          <button type="button" class="btn btn-ghost down" ${i === state.photos.length - 1 ? 'disabled' : ''} aria-label="Descendre">↓ Descendre</button>
          <button type="button" class="btn btn-danger del">Supprimer</button>
        </div>
      </div>`;

    const caption = li.querySelector('input');
    caption.addEventListener('change', async () => {
      try {
        state.photos = (await api(`/api/photos/${p.id}`, { method: 'PATCH', body: { caption: caption.value } })).photos;
        toast('Description enregistrée');
      } catch (err) { if (err.message !== '401') toast(err.message, false, true); }
    });
    li.querySelector('.up').addEventListener('click', () => move(i, i - 1));
    li.querySelector('.down').addEventListener('click', () => move(i, i + 1));
    li.querySelector('.del').addEventListener('click', async () => {
      if (!confirm('Supprimer cette photo du site ?')) return;
      try {
        state.photos = (await api(`/api/photos/${p.id}`, { method: 'DELETE' })).photos;
        renderPhotoList();
        loadPreview(PHOTOS_TAB.preview);
        toast('Photo supprimée');
      } catch (err) { if (err.message !== '401') toast(err.message, false, true); }
    });

    // Glisser-déposer (ordinateur)
    li.addEventListener('dragstart', (e) => { li.classList.add('dragging'); e.dataTransfer.setData('text/plain', String(i)); });
    li.addEventListener('dragend', () => li.classList.remove('dragging'));
    li.addEventListener('dragover', (e) => { if (!e.dataTransfer.types.includes('Files')) { e.preventDefault(); li.classList.add('over'); } });
    li.addEventListener('dragleave', () => li.classList.remove('over'));
    li.addEventListener('drop', (e) => {
      li.classList.remove('over');
      const from = Number(e.dataTransfer.getData('text/plain'));
      if (Number.isInteger(from) && from !== i) { e.preventDefault(); move(from, i); }
    });
    list.appendChild(li);
  });
}

async function move(from, to) {
  if (to < 0 || to >= state.photos.length) return;
  const ids = state.photos.map((p) => p.id);
  const [id] = ids.splice(from, 1);
  ids.splice(to, 0, id);
  try {
    state.photos = (await api('/api/photos/order', { method: 'PATCH', body: { ids } })).photos;
    renderPhotoList();
    loadPreview(PHOTOS_TAB.preview);
  } catch (err) { if (err.message !== '401') toast(err.message, false, true); }
}

// Réduit la photo dans le navigateur : envoi rapide et poids léger pour le site
async function resize(file, maxSide, quality) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const toBlob = (type, q) => new Promise((r) => canvas.toBlob(r, type, q));
  let blob = await toBlob('image/webp', quality);
  // Certains navigateurs (anciens Safari) ne savent pas faire de WebP : on passe en JPEG
  if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg', quality);
  let q = quality;
  while (blob.size > 1_800_000 && q > 0.4) { q -= 0.1; blob = await toBlob(blob.type, q); }
  return { blob, w, h };
}

async function uploadFiles(files) {
  if (!files.length) return;
  const progress = $('#progress');
  progress.hidden = false;
  let done = 0;
  for (const file of files) {
    progress.textContent = `Envoi de la photo ${done + 1} sur ${files.length}...`;
    try {
      const full = await resize(file, 1600, 0.8);
      const thumb = await resize(file, 800, 0.72);
      const form = new FormData();
      form.append('full', full.blob, 'full');
      form.append('thumb', thumb.blob, 'thumb');
      form.append('width', full.w);
      form.append('height', full.h);
      form.append('caption', '');
      state.photos = (await api('/api/photos', { method: 'POST', form })).photos;
      done++;
    } catch (err) {
      if (err.message === '401') return;
      toast(`« ${file.name} » n'a pas pu être envoyée : ${err.message}`, false, true);
    }
  }
  progress.hidden = true;
  $('#file').value = '';
  renderPhotoList();
  loadPreview(PHOTOS_TAB.preview);
  if (done) toast(done > 1 ? `${done} photos ajoutées et en ligne` : 'Photo ajoutée et en ligne. Ajoutez-lui une description.', true);
}

/* ---------------------------------------------------------------- Interface générale */

let toastTimer;
function toast(message, withLink = false, isError = false) {
  const el = $('#toast');
  el.innerHTML = escapeHtml(message) + (withLink ? ' <a href="/" target="_blank" rel="noopener">Voir le site</a>' : '');
  el.classList.toggle('error', isError);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, isError ? 7000 : 3500);
}

document.querySelectorAll('.mode-switch button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.mode-switch button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  document.querySelector('.workspace').dataset.mode = b.dataset.mode;
}));

document.querySelectorAll('.device-switch button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.device-switch button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  $('.preview-frame').dataset.device = b.dataset.device;
}));

$('#logout').addEventListener('click', async () => {
  if (Object.keys(state.drafts).length && !confirm('Des modifications ne sont pas enregistrées. Se déconnecter quand même ?')) return;
  state.drafts = {};
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  showLogin();
});

/* ---------------------------------------------------------------- Connexion */

function showLogin(message = '') {
  $('#app').hidden = true;
  $('#login').hidden = false;
  $('.login-error').textContent = message;
  $('#password').value = '';
  $('#password').focus();
}

$('.pw-toggle').addEventListener('click', () => {
  const input = $('#password');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  $('.pw-toggle').textContent = show ? 'Masquer' : 'Afficher';
});

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  $('.login-error').textContent = '';
  try {
    await api('/api/login', { method: 'POST', body: { password: $('#password').value } });
    await start();
  } catch (err) {
    $('.login-error').textContent = err.message;
  } finally {
    btn.disabled = false;
  }
});

async function start() {
  const [content, photos] = await Promise.all([api('/api/content'), api('/api/photos')]);
  applyContent(content);
  state.photos = photos.photos;
  $('#login').hidden = true;
  $('#app').hidden = false;
  updateSaveBar();
  selectTab(state.tab);
}

// Déjà connecté ? (cookie valable 30 jours)
api('/api/me')
  .then(() => start())
  .catch((err) => showLogin(/session|reconnectez/i.test(err.message) ? '' : err.message));
