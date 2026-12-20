import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attacherUtilisateur } from './lib/auth.js';
import { dossierUploads, DATA_DIR } from './lib/db.js';
import { initialiserDonnees } from './seed.js';
import authRoutes from './routes/auth.js';
import boutiqueRoutes from './routes/boutiques.js';
import publicRoutes from './routes/public.js';
import formationRoutes from './routes/formation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const racine = path.join(__dirname, '..');
const dossierClient = path.join(racine, 'client', 'dist');

initialiserDonnees();

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(express.json({ limit: '8mb' }));
app.use(attacherUtilisateur);

app.use('/uploads', express.static(dossierUploads(), { maxAge: '7d' }));
app.use('/api/auth', authRoutes);
app.use('/api', boutiqueRoutes);
app.use('/api', publicRoutes);
app.use('/api', formationRoutes);

app.get('/api/sante', (_req, res) => {
  res.json({
    statut: 'ok',
    application: 'VendiFlow Fashion Cameroon',
    paiementFournisseur: process.env.CAMPAY_PERMANENT_TOKEN ? 'campay' : 'simulation',
    donnees: DATA_DIR,
  });
});

if (fs.existsSync(dossierClient)) {
  app.use(express.static(dossierClient, { maxAge: '1h', index: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    return res.sendFile(path.join(dossierClient, 'index.html'));
  });
} else {
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.status(503).send('Interface en cours de construction.');
  });
}

app.use('/api', (_req, res) => {
  res.status(404).json({ erreur: 'Route API inconnue.' });
});

app.use((erreur, _req, res, _next) => {
  console.error('Erreur serveur :', erreur);
  const statut = erreur.type === 'entity.too.large' ? 413 : 500;
  res.status(statut).json({
    erreur: statut === 413 ? 'Contenu trop volumineux.' : 'Une erreur interne est survenue.',
  });
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`VendiFlow Fashion Cameroon démarré sur http://0.0.0.0:${PORT}`);
});
