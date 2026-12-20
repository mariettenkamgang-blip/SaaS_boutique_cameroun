import express from 'express';
import { db, enregistrer, nouvelId, codeCourt } from '../lib/db.js';
import crypto from 'node:crypto';
import { OPERATEURS, fournisseurActif, initierPaiement, verifierPaiement } from '../lib/paiements.js';

const routeur = express.Router();

const texte = (v, max = 200) => String(v || '').trim().slice(0, max);

function boutiquePublique(slug) {
  return db().boutiques.find((b) => b.slug === slug && b.actif);
}

function vueBoutique(b) {
  return {
    id: b.id,
    nom: b.nom,
    slug: b.slug,
    description: b.description,
    logo: b.logo,
    couleur: b.couleur,
    ville: b.ville,
    telephone: b.telephone,
    whatsapp: b.whatsapp,
    fraisLivraison: b.fraisLivraison,
    createdAt: b.createdAt,
  };
}

/* ---------- Vitrine publique ---------- */

routeur.get('/public/configuration', (_req, res) => {
  res.json({ fournisseur: fournisseurActif(), operateurs: OPERATEURS });
});

routeur.get('/public/vitrines', (_req, res) => {
  const boutiques = db()
    .boutiques.filter((b) => b.actif)
    .slice(0, 12)
    .map((b) => {
      const produits = db().produits.filter((p) => p.boutiqueId === b.id && p.actif);
      return {
        ...vueBoutique(b),
        nombreProduits: produits.length,
        apercu: produits.slice(0, 3).map((p) => ({ id: p.id, nom: p.nom, prix: p.prix, image: p.images[0] || '' })),
      };
    });
  res.json({ boutiques });
});

routeur.get('/public/boutiques/:slug', (req, res) => {
  const boutique = boutiquePublique(req.params.slug);
  if (!boutique) return res.status(404).json({ erreur: 'Boutique introuvable.' });
  const produits = db()
    .produits.filter((p) => p.boutiqueId === boutique.id && p.actif)
    .map((p) => ({ ...p }));
  return res.json({ boutique: vueBoutique(boutique), produits });
});

/* ---------- Commandes publiques ---------- */

function vueCommandePublique(commande) {
  const paiement = db().paiements.find((p) => p.commandeId === commande.id) || null;
  return {
    id: commande.id,
    numero: commande.numero,
    tokenSuivi: commande.tokenSuivi,
    client: commande.client,
    articles: commande.articles,
    sousTotal: commande.sousTotal,
    fraisLivraison: commande.fraisLivraison,
    total: commande.total,
    modePaiement: commande.modePaiement,
    statut: commande.statut,
    paiementStatut: commande.paiementStatut,
    note: commande.note,
    createdAt: commande.createdAt,
    misAJour: commande.misAJour,
    paiement: paiement
      ? {
          reference: paiement.reference,
          fournisseur: paiement.fournisseur,
          operateur: paiement.operateur,
          telephone: paiement.telephone,
          statut: paiement.statut,
          message: paiement.message,
        }
      : null,
  };
}

