import { FIELDS, FIELD_MAP, SECTIONS, PAGES, MAX_LENGTH } from './content.js';
import header from './partials/header.html';
import footer from './partials/footer.html';

const PARTIALS = { header, footer };

const SESSION_COOKIE = 'uv_session';
const SESSION_DAYS = 30;
const MAX_LOGIN_FAILS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_PHOTO_BYTES = 1_900_000; // limite D1 : 2 Mo par ligne

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path.startsWith('/api/')) return await handleApi(request, env, url);
      if (path.startsWith('/photos/')) return await servePhoto(request, env, ctx, path);
      if (path === '/robots.txt') return robots(env, url);
      if (path === '/sitemap.xml') return await sitemap(env, url);
      if (path === '/portfolio' || path === '/portfolio.html') return Response.redirect(new URL('/realisations', url), 301);

      const res = await env.ASSETS.fetch(request);
      if (path.startsWith('/admin')) return withHeaders(res, { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' });
      const type = res.headers.get('Content-Type') || '';
      if (!type.includes('text/html')) return res;
      return await renderPage(res, env, url);
    } catch (err) {
      console.error(err);
      if (path.startsWith('/api/')) return json({ error: 'Erreur serveur, réessayez dans un instant.' }, 500);
      return env.ASSETS.fetch(request);
    }
  },
};

/* ---------------------------------------------------------------- Rendu des pages */

async function loadContent(env) {
  const { results } = await env.DB.prepare('SELECT key, value FROM content').all();
  const values = {};
  for (const f of FIELDS) values[f.key] = f.default;
  for (const r of results) if (FIELD_MAP[r.key]) values[r.key] = r.value;
  return values;
}

async function loadPhotos(env, gallery = 'realisations') {
  const { results } = await env.DB
    .prepare('SELECT id, caption, src, width, height FROM photos WHERE gallery = ? ORDER BY position, id')
    .bind(gallery).all();
  return results.map(photoUrls);
}

function photoUrls(p) {
  const base = p.src ? null : `/photos/${p.id}`;
  return {
    id: p.id,
    caption: p.caption || '',
    width: p.width || 1200,
    height: p.height || 1600,
    thumb: base ? `${base}/thumb` : `${p.src}-800.webp`,
    full: base ? `${base}/full` : `${p.src}-1600.webp`,
  };
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function renderValue(type, value) {
  const v = String(value ?? '');
  if (type === 'multiline') {
    return v.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
  }
  if (type === 'list') {
    return v.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => `<li>${escapeHtml(l)}</li>`).join('');
  }
  return escapeHtml(v);
}

export function telHref(phone) {
  let d = String(phone).replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = '+' + d.slice(2);
  if (d.startsWith('0')) d = '+33' + d.slice(1);
  return 'tel:' + d;
}

function galleryHtml(photos) {
  return photos.map((p, i) => `<a class="g-item" href="${escapeHtml(p.full)}" data-lightbox data-caption="${escapeHtml(p.caption)}">` +
    `<img src="${escapeHtml(p.thumb)}" alt="${escapeHtml(p.caption || 'Réalisation Unity Vert')}" width="${p.width}" height="${p.height}" loading="${i < 3 ? 'eager' : 'lazy'}" decoding="async"></a>`).join('');
}

function siteUrl(env, url) {
  return (env.SITE_URL || url.origin).replace(/\/$/, '');
}

function jsonLd(values, photos, base) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': base + '/#entreprise',
    name: 'Unity Vert',
    description: values['site.slogan'],
    url: base + '/',
    logo: base + '/img/logo-512.png',
    image: [base + '/img/og.jpg', ...photos.slice(0, 5).map((p) => base + p.full)],
    telephone: telHref(values['site.telephone']).slice(4),
    email: values['site.email'],
    areaServed: values['site.zone'],
    priceRange: 'Devis gratuit',
  };
  if (!/compléter/i.test(values['mentions.adresse'])) data.address = values['mentions.adresse'];
  // JSON dans une balise script : on neutralise "<" pour éviter toute fermeture de balise
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

