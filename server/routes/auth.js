import express from 'express';
import { db, enregistrer, nouvelId } from '../lib/db.js';
import {
  creerSession,
  detruireSession,
  exigerAuth,
  hacherMotDePasse,
  utilisateurPublic,
  verifierMotDePasse,
} from '../lib/auth.js';

const routeur = express.Router();

const nettoyerEmail = (v) => String(v || '').trim().toLowerCase();
const nettoyerTexte = (v, max = 120) => String(v || '').trim().slice(0, max);

routeur.post('/inscription', (req, res) => {
  const nom = nettoyerTexte(req.body?.nom, 80);
  const email = nettoyerEmail(req.body?.email);
  const motDePasse = String(req.body?.motDePasse || '');
  const telephone = nettoyerTexte(req.body?.telephone, 30);

  if (nom.length < 2) return res.status(400).json({ erreur: 'Indiquez votre nom complet.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ erreur: 'Adresse e-mail invalide.' });
  if (motDePasse.length < 6) return res.status(400).json({ erreur: 'Le mot de passe doit contenir au moins 6 caractères.' });
  if (db().utilisateurs.some((u) => u.email === email)) {
    return res.status(409).json({ erreur: 'Un compte existe déjà avec cet e-mail.' });
  }

  const { sel, hash } = hacherMotDePasse(motDePasse);
  const utilisateur = {
    id: nouvelId('usr'),
    nom,
    email,
    telephone,
    sel,
    hash,
    createdAt: new Date().toISOString(),
  };
  db().utilisateurs.push(utilisateur);
  enregistrer();
  creerSession(utilisateur.id, req, res);
  return res.status(201).json({ utilisateur: utilisateurPublic(utilisateur) });
});

routeur.post('/connexion', (req, res) => {
  const email = nettoyerEmail(req.body?.email);
  const motDePasse = String(req.body?.motDePasse || '');
  const utilisateur = db().utilisateurs.find((u) => u.email === email);
  if (!utilisateur || !verifierMotDePasse(motDePasse, utilisateur.sel, utilisateur.hash)) {
    return res.status(401).json({ erreur: 'E-mail ou mot de passe incorrect.' });
  }
  creerSession(utilisateur.id, req, res);
  return res.json({ utilisateur: utilisateurPublic(utilisateur) });
});

routeur.post('/deconnexion', (req, res) => {
  detruireSession(req, res);
  res.json({ ok: true });
});

routeur.get('/moi', exigerAuth, (req, res) => {
  const boutiques = db().boutiques.filter((b) => b.utilisateurId === req.utilisateur.id);
  res.json({ utilisateur: utilisateurPublic(req.utilisateur), boutiques });
});

export default routeur;
