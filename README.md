# Unity Vert

Site vitrine d'Unity Vert (paysagiste) avec un espace admin pour modifier les textes et les photos sans toucher au code.

Tout tourne sur le plan gratuit de Cloudflare, sans carte bancaire :

- **Worker** `src/worker.js` : sert les pages, injecte les textes et les photos (rendu côté serveur, donc lisible par Google) et expose l'API de l'admin.
- **D1** (SQLite) : textes modifiés, photos ajoutées et historique pour le bouton Annuler.
- **Fichiers statiques** `public/` : pages, CSS, JS, images d'origine.
- **Formulaire de contact** : envoyé par [Web3Forms](https://web3forms.com) directement dans la boîte mail de l'entreprise.

Une modification faite dans l'admin est en ligne tout de suite. Pas de build, pas de push.

## Arborescence

```
public/              pages HTML, css/, js/, img/, admin/
src/worker.js        routes, rendu des pages, API admin
src/content.js       liste des textes modifiables et leurs valeurs par défaut
src/partials/        en-tête et pied de page communs
migrations/          schéma D1 + import des 12 photos d'origine
tools/               script d'optimisation des images (+ originaux)
```

Ajouter une zone de texte modifiable : une entrée dans `src/content.js`, puis un élément `data-edit="la.cle"` dans la page. Elle apparaît automatiquement dans l'admin.

## Développement local

```
npm install
npm run db:migrate:local
npm run dev
```

Le site tourne sur http://127.0.0.1:8787 et l'admin sur http://127.0.0.1:8787/admin/. En local, le mot de passe est celui du fichier `.dev.vars` (non commité) :

```
ADMIN_PASSWORD="un-mot-de-passe-local"
```

## Mise en ligne (une seule fois)

1. Créer un compte Cloudflare gratuit, puis lancer `npx wrangler login`.
2. Créer la base : `npx wrangler d1 create unity-vert`. Copier le `database_id` affiché dans `wrangler.jsonc`.
3. Appliquer le schéma et les photos d'origine : `npm run db:migrate`.
4. Définir le mot de passe admin : `npx wrangler secret put ADMIN_PASSWORD`. Changer ce mot de passe déconnecte tout le monde.
5. Clé du formulaire : sur https://web3forms.com, entrer l'adresse email qui doit recevoir les messages. La clé arrive par mail : la coller dans `WEB3FORMS_KEY` (`wrangler.jsonc`).
6. Déployer : `npm run deploy`. Le site est alors en ligne sur `https://unity-vert.<compte>.workers.dev`.
7. Optionnel : dans le tableau de bord Cloudflare, Workers & Pages > unity-vert > Settings > Builds, connecter le repo GitHub pour qu'un push sur `main` redéploie automatiquement.

### Nom de domaine

`unity-vert.fr` a expiré et il est libre. C'est la seule dépense du projet (environ 6 à 10 € par an selon le registrar).

1. L'acheter (OVHcloud, BookMyName...).
2. Dans Cloudflare : Add a site > `unity-vert.fr` (plan Free). Remplacer les serveurs DNS chez le registrar par ceux que donne Cloudflare.
3. Workers & Pages > unity-vert > Settings > Domains & Routes : ajouter `unity-vert.fr` et `www.unity-vert.fr`.
4. Mettre `"SITE_URL": "https://www.unity-vert.fr"` dans `wrangler.jsonc`, puis redéployer.
5. Bonus gratuit : Email > Email Routing pour que `contact@unity-vert.fr` arrive dans la boîte mail de l'entreprise.

## Référencement : à faire une fois le domaine branché

Le site est prêt : titres, descriptions, données structurées `LocalBusiness`, `sitemap.xml`, `robots.txt`, images légères. Pour sortir quand on tape « Unity Vert » ou « paysagiste + ville », il faut surtout :

1. **Google Search Console** : ajouter le domaine (validation par enregistrement DNS dans Cloudflare), envoyer `https://www.unity-vert.fr/sitemap.xml`, puis demander l'indexation de la page d'accueil.
2. **Fiche Google Business Profile** (gratuite) : c'est ce qui fait apparaître l'entreprise sur Google Maps et dans les recherches locales. Mettre le lien du site, le téléphone et les photos.
3. **Bing Webmaster Tools** : importer depuis Search Console en un clic.
4. **Annuaires** (PagesJaunes, etc.) avec exactement le même nom, téléphone et adresse partout.
5. **Avis Google** : demander aux clients satisfaits d'en laisser un.

## Sauvegarde

```
npx wrangler d1 export unity-vert --remote --output sauvegarde.sql
```

## Quotas gratuits (largement suffisants)

| Service | Limite gratuite |
|---|---|
| Worker | 100 000 requêtes par jour (images, CSS et JS non comptés) |
| D1 | 5 Go, 5 millions de lectures et 100 000 écritures par jour |
| Web3Forms | 250 messages par mois |