async function renderPage(res, env, url) {
  const [values, photos] = await Promise.all([loadContent(env), loadPhotos(env)]);
  const base = siteUrl(env, url);
  const canonical = base + (url.pathname === '/index.html' ? '/' : url.pathname.replace(/\.html$/, ''));

  const current = url.pathname.replace(/\.html$/, '').replace(/^\/index$/, '/') || '/';

  // 1re passe : en-tête et pied de page communs à toutes les pages
  const includes = new HTMLRewriter().on('[data-include]', {
    element(el) {
      const part = PARTIALS[el.getAttribute('data-include')];
      if (part) el.replace(part, { html: true });
    },
  });

  // 2e passe : textes, liens, galeries, référencement
  const rewriter = new HTMLRewriter()
    .on('a[data-nav]', {
      element(el) { if (el.getAttribute('href') === current) el.setAttribute('aria-current', 'page'); },
    })
    .on('[data-edit]', {
      element(el) {
        const field = FIELD_MAP[el.getAttribute('data-edit')];
        if (!field) return;
        const value = values[field.key];
        el.setInnerContent(renderValue(field.type, value), { html: true });
      },
    })
    .on('[data-show-if]', {
      element(el) { if (!String(values[el.getAttribute('data-show-if')] ?? '').trim()) el.setAttribute('hidden', ''); },
    })
    .on('[data-href]', {
      element(el) {
        const [kind, key] = el.getAttribute('data-href').split(':');
        const value = values[key] ?? '';
        if (kind === 'tel') el.setAttribute('href', telHref(value));
        if (kind === 'mailto') el.setAttribute('href', 'mailto:' + value);
      },
    })
    .on('[data-gallery]', {
      element(el) {
        const limit = parseInt(el.getAttribute('data-limit') || '0', 10);
        el.setInnerContent(galleryHtml(limit ? photos.slice(0, limit) : photos), { html: true });
      },
    })
    .on('script#ld-json', { element(el) { el.setInnerContent(jsonLd(values, photos, base), { html: true }); } })
    .on('link[rel="canonical"]', { element(el) { el.setAttribute('href', canonical); } })
    .on('meta[property="og:url"]', { element(el) { el.setAttribute('content', canonical); } })
    .on('meta[property="og:image"]', { element(el) { el.setAttribute('content', base + '/img/og.jpg'); } })
    .on('input[name="access_key"]', { element(el) { el.setAttribute('value', env.WEB3FORMS_KEY || ''); } });

  const out = rewriter.transform(includes.transform(res));
  // Pas de cache sur le HTML : une modification de l'admin est visible au rechargement suivant
  return withHeaders(out, { 'Cache-Control': 'no-cache' });
}

/* ---------------------------------------------------------------- Photos */

