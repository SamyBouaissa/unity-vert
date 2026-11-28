// Tout le texte modifiable du site, avec sa valeur par défaut.
// Ajouter une zone modifiable = ajouter une entrée ici + un élément data-edit="clé" dans la page.
//
// Types :
//   text      une ligne
//   multiline paragraphes (une ligne vide = nouveau paragraphe)
//   list      liste à puces (une ligne = un élément)
//   tel/email une ligne, validée

export const SECTIONS = [
  { id: 'site', label: 'Infos générales', preview: '/contact' },
  { id: 'accueil', label: 'Accueil', preview: '/' },
  { id: 'prestations', label: 'Prestations', preview: '/prestations' },
  { id: 'realisations', label: 'Réalisations', preview: '/realisations' },
  { id: 'contact', label: 'Contact', preview: '/contact' },
  { id: 'mentions', label: 'Mentions légales', preview: '/mentions-legales' },
];

export const FIELDS = [
  // Infos générales
  { key: 'site.telephone', section: 'site', type: 'tel', label: 'Numéro de téléphone', default: '06 59 26 85 02' },
  { key: 'site.email', section: 'site', type: 'email', label: 'Adresse email affichée', default: 'unityvert@gmail.com' },
  { key: 'site.zone', section: 'site', type: 'text', label: "Zone d'intervention (en quelques mots)", default: 'Paris et Île-de-France' },
  { key: 'site.horaires', section: 'site', type: 'text', label: 'Horaires (laisser vide pour ne pas les afficher)', default: '' },
  { key: 'site.slogan', section: 'site', type: 'text', label: 'Slogan sous le logo', default: "Entretien et aménagement d'espaces verts" },

  // Accueil
  { key: 'accueil.titre', section: 'accueil', type: 'text', label: 'Grand titre', default: 'Paysagiste à Paris et en Île-de-France' },
  { key: 'accueil.sousTitre', section: 'accueil', type: 'text', label: 'Phrase sous le grand titre', default: 'Création, aménagement et entretien de jardins, terrasses et espaces verts. Devis gratuit.' },
  { key: 'accueil.introTitre', section: 'accueil', type: 'text', label: 'Titre de la présentation', default: 'Unity Vert, votre jardinier paysagiste' },
  {
    key: 'accueil.intro', section: 'accueil', type: 'multiline', label: 'Texte de présentation',
    default: "Vous cherchez un paysagiste pour aménager ou entretenir votre jardin, votre terrasse ou les espaces verts de votre résidence ? L'équipe Unity Vert s'occupe de tout, de la conception à l'entretien.\n\nTonte, taille des haies, débroussaillage, plantation, engazonnement, ramassage des feuilles, évacuation des déchets verts : nos jardiniers paysagistes travaillent avec soin, pour les particuliers comme pour les copropriétés et les entreprises.\n\nNous végétalisons aussi vos intérieurs, en tenant compte de l'écologie, de votre budget et de l'esthétique de votre projet.",
  },
  { key: 'accueil.carte1Titre', section: 'accueil', type: 'text', label: 'Carte 1 : titre', default: 'Entretien' },
  { key: 'accueil.carte1Texte', section: 'accueil', type: 'text', label: 'Carte 1 : texte', default: 'Tonte, taille des haies et arbustes, désherbage, ramassage des feuilles et évacuation des déchets verts.' },
  { key: 'accueil.carte2Titre', section: 'accueil', type: 'text', label: 'Carte 2 : titre', default: 'Aménagement' },
  { key: 'accueil.carte2Texte', section: 'accueil', type: 'text', label: 'Carte 2 : texte', default: 'Création de jardins, plantations, engazonnement, terrasses et arrosage automatique.' },
  { key: 'accueil.carte3Titre', section: 'accueil', type: 'text', label: 'Carte 3 : titre', default: 'Travaux spécifiques' },
  { key: 'accueil.carte3Texte', section: 'accueil', type: 'text', label: 'Carte 3 : texte', default: 'Élagage, débroussaillage, pose de clôtures et services à la personne.' },
  { key: 'accueil.zoneTitre', section: 'accueil', type: 'text', label: 'Titre du bloc zone', default: 'Où intervenons-nous ?' },
  { key: 'accueil.zoneTexte', section: 'accueil', type: 'multiline', label: 'Texte du bloc zone', default: "Nous intervenons à Paris et en Île-de-France, chez les particuliers, en copropriété et pour les entreprises. Appelez-nous pour savoir si nous nous déplaçons chez vous." },
  { key: 'accueil.ctaTitre', section: 'accueil', type: 'text', label: 'Bandeau du bas : titre', default: 'Un projet pour votre jardin ?' },
  { key: 'accueil.ctaTexte', section: 'accueil', type: 'text', label: 'Bandeau du bas : texte', default: 'Décrivez-nous votre besoin, nous vous répondons rapidement avec un devis gratuit.' },

  // Prestations
  { key: 'prestations.titre', section: 'prestations', type: 'text', label: 'Titre de la page', default: 'Nos prestations' },
  { key: 'prestations.intro', section: 'prestations', type: 'multiline', label: "Texte d'introduction", default: "Du simple entretien régulier à la création complète d'un jardin, nous adaptons nos interventions à votre espace et à votre budget." },
  { key: 'prestations.bloc1Titre', section: 'prestations', type: 'text', label: 'Bloc 1 : titre', default: 'Entretien des espaces verts' },
  { key: 'prestations.bloc1Texte', section: 'prestations', type: 'multiline', label: 'Bloc 1 : texte', default: "Un entretien complet et régulier pour garder un jardin propre et en bonne santé toute l'année." },
  { key: 'prestations.bloc1Liste', section: 'prestations', type: 'list', label: 'Bloc 1 : liste (une ligne par prestation)', default: 'Tonte des pelouses\nTaille des haies et des arbustes\nDésherbage et débroussaillage\nRamassage des feuilles\nFleurissement\nÉvacuation des déchets verts' },
  { key: 'prestations.bloc2Titre', section: 'prestations', type: 'text', label: 'Bloc 2 : titre', default: 'Aménagement paysager' },
  { key: 'prestations.bloc2Texte', section: 'prestations', type: 'multiline', label: 'Bloc 2 : texte', default: 'Des espaces verts sur mesure pour un jardin, une terrasse ou un parc, pensés pour durer.' },
  { key: 'prestations.bloc2Liste', section: 'prestations', type: 'list', label: 'Bloc 2 : liste (une ligne par prestation)', default: "Création de jardins\nPlantation de végétaux\nEngazonnement et pose de gazon en rouleaux\nAménagement de terrasses\nInstallation d'arrosage automatique\nVégétalisation d'intérieur" },
  { key: 'prestations.bloc3Titre', section: 'prestations', type: 'text', label: 'Bloc 3 : titre', default: 'Travaux spécifiques' },
  { key: 'prestations.bloc3Texte', section: 'prestations', type: 'multiline', label: 'Bloc 3 : texte', default: 'Chaque projet tient compte de critères écologiques, économiques et esthétiques. Nous proposons aussi des services à la personne en partenariat avec la coopérative des jardiniers.' },
  { key: 'prestations.bloc3Liste', section: 'prestations', type: 'list', label: 'Bloc 3 : liste (une ligne par prestation)', default: 'Élagage des arbres\nPose de clôtures\nDébroussaillage de terrains\nServices à la personne' },

  // Réalisations
  { key: 'realisations.titre', section: 'realisations', type: 'text', label: 'Titre de la page', default: 'Nos réalisations' },
  { key: 'realisations.intro', section: 'realisations', type: 'multiline', label: "Texte d'introduction", default: "Quelques chantiers récents : tailles de haies, créations de pelouses, terrasses et aménagements de résidences. Touchez une photo pour l'agrandir." },

  // Contact
  { key: 'contact.titre', section: 'contact', type: 'text', label: 'Titre de la page', default: 'Demander un devis gratuit' },
  { key: 'contact.intro', section: 'contact', type: 'multiline', label: "Texte d'introduction", default: 'Décrivez votre projet en quelques lignes, votre message nous arrive directement. Vous pouvez aussi nous appeler.' },
  { key: 'contact.merci', section: 'contact', type: 'text', label: "Message affiché après l'envoi", default: 'Merci, votre message est bien envoyé. Nous vous recontactons rapidement.' },

  // Mentions légales
  { key: 'mentions.raisonSociale', section: 'mentions', type: 'text', label: "Nom de l'entreprise", default: 'Unity Vert' },
  { key: 'mentions.statut', section: 'mentions', type: 'text', label: 'Forme juridique (ex. micro-entreprise, SARL)', default: 'À compléter' },
  { key: 'mentions.siret', section: 'mentions', type: 'text', label: 'Numéro SIRET', default: 'À compléter' },
  { key: 'mentions.adresse', section: 'mentions', type: 'text', label: 'Adresse du siège', default: 'À compléter' },
  { key: 'mentions.responsable', section: 'mentions', type: 'text', label: 'Responsable de la publication', default: 'À compléter' },
];

export const FIELD_MAP = Object.fromEntries(FIELDS.map((f) => [f.key, f]));

export const MAX_LENGTH = 5000;

// Pages publiques (sitemap + rendu)
export const PAGES = ['/', '/prestations', '/realisations', '/contact', '/mentions-legales'];