routeur.post('/public/boutiques/:slug/commandes', async (req, res) => {
  const boutique = boutiquePublique(req.params.slug);
  if (!boutique) return res.status(404).json({ erreur: 'Boutique introuvable.' });

  const corps = req.body || {};
  const client = {
    nom: texte(corps.client?.nom, 80),
    telephone: texte(corps.client?.telephone, 30),
    ville: texte(corps.client?.ville, 60) || boutique.ville,
    quartier: texte(corps.client?.quartier, 80),
    adresse: texte(corps.client?.adresse, 200),
  };
  if (client.nom.length < 2) return res.status(400).json({ erreur: 'Indiquez votre nom complet.' });
  if (client.telephone.replace(/[^0-9]/g, '').length < 9) {
    return res.status(400).json({ erreur: 'Indiquez un numéro de téléphone valide.' });
  }

  const demandes = Array.isArray(corps.articles) ? corps.articles : [];
  if (!demandes.length) return res.status(400).json({ erreur: 'Votre panier est vide.' });

  const modePaiement = corps.modePaiement === 'mobile_money' ? 'mobile_money' : 'livraison';
  const modeLivraison = corps.modeLivraison === 'retrait' ? 'retrait' : 'domicile';
  const articles = [];
  let sousTotal = 0;

  for (const ligne of demandes.slice(0, 40)) {
    const produit = db().produits.find(
      (p) => p.id === ligne.produitId && p.boutiqueId === boutique.id && p.actif,
    );
    if (!produit) return res.status(400).json({ erreur: 'Un article de votre panier n’est plus disponible.' });
    const quantite = Math.max(1, Math.min(20, Math.round(Number(ligne.quantite) || 1)));
    if (produit.stock >= 0 && quantite > produit.stock) {
      return res.status(409).json({ erreur: `Stock insuffisant pour « ${produit.nom} » (${produit.stock} restant).` });
    }
    sousTotal += produit.prix * quantite;
    articles.push({
      produitId: produit.id,
      nom: produit.nom,
      prix: produit.prix,
      quantite,
      taille: texte(ligne.taille, 20),
      image: produit.images[0] || '',
    });
  }

  const fraisLivraison = modeLivraison === 'retrait' ? 0 : Math.max(0, boutique.fraisLivraison || 0);
  const total = sousTotal + fraisLivraison;

  const commande = {
    id: nouvelId('cmd'),
    boutiqueId: boutique.id,
    numero: `VF-${codeCourt(6)}`,
    tokenSuivi: crypto.randomBytes(12).toString('hex'),
    client,
    articles,
    sousTotal,
    fraisLivraison,
    total,
    modeLivraison,
    modePaiement,
    note: texte(corps.note, 400),
    statut: 'en_attente',
    paiementStatut: modePaiement === 'mobile_money' ? 'en_attente' : 'non_paye',
    createdAt: new Date().toISOString(),
    misAJour: new Date().toISOString(),
  };

  for (const ligne of articles) {
    const produit = db().produits.find((p) => p.id === ligne.produitId);
    if (produit) produit.stock = Math.max(0, produit.stock - ligne.quantite);
  }

  db().commandes.push(commande);

  let paiement = null;
  if (modePaiement === 'mobile_money') {
    const operateur = OPERATEURS.find((o) => o.code === corps.operateur) || OPERATEURS[0];
    const telephone = texte(corps.telephonePaiement, 30) || client.telephone;
    const reference = `${commande.numero}-${codeCourt(4)}`;
    paiement = {
      id: nouvelId('pay'),
      commandeId: commande.id,
      reference,
      fournisseur: fournisseurActif(),
      operateur: operateur.code,
      telephone,
      montant: total,
      statut: 'en_attente',
      message: '',
      createdAt: new Date().toISOString(),
    };
    db().paiements.push(paiement);
    try {
      const resultat = await initierPaiement({
        reference,
        montant: total,
        telephone,
        operateur: operateur.code,
        description: `Commande ${commande.numero} — ${boutique.nom}`,
      });
      paiement.reference = resultat.reference || reference;
      paiement.statut = resultat.statut;
      paiement.message = resultat.message;
    } catch (erreur) {
      paiement.statut = 'echoue';
      paiement.message = `Le paiement n’a pas pu être initié : ${erreur.message}`;
      commande.paiementStatut = 'echoue';
    }
  }

  enregistrer();
  return res.status(201).json({ commande: vueCommandePublique(commande), boutique: vueBoutique(boutique) });
});

routeur.get('/public/suivi/:token', (req, res) => {
  const commande = db().commandes.find((c) => c.tokenSuivi === req.params.token);
  if (!commande) return res.status(404).json({ erreur: 'Commande introuvable.' });
  const boutique = db().boutiques.find((b) => b.id === commande.boutiqueId);
  return res.json({ commande: vueCommandePublique(commande), boutique: boutique ? vueBoutique(boutique) : null });
});

/* ---------- Paiements Mobile Money ---------- */

function commandeParToken(token) {
  return db().commandes.find((c) => c.tokenSuivi === token) || null;
}