async function servePhoto(request, env, ctx, path) {
  const m = path.match(/^\/photos\/(\d+)\/(thumb|full)$/);
  if (!m) return new Response('Not found', { status: 404 });
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;

  const col = m[2] === 'thumb' ? 'thumb' : 'data';
  const row = await env.DB.prepare(`SELECT ${col} AS bytes, mime FROM photos WHERE id = ?`).bind(Number(m[1])).first();
  if (!row || !row.bytes) return new Response('Not found', { status: 404 });
  const bytes = row.bytes instanceof ArrayBuffer ? row.bytes : new Uint8Array(row.bytes);
  const res = new Response(bytes, {
    headers: {
      'Content-Type': row.mime || 'image/webp',
      // Une photo n'est jamais modifiée (une nouvelle photo = un nouvel id)
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
  ctx.waitUntil(cache.put(request, res.clone()));
  return res;
}

/* ---------------------------------------------------------------- SEO */

function robots(env, url) {
  const base = siteUrl(env, url);
  return new Response(`User-agent: *\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

async function sitemap(env, url) {
  const base = siteUrl(env, url);
  const row = await env.DB.prepare('SELECT MAX(updated_at) AS t FROM content').first();
  const lastmod = new Date(row?.t || Date.now()).toISOString().slice(0, 10);
  const urls = PAGES.map((p) => `  <url><loc>${base}${p}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}

/* ---------------------------------------------------------------- Session admin */

const enc = new TextEncoder();

async function hmacKey(env) {
  if (!env.ADMIN_PASSWORD) throw new Error('ADMIN_PASSWORD non défini');
  // Clé dérivée du mot de passe : changer le mot de passe déconnecte toutes les sessions
  return crypto.subtle.importKey('raw', enc.encode('uv-session:' + env.ADMIN_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function makeSession(env) {
  const exp = Date.now() + SESSION_DAYS * 86400_000;
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(String(exp)));
  return `${exp}.${b64url(sig)}`;
}

async function isAuthed(request, env) {
  const cookie = request.headers.get('Cookie') || '';
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const expected = await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(exp));
  return timingSafeEqual(b64url(expected), sig);
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function passwordMatches(env, given) {
  // Compare les empreintes pour que le temps de réponse ne dépende pas du mot de passe
  const key = await hmacKey(env);
  const [a, b] = await Promise.all([
    crypto.subtle.sign('HMAC', key, enc.encode(String(given))),
    crypto.subtle.sign('HMAC', key, enc.encode(env.ADMIN_PASSWORD)),
  ]);
  return timingSafeEqual(b64url(a), b64url(b));
}

function sessionCookie(value, maxAge) {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

/* ---------------------------------------------------------------- API */

async function handleApi(request, env, url) {
  const route = `${request.method} ${url.pathname}`;

  // Toute écriture exige un appel fetch du même site (protection CSRF en plus de SameSite=Strict)
  if (request.method !== 'GET' && request.headers.get('X-Requested-With') !== 'unity-vert-admin') {
    return json({ error: 'Requête refusée.' }, 403);
  }

  if (route === 'POST /api/login') return login(request, env);
  if (route === 'POST /api/logout') return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });

  if (!(await isAuthed(request, env))) return json({ error: 'Session expirée, reconnectez-vous.' }, 401);

  if (route === 'GET /api/me') return json({ ok: true });
  if (route === 'GET /api/content') return getContent(env);
  if (route === 'PUT /api/content') return putContent(request, env);
  if (route === 'POST /api/undo') return undo(env);
  if (route === 'GET /api/photos') return json({ photos: await loadPhotos(env) });
  if (route === 'POST /api/photos') return addPhoto(request, env);
  if (route === 'PATCH /api/photos/order') return reorderPhotos(request, env);

  const pm = url.pathname.match(/^\/api\/photos\/(\d+)$/);
  if (pm && request.method === 'PATCH') return updatePhoto(request, env, Number(pm[1]));
  if (pm && request.method === 'DELETE') return deletePhoto(env, Number(pm[1]));

  return json({ error: 'Introuvable.' }, 404);
}

async function login(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const now = Date.now();
  await env.DB.prepare('DELETE FROM login_attempts WHERE ts < ?').bind(now - LOGIN_WINDOW_MS).run();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ?').bind(ip).first();
  if (n >= MAX_LOGIN_FAILS) return json({ error: 'Trop d’essais. Réessayez dans 15 minutes.' }, 429);

  const body = await request.json().catch(() => ({}));
  if (!(await passwordMatches(env, body.password || ''))) {
    await env.DB.prepare('INSERT INTO login_attempts (ip, ts) VALUES (?, ?)').bind(ip, now).run();
    const left = MAX_LOGIN_FAILS - n - 1;
    return json({ error: left > 0 ? `Mot de passe incorrect (encore ${left} essai${left > 1 ? 's' : ''}).` : 'Trop d’essais. Réessayez dans 15 minutes.' }, 401);
  }
  await env.DB.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run();
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(await makeSession(env), SESSION_DAYS * 86400) });
}

async function getContent(env) {
  const { results } = await env.DB.prepare('SELECT key, value FROM content').all();
  const saved = Object.fromEntries(results.filter((r) => FIELD_MAP[r.key]).map((r) => [r.key, r.value]));
  const last = await env.DB.prepare('SELECT MAX(save_id) AS s FROM content_history').first();
  return json({ sections: SECTIONS, fields: FIELDS, saved, canUndo: Boolean(last?.s) });
}

function validateValue(field, value) {
  if (value === null) return null; // null = revenir au texte d'origine
  if (typeof value !== 'string') return 'Valeur invalide.';
  if (value.length > MAX_LENGTH) return `« ${field.label} » est trop long.`;
  if (field.type === 'tel' && !/^[\d\s+().-]{6,20}$/.test(value.trim())) return 'Le numéro de téléphone ne semble pas valide.';
  if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return "L'adresse email ne semble pas valide.";
  return null;
}

async function putContent(request, env) {
  const body = await request.json().catch(() => null);
  const changes = body?.changes;
  if (!changes || typeof changes !== 'object') return json({ error: 'Rien à enregistrer.' }, 400);
  const entries = Object.entries(changes);
  if (!entries.length) return json({ error: 'Rien à enregistrer.' }, 400);

  for (const [key, value] of entries) {
    const field = FIELD_MAP[key];
    if (!field) return json({ error: `Zone inconnue : ${key}` }, 400);
    const err = validateValue(field, value);
    if (err) return json({ error: err }, 400);
  }

  const now = Date.now();
  const { results } = await env.DB.prepare('SELECT key, value FROM content').all();
  const current = Object.fromEntries(results.map((r) => [r.key, r.value]));
  const stmts = [];
  for (const [key, raw] of entries) {
    const value = raw === null ? null : raw.trim();
    stmts.push(env.DB.prepare('INSERT INTO content_history (save_id, key, old_value) VALUES (?, ?, ?)').bind(now, key, current[key] ?? null));
    if (value === null || value === FIELD_MAP[key].default) stmts.push(env.DB.prepare('DELETE FROM content WHERE key = ?').bind(key));
    else stmts.push(env.DB.prepare('INSERT INTO content (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at').bind(key, value, now));
  }
  // On ne garde que les 30 dernières sauvegardes
  stmts.push(env.DB.prepare('DELETE FROM content_history WHERE save_id NOT IN (SELECT DISTINCT save_id FROM content_history ORDER BY save_id DESC LIMIT 30)'));
  await env.DB.batch(stmts);
  return getContent(env);
}

async function undo(env) {
  const last = await env.DB.prepare('SELECT MAX(save_id) AS s FROM content_history').first();
  if (!last?.s) return json({ error: 'Aucune sauvegarde à annuler.' }, 400);
  const { results } = await env.DB.prepare('SELECT key, old_value FROM content_history WHERE save_id = ?').bind(last.s).all();
  const now = Date.now();
  const stmts = results.map((r) => (r.old_value === null
    ? env.DB.prepare('DELETE FROM content WHERE key = ?').bind(r.key)
    : env.DB.prepare('INSERT INTO content (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at').bind(r.key, r.old_value, now)));
  stmts.push(env.DB.prepare('DELETE FROM content_history WHERE save_id = ?').bind(last.s));
  await env.DB.batch(stmts);
  return getContent(env);
}

async function addPhoto(request, env) {
  const form = await request.formData().catch(() => null);
  const full = form?.get('full');
  const thumb = form?.get('thumb');
  if (!(full instanceof File) || !(thumb instanceof File)) return json({ error: 'Photo manquante.' }, 400);
  if (!/^image\/(webp|jpeg)$/.test(full.type)) return json({ error: 'Format de photo non pris en charge.' }, 400);
  if (full.size > MAX_PHOTO_BYTES || thumb.size > MAX_PHOTO_BYTES) return json({ error: 'Photo trop lourde.' }, 400);
  const caption = String(form.get('caption') || '').slice(0, 200).trim();
  const width = Math.min(Number(form.get('width')) || 1600, 4000);
  const height = Math.min(Number(form.get('height')) || 1200, 4000);

  // Nouvelle photo en premier : c'est la plus récente, elle apparaît sur l'accueil
  await env.DB.batch([
    env.DB.prepare("UPDATE photos SET position = position + 1 WHERE gallery = 'realisations'"),
    env.DB.prepare("INSERT INTO photos (gallery, position, caption, mime, data, thumb, width, height) VALUES ('realisations', 0, ?, ?, ?, ?, ?, ?)")
      .bind(caption, full.type, await full.arrayBuffer(), await thumb.arrayBuffer(), width, height),
  ]);
  return json({ photos: await loadPhotos(env) });
}

async function reorderPhotos(request, env) {
  const body = await request.json().catch(() => null);
  const ids = body?.ids;
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) return json({ error: 'Ordre invalide.' }, 400);
  await env.DB.batch(ids.map((id, i) => env.DB.prepare('UPDATE photos SET position = ? WHERE id = ?').bind(i, id)));
  return json({ photos: await loadPhotos(env) });
}

async function updatePhoto(request, env, id) {
  const body = await request.json().catch(() => null);
  if (typeof body?.caption !== 'string') return json({ error: 'Légende invalide.' }, 400);
  await env.DB.prepare('UPDATE photos SET caption = ? WHERE id = ?').bind(body.caption.slice(0, 200).trim(), id).run();
  return json({ photos: await loadPhotos(env) });
}

async function deletePhoto(env, id) {
  await env.DB.prepare('DELETE FROM photos WHERE id = ?').bind(id).run();
  return json({ photos: await loadPhotos(env) });
}

/* ---------------------------------------------------------------- Utilitaires */

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

function withHeaders(res, headers) {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
  return out;
}
