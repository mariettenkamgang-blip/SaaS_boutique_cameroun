import { db, enregistrer, nouvelId, codeCourt } from './lib/db.js';
import crypto from 'node:crypto';
import { hacherMotDePasse } from './lib/auth.js';

const PRODUITS_DEMO = [
  {
    nom: 'Robe wax longue « Douala »',
    categorie: 'Robes',
    prix: 28000,
    prixBarre: 35000,
    description:
      'Robe longue en wax authentique, coupe cintrée et fendue latérale. Tissu 100 % coton cousu à Douala, parfait pour les cérémonies et les sorties du week-end.',
    tailles: ['S', 'M', 'L', 'XL'],
    couleurs: ['Bleu indigo', 'Rouge brique'],
    image: '/demo/robe.svg',
    stock: 8,
  },
  {
    nom: 'Chemise en pagne brodée',
    categorie: 'Homme',
    prix: 19500,
    prixBarre: 0,
    description:
      'Chemise manches longues en pagne brodée main, col classique. Idéale pour le bureau, les mariages et les cérémonies traditionnelles.',
    tailles: ['M', 'L', 'XL', 'XXL'],
    couleurs: ['Vert forêt', 'Noir'],
    image: '/demo/chemise.svg',
    stock: 12,
  },
  {
    nom: 'Sac à main cuir de Bafoussam',
    categorie: 'Accessoires',
    prix: 24500,
    prixBarre: 30000,
    description:
      'Sac à main en cuir véritable travaillé par des artisans de Bafoussam. Bandoulière ajustable, doublure en wax et fermeture aimantée.',
    tailles: [],
    couleurs: ['Camel', 'Marron foncé'],
    image: '/demo/sac.svg',
    stock: 6,
  },
  {
    nom: 'Ensemble deux pièces « Yaoundé »',
    categorie: 'Ensembles',
    prix: 34000,
    prixBarre: 0,
    description:
      'Haut structuré et jupe droite en pagne, finitions surpiquées. Un ensemble élégant pour les réceptions et les baptêmes.',
    tailles: ['S', 'M', 'L'],
    couleurs: ['Jaune moutarde', 'Bleu nuit'],
    image: '/demo/ensemble.svg',
    stock: 5,
  },
  {
    nom: 'Sandales tressées cuir',
    categorie: 'Chaussures',
    prix: 15500,
    prixBarre: 0,
    description:
      'Sandales à talon plat, semelles en cuir et brides tressées à la main. Confortables toute la journée en ville.',
    tailles: ['37', '38', '39', '40', '41'],
    couleurs: ['Marron', 'Noir'],
    image: '/demo/sandales.svg',
    stock: 10,
  },
  {
    nom: 'Foulard kente tissé',
    categorie: 'Accessoires',
    prix: 8500,
    prixBarre: 11000,
    description:
      'Foulard tissé main aux motifs kente, léger et coloré. Porté au cou ou noué dans les cheveux.',
    tailles: [],
    couleurs: ['Assortiment', 'Or'],
    image: '/demo/foulard.svg',
    stock: 18,
  },
];

function creerBoutiqueDemo() {
  const { sel, hash } = hacherMotDePasse('demo1234');
  const utilisateur = {
    id: nouvelId('usr'),
    nom: 'Maison Wouri',
    email: 'demo@vendiflow.cm',
    telephone: '699000000',
    sel,
    hash,
    createdAt: new Date().toISOString(),
  };
  db().utilisateurs.push(utilisateur);

  const boutique = {
    id: nouvelId('btq'),
    utilisateurId: utilisateur.id,
    nom: 'Maison Wouri',
    slug: 'maison-wouri',
    description:
      'Prêt-à-porter camerounais en wax et pagne, sacs en cuir de Bafoussam et accessoires tissés main. Livraison à Douala, Yaoundé et partout au Cameroun.',
    logo: '',
    couleur: '#c2410c',
    ville: 'Douala',
    telephone: '699000000',
    whatsapp: '237699000000',
    fraisLivraison: 1500,
    actif: true,
    createdAt: new Date().toISOString(),
  };
  db().boutiques.push(boutique);

  const produits = PRODUITS_DEMO.map((p, index) => ({
    id: nouvelId('prd'),
    boutiqueId: boutique.id,
    nom: p.nom,
    description: p.description,
    prix: p.prix,
    prixBarre: p.prixBarre,
    categorie: p.categorie,
    tailles: p.tailles,
    couleurs: p.couleurs,
    images: [p.image],
    stock: p.stock,
    actif: true,
    createdAt: new Date(Date.now() - index * 3600000).toISOString(),
  }));
  db().produits.push(...produits);

  // Commandes de démonstration pour illustrer le tableau de bord.
  const commandesDemo = [
    {
      articles: [produits[0], produits[5]],
      client: { nom: 'Nadège Mbarga', telephone: '691223344', ville: 'Yaoundé', quartier: 'Mvan', adresse: '' },
      statut: 'livree',
      paiementStatut: 'paye',
      modePaiement: 'mobile_money',
      modeLivraison: 'domicile',
      jours: 4,
    },
    {
      articles: [produits[1]],
      client: { nom: 'Serge Tankeu', telephone: '677889900', ville: 'Douala', quartier: 'Bonapriso', adresse: '' },
      statut: 'confirmee',
      paiementStatut: 'paye',
      modePaiement: 'mobile_money',
      modeLivraison: 'domicile',
      jours: 2,
    },
    {
      articles: [produits[2], produits[4]],
      client: { nom: 'Aïcha Bello', telephone: '655112233', ville: 'Bafoussam', quartier: 'Tamdja', adresse: '' },
      statut: 'en_attente',
      paiementStatut: 'en_attente',
      modePaiement: 'livraison',
      modeLivraison: 'domicile',
      jours: 0,
    },
  ];

  commandesDemo.forEach((c, index) => {
    const sousTotal = c.articles.reduce((total, a) => total + a.prix, 0);
    const fraisLivraison = c.modeLivraison === 'retrait' ? 0 : boutique.fraisLivraison;
    const date = new Date(Date.now() - c.jours * 86400000 - index * 1800000).toISOString();
    const commande = {
      id: nouvelId('cmd'),
      boutiqueId: boutique.id,
      numero: `VF-${codeCourt(6)}`,
      tokenSuivi: crypto.randomBytes(12).toString('hex'),
      client: c.client,
      articles: c.articles.map((a) => ({
        produitId: a.id,
        nom: a.nom,
        prix: a.prix,
        quantite: 1,
        taille: a.tailles[0] || '',
        image: a.images[0],
      })),
      sousTotal,
      fraisLivraison,
      total: sousTotal + fraisLivraison,
      modeLivraison: c.modeLivraison,
      modePaiement: c.modePaiement,
      note: '',
      statut: c.statut,
      paiementStatut: c.paiementStatut,
      createdAt: date,
      misAJour: date,
    };
    db().commandes.push(commande);
    db().paiements.push({
      id: nouvelId('pay'),
      commandeId: commande.id,
      reference: `${commande.numero}-${codeCourt(4)}`,
      fournisseur: 'simulation',
      operateur: index % 2 === 0 ? 'mtn' : 'orange',
      telephone: c.client.telephone,
      montant: commande.total,
      statut: c.paiementStatut === 'paye' ? 'paye' : 'en_attente',
      message: '',
      createdAt: date,
    });
  });
}

export function initialiserDonnees() {
  if (db().boutiques.length === 0) {
    creerBoutiqueDemo();
    enregistrer();
  }
}
