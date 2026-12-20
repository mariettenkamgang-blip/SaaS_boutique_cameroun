import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const structureVide = () => ({
  utilisateurs: [],
  sessions: [],
  boutiques: [],
  produits: [],
  commandes: [],
  paiements: [],
  progression: [],
});

let etat = structureVide();

try {
  if (fs.existsSync(DB_FILE)) {
    etat = { ...structureVide(), ...JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) };
  }
} catch (erreur) {
  console.error('Base de données illisible, réinitialisation :', erreur.message);
  etat = structureVide();
}

export function db() {
  return etat;
}

export function enregistrer() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(etat));
    fs.renameSync(tmp, DB_FILE);
  } catch (erreur) {
    console.error('Écriture base impossible :', erreur.message);
  }
}

export function nouvelId(prefixe) {
  return `${prefixe}_${crypto.randomBytes(6).toString('hex')}`;
}

export function codeCourt(longueur = 6) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let sortie = '';
  for (let i = 0; i < longueur; i += 1) {
    sortie += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return sortie;
}

export function dossierUploads() {
  const dossier = path.join(DATA_DIR, 'uploads');
  fs.mkdirSync(dossier, { recursive: true });
  return dossier;
}

export { DATA_DIR };
