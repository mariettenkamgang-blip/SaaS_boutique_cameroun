import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db, enregistrer, nouvelId, dossierUploads } from '../lib/db.js';
import { exigerAuth } from '../lib/auth.js';

const routeur = express.Router();

const texte = (v, max = 200) => String(v || '').trim().slice(0, max);
const nombre = (v, defaut = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : defaut;
};

export function slugifier(valeur) {
  return String(valeur || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function slugUnique(base) {
  let slug = slugifier(base) || 'boutique';
  let suffixe = 1;
  while (db().boutiques.some((b) => b.slug === slug)) {
    suffixe += 1;
    slug = `${slugifier(base)}-${suffixe}`;
  }
  return slug;
}

function boutiquePossedee(req, res) {
  const boutique = db().boutiques.find((b) => b.id === req.params.id && b.utilisateurId === req.utilisateur.id);
  if (!boutique) {
    res.status(404).json({ erreur: 'Boutique introuvable.' });
    return null;
  }
  return boutique;
}

const COULEURS = ['#c2410c', '#0f766e', '#7c3aed', '#be123c', '#1d4ed8', '#b45309', '#166534', '#111827'];

/* ---------- Boutiques ---------- */
/* L'authentification est appliquée route par route : ce routeur est monté sur /api,
   un middleware de routeur bloquerait les routes publiques déclarées après lui. */

routeur.get('/boutiques', exigerAuth, (req, res) => {
  const boutiques = db().boutiques.filter((b) => b.utilisateurId === req.utilisateur.id);
  res.json({ boutiques });
});

routeur.post('/boutiques', exigerAuth, (req, res) => {
  const nom = texte(req.body?.nom, 80);
  if (nom.length < 2) return res.status(400).json({ erreur: 'Le nom de la boutique est obligatoire.' });

  const boutique = {
    id: nouvelId('btq'),
    utilisateurId: req.utilisateur.id,
    nom,
    slug: slugUnique(req.body?.slug || nom),
    description: texte(req.body?.description, 700),
    logo: texte(req.body?.logo, 500),
    couleur: COULEURS.includes(req.body?.couleur) ? req.body.couleur : COULEURS[0],
    ville: texte(req.body?.ville, 60) || 'Douala',
    telephone: texte(req.body?.telephone, 30),
    whatsapp: texte(req.body?.whatsapp, 30),
    fraisLivraison: Math.max(0, Math.round(nombre(req.body?.fraisLivraison, 1500))),
    actif: true,
    createdAt: new Date().toISOString(),
  };
  db().boutiques.push(boutique);
  enregistrer();
  res.status(201).json({ boutique });
});

routeur.patch('/boutiques/:id', exigerAuth, (req, res) => {
  const boutique = boutiquePossedee(req, res);
  if (!boutique) return undefined;

  if (req.body?.nom !== undefined) {
    const nom = texte(req.body.nom, 80);
    if (nom.length < 2) return res.status(400).json({ erreur: 'Le nom de la boutique est obligatoire.' });
    boutique.nom = nom;
  }
  if (req.body?.slug !== undefined) {
    const slug = slugifier(req.body.slug);
    if (slug.length < 3) return res.status(400).json({ erreur: 'Le lien de la boutique est trop court.' });
    if (db().boutiques.some((b) => b.slug === slug && b.id !== boutique.id)) {
      return res.status(409).json({ erreur: 'Ce lien est déjà utilisé par une autre boutique.' });
    }
    boutique.slug = slug;
  }
  if (req.body?.description !== undefined) boutique.description = texte(req.body.description, 700);
  if (req.body?.logo !== undefined) boutique.logo = texte(req.body.logo, 500);
  if (req.body?.couleur !== undefined && COULEURS.includes(req.body.couleur)) boutique.couleur = req.body.couleur;
  if (req.body?.ville !== undefined) boutique.ville = texte(req.body.ville, 60);
  if (req.body?.telephone !== undefined) boutique.telephone = texte(req.body.telephone, 30);
  if (req.body?.whatsapp !== undefined) boutique.whatsapp = texte(req.body.whatsapp, 30);
  if (req.body?.fraisLivraison !== undefined) {
    boutique.fraisLivraison = Math.max(0, Math.round(nombre(req.body.fraisLivraison, 1500)));
  }
  if (req.body?.actif !== undefined) boutique.actif = Boolean(req.body.actif);

  enregistrer();
  return res.json({ boutique });
});

routeur.get('/boutiques/:id/statistiques', exigerAuth, (req, res) => {
  const boutique = boutiquePossedee(req, res);
  if (!boutique) return undefined;

  const commandes = db().commandes.filter((c) => c.boutiqueId === boutique.id);
  const produits = db().produits.filter((p) => p.boutiqueId === boutique.id);
  const valides = commandes.filter((c) => c.statut !== 'annulee');
  const chiffreAffaires = valides
    .filter((c) => c.paiementStatut === 'paye')
    .reduce((total, c) => total + c.total, 0);
  const enAttente = valides
    .filter((c) => c.paiementStatut !== 'paye')
    .reduce((total, c) => total + c.total, 0);

  res.json({
    statistiques: {
      chiffreAffaires,
      enAttente,
      nombreCommandes: commandes.length,
      commandesEnAttente: commandes.filter((c) => c.statut === 'en_attente').length,
      nombreProduits: produits.length,
      produitsActifs: produits.filter((p) => p.actif).length,
      stockFaible: produits.filter((p) => p.actif && p.stock <= 2).length,
    },
    commandesRecentes: commandes.slice(-6).reverse(),
  });
});

/* ---------- Produits ---------- */

function lireProduit(corps, produit = {}) {
  // Mise à jour partielle : un champ absent du corps conserve la valeur enregistrée.
  const brut = (champ) => (corps?.[champ] !== undefined ? corps[champ] : produit[champ]);

  const nom = texte(brut('nom'), 120);
  if (nom.length < 2) return { erreur: 'Le nom du produit est obligatoire.' };
  const prixBrut = brut('prix');
  const prix = Math.max(0, Math.round(nombre(prixBrut, -1)));
  if (!Number.isFinite(Number(prixBrut)) || prix <= 0) {
    return { erreur: 'Indiquez un prix valide en FCFA.' };
  }
  const images = Array.isArray(brut('images'))
    ? brut('images').map((i) => texte(i, 500)).filter(Boolean).slice(0, 6)
    : [];
  const prixBarreBrut = brut('prixBarre');

  return {
    valeur: {
      nom,
      description: texte(brut('description'), 1500),
      prix,
      prixBarre: prixBarreBrut ? Math.max(0, Math.round(nombre(prixBarreBrut, 0))) : 0,
      categorie: texte(brut('categorie'), 60) || 'Autres',
      tailles: Array.isArray(brut('tailles'))
        ? brut('tailles').map((t) => texte(t, 20)).filter(Boolean).slice(0, 8)
        : [],
      couleurs: Array.isArray(brut('couleurs'))
        ? brut('couleurs').map((t) => texte(t, 30)).filter(Boolean).slice(0, 8)
        : [],
      images,
      stock: Math.max(0, Math.round(nombre(brut('stock'), 0))),
      actif: brut('actif') === undefined ? true : Boolean(brut('actif')),
    },
  };
}

routeur.get('/boutiques/:id/produits', exigerAuth, (req, res) => {
  const boutique = boutiquePossedee(req, res);
  if (!boutique) return undefined;
  res.json({ produits: db().produits.filter((p) => p.boutiqueId === boutique.id).reverse() });
});

routeur.post('/boutiques/:id/produits', exigerAuth, (req, res) => {
  const boutique = boutiquePossedee(req, res);
  if (!boutique) return undefined;
  const { erreur, valeur } = lireProduit(req.body);
  if (erreur) return res.status(400).json({ erreur });

  const produit = {
    id: nouvelId('prd'),
    boutiqueId: boutique.id,
    ...valeur,
    createdAt: new Date().toISOString(),
  };
  db().produits.push(produit);
  enregistrer();
  res.status(201).json({ produit });
});

routeur.patch('/produits/:id', exigerAuth, (req, res) => {
  const produit = db().produits.find((p) => p.id === req.params.id);
  const boutique = produit && db().boutiques.find((b) => b.id === produit.boutiqueId);
  if (!produit || !boutique || boutique.utilisateurId !== req.utilisateur.id) {
    return res.status(404).json({ erreur: 'Produit introuvable.' });
  }
  const { erreur, valeur } = lireProduit(req.body, produit);
  if (erreur) return res.status(400).json({ erreur });
  Object.assign(produit, valeur);
  enregistrer();
  res.json({ produit });
});

routeur.delete('/produits/:id', exigerAuth, (req, res) => {
  const produit = db().produits.find((p) => p.id === req.params.id);
  const boutique = produit && db().boutiques.find((b) => b.id === produit.boutiqueId);
  if (!produit || !boutique || boutique.utilisateurId !== req.utilisateur.id) {
    return res.status(404).json({ erreur: 'Produit introuvable.' });
  }
  db().produits = db().produits.filter((p) => p.id !== produit.id);
  enregistrer();
  res.json({ ok: true });
});

/* ---------- Commandes (côté commerçant) ---------- */

const STATUTS = ['en_attente', 'confirmee', 'expediee', 'livree', 'annulee'];

routeur.get('/boutiques/:id/commandes', exigerAuth, (req, res) => {
  const boutique = boutiquePossedee(req, res);
  if (!boutique) return undefined;
  res.json({ commandes: db().commandes.filter((c) => c.boutiqueId === boutique.id).reverse() });
});

routeur.patch('/commandes/:id', exigerAuth, (req, res) => {
  const commande = db().commandes.find((c) => c.id === req.params.id);
  const boutique = commande && db().boutiques.find((b) => b.id === commande.boutiqueId);
  if (!commande || !boutique || boutique.utilisateurId !== req.utilisateur.id) {
    return res.status(404).json({ erreur: 'Commande introuvable.' });
  }
  const statut = texte(req.body?.statut, 20);
  if (!STATUTS.includes(statut)) return res.status(400).json({ erreur: 'Statut de commande inconnu.' });
  commande.statut = statut;
  if (statut === 'annulee' && commande.paiementStatut === 'paye') {
    commande.remboursement = true;
  }
  commande.misAJour = new Date().toISOString();
  enregistrer();
  res.json({ commande });
});

/* ---------- Téléversement d'images ---------- */

const TYPES_IMAGE = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const TAILLE_MAX = 3 * 1024 * 1024;

routeur.post('/uploads', exigerAuth, (req, res) => {
  const donnees = String(req.body?.donnees || '');
  const correspondance = /^data:([^;]+);base64,(.+)$/s.exec(donnees);
  if (!correspondance) return res.status(400).json({ erreur: 'Image invalide.' });
  const type = correspondance[1].toLowerCase();
  const extension = TYPES_IMAGE[type];
  if (!extension) return res.status(400).json({ erreur: 'Formats acceptés : JPG, PNG, WEBP ou GIF.' });
  const tampon = Buffer.from(correspondance[2], 'base64');
  if (tampon.length > TAILLE_MAX) return res.status(413).json({ erreur: 'Image trop lourde (3 Mo maximum).' });

  const nom = `${crypto.randomBytes(10).toString('hex')}.${extension}`;
  const dossier = dossierUploads();
  fs.writeFileSync(path.join(dossier, nom), tampon);
  res.status(201).json({ url: `/uploads/${nom}` });
});

export default routeur;