function marquerPaye(commande, paiement) {
  commande.paiementStatut = 'paye';
  if (commande.statut === 'en_attente') commande.statut = 'confirmee';
  commande.misAJour = new Date().toISOString();
  if (paiement) paiement.statut = 'paye';
  enregistrer();
}

routeur.post('/paiements/initier', async (req, res) => {
  const commande = commandeParToken(texte(req.body?.token, 80));
  if (!commande) return res.status(404).json({ erreur: 'Commande introuvable.' });
  if (commande.paiementStatut === 'paye') return res.status(409).json({ erreur: 'Cette commande est déjà payée.' });

  const operateur = OPERATEURS.find((o) => o.code === req.body?.operateur) || OPERATEURS[0];
  const telephone = texte(req.body?.telephone, 30) || commande.client.telephone;
  const boutique = db().boutiques.find((b) => b.id === commande.boutiqueId);

  let paiement = db().paiements.find((p) => p.commandeId === commande.id);
  if (!paiement) {
    paiement = {
      id: nouvelId('pay'),
      commandeId: commande.id,
      reference: `${commande.numero}-${codeCourt(4)}`,
      fournisseur: fournisseurActif(),
      operateur: operateur.code,
      telephone,
      montant: commande.total,
      statut: 'en_attente',
      message: '',
      createdAt: new Date().toISOString(),
    };
    db().paiements.push(paiement);
  } else {
    paiement.operateur = operateur.code;
    paiement.telephone = telephone;
    paiement.fournisseur = fournisseurActif();
  }

  try {
    const resultat = await initierPaiement({
      reference: paiement.reference,
      montant: commande.total,
      telephone,
      operateur: operateur.code,
      description: `Commande ${commande.numero} — ${boutique?.nom || 'VendiFlow'}`,
    });
    paiement.reference = resultat.reference || paiement.reference;
    paiement.statut = resultat.statut;
    paiement.message = resultat.message;
    commande.paiementStatut = 'en_attente';
  } catch (erreur) {
    paiement.statut = 'echoue';
    paiement.message = `Le paiement n’a pas pu être initié : ${erreur.message}`;
    commande.paiementStatut = 'echoue';
  }
  enregistrer();
  res.json({ commande: vueCommandePublique(commande) });
});

routeur.get('/paiements/:reference/statut', async (req, res) => {
  const paiement = db().paiements.find((p) => p.reference === req.params.reference);
  if (!paiement) return res.status(404).json({ erreur: 'Paiement introuvable.' });
  const commande = db().commandes.find((c) => c.id === paiement.commandeId);
  const token = texte(req.query?.token, 80);
  if (!commande || commande.tokenSuivi !== token) {
    return res.status(403).json({ erreur: 'Accès refusé.' });
  }
  if (paiement.statut !== 'paye') {
    try {
      const resultat = await verifierPaiement(paiement.reference);
      if (resultat.statut === 'paye' || resultat.statut === 'echoue') {
        if (resultat.statut === 'paye') marquerPaye(commande, paiement);
        else {
          paiement.statut = 'echoue';
          commande.paiementStatut = 'echoue';
          enregistrer();
        }
      }
    } catch (erreur) {
      paiement.message = `Vérification impossible : ${erreur.message}`;
      enregistrer();
    }
  }
  return res.json({ commande: vueCommandePublique(commande) });
});

routeur.post('/paiements/simuler', (req, res) => {
  if (fournisseurActif() !== 'simulation') {
    return res.status(409).json({ erreur: 'La confirmation manuelle est désactivée : fournisseur Mobile Money actif.' });
  }
  const commande = commandeParToken(texte(req.body?.token, 80));
  if (!commande) return res.status(404).json({ erreur: 'Commande introuvable.' });
  const paiement = db().paiements.find((p) => p.commandeId === commande.id);
  if (!paiement) return res.status(400).json({ erreur: 'Aucun paiement Mobile Money pour cette commande.' });
  if (paiement.statut !== 'paye') {
    paiement.message = 'Paiement de démonstration confirmé.';
    marquerPaye(commande, paiement);
  }
  res.json({ commande: vueCommandePublique(commande) });
});

export default routeur;
