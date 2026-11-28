// Génère les images optimisées du site et le seed SQL de la galerie.
// Usage : node tools/optimize-images.mjs   (à relancer seulement si les photos d'origine changent)
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const SRC = 'tools/originals';
const OUT = 'public/img';
await mkdir(`${OUT}/realisations`, { recursive: true });

const captions = [
  "Haie taillée en arrondi autour d'une boîte aux lettres",
  "Pelouse neuve et haie plantée devant un abri de jardin",
  "Terrasse en bois fleurie avec pots de mandevillas",
  "Haie taillée en arrondi le long d'une allée",
  "Terrassement et préparation du sol avant engazonnement",
  "Pose de gazon en rouleaux",
  "Préparation du terrain d'une résidence neuve",
  "Jardin engazonné et haie de thuyas plantée",
  "Pelouse et haie de thuyas vues depuis la terrasse",
  "Haie taillée au cordeau au pied d'un immeuble",
  "Pelouse de résidence avec pas japonais autour d'une sculpture",
  "Pose de gazon en rouleaux le long d'une allée",
];

const rows = [];
for (let i = 1; i <= 12; i++) {
  // 800 = vignette de la grille, 1600 = plein écran (côté le plus long)
  for (const [w, q] of [[800, 62], [1600, 66]]) {
    await sharp(`${SRC}/realisation${i}.jpg`).rotate()
      .resize({ width: w, height: w, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: q, effort: 6 }).toFile(`${OUT}/realisations/r${i}-${w}.webp`);
  }
  const full = await sharp(`${OUT}/realisations/r${i}-1600.webp`).metadata();
  rows.push({ i, w: full.width, h: full.height, caption: captions[i - 1] });
}

// Bandeau d'accueil et image de partage (réseaux sociaux)
await sharp(`${SRC}/realisation8.jpg`).rotate().resize(1920, 1080, { fit: 'cover' }).webp({ quality: 58, effort: 6 }).toFile(`${OUT}/hero-1920.webp`);
await sharp(`${SRC}/realisation8.jpg`).rotate().resize(960, 1200, { fit: 'cover' }).webp({ quality: 58, effort: 6 }).toFile(`${OUT}/hero-960.webp`);
await sharp(`${SRC}/realisation8.jpg`).rotate().resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 80 }).toFile(`${OUT}/og.jpg`);

// Logo : on retire le vide autour
const logo = sharp(`${SRC}/logo.png`).trim();
await logo.clone().resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 80 }).toFile(`${OUT}/logo.webp`);
await logo.clone().resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ palette: true, quality: 80 }).toFile(`${OUT}/logo-512.png`);
await logo.clone().resize(48, 48, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(`public/favicon.png`);
await logo.clone().resize(150, 150, { fit: 'contain', background: '#ffffff' })
  .extend({ top: 15, bottom: 15, left: 15, right: 15, background: '#ffffff' }).flatten({ background: '#ffffff' })
  .png({ palette: true }).toFile(`public/apple-touch-icon.png`);

const esc = (s) => s.replace(/'/g, "''");
const sql = ['-- Photos d\'origine (servies depuis les fichiers statiques)']
  .concat(rows.map((r) => `INSERT INTO photos (gallery, position, caption, src, width, height) VALUES ('realisations', ${r.i}, '${esc(r.caption)}', '/img/realisations/r${r.i}', ${r.w}, ${r.h});`));
await writeFile('migrations/0002_seed_photos.sql', sql.join('\n') + '\n');
console.log(rows);
