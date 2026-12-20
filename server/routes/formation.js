import express from 'express';
import { db, enregistrer } from '../lib/db.js';
import { exigerAuth } from '../lib/auth.js';
import { COURS } from '../formation-donnees.js';

const routeur = express.Router();

routeur.get('/formation', (req, res) => {
  const termine = req.utilisateur
    ? db()
        .progression.filter((p) => p.utilisateurId === req.utilisateur.id)
        .map((p) => p.coursId)
    : [];
  res.json({
    cours: COURS.map((c) => ({ ...c, termine: termine.includes(c.id) })),
    progression: {
      total: COURS.length,
      termines: termine.filter((id) => COURS.some((c) => c.id === id)).length,
    },
  });
});

routeur.post('/formation/:id/terminer', exigerAuth, (req, res) => {
  const cours = COURS.find((c) => c.id === req.params.id);
  if (!cours) return res.status(404).json({ erreur: 'Leçon introuvable.' });
  const existe = db().progression.find(
    (p) => p.utilisateurId === req.utilisateur.id && p.coursId === cours.id,
  );
  if (!existe) {
    db().progression.push({
      utilisateurId: req.utilisateur.id,
      coursId: cours.id,
      termineLe: new Date().toISOString(),
    });
    enregistrer();
  }
  res.json({ ok: true });
});

export default routeur;
