import crypto from 'node:crypto';
import { db, enregistrer } from './db.js';

const DUREE_SESSION = 1000 * 60 * 60 * 24 * 30;
const NOM_COOKIE = 'vf_session';

export function hacherMotDePasse(motDePasse, sel = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(motDePasse, sel, 64).toString('hex');
  return { sel, hash };
}

export function verifierMotDePasse(motDePasse, sel, hashAttendu) {
  try {
    const calcule = crypto.scryptSync(motDePasse, sel, 64).toString('hex');
    const a = Buffer.from(calcule, 'hex');
    const b = Buffer.from(hashAttendu, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function lireCookies(entete) {
  const resultat = {};
  String(entete || '')
    .split(';')
    .forEach((morceau) => {
      const i = morceau.indexOf('=');
      if (i > 0) {
        resultat[morceau.slice(0, i).trim()] = decodeURIComponent(morceau.slice(i + 1).trim());
      }
    });
  return resultat;
}

function estHttps(req) {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

export function creerSession(utilisateurId, req, res) {
  const token = crypto.randomBytes(24).toString('hex');
  db().sessions.push({ token, utilisateurId, expiration: Date.now() + DUREE_SESSION });
  enregistrer();
  const attributs = [
    `${NOM_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(DUREE_SESSION / 1000)}`,
  ];
  if (estHttps(req)) attributs.push('Secure');
  res.setHeader('Set-Cookie', attributs.join('; '));
  return token;
}

export function detruireSession(req, res) {
  const { [NOM_COOKIE]: token } = lireCookies(req.headers.cookie);
  if (token) {
    db().sessions = db().sessions.filter((s) => s.token !== token);
    enregistrer();
  }
  res.setHeader('Set-Cookie', `${NOM_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function attacherUtilisateur(req, _res, next) {
  const { [NOM_COOKIE]: token } = lireCookies(req.headers.cookie);
  req.utilisateur = null;
  if (token) {
    const session = db().sessions.find((s) => s.token === token && s.expiration > Date.now());
    if (session) {
      req.utilisateur = db().utilisateurs.find((u) => u.id === session.utilisateurId) || null;
    }
  }
  next();
}

export function exigerAuth(req, res, next) {
  if (!req.utilisateur) {
    return res.status(401).json({ erreur: 'Vous devez être connecté pour accéder à cette ressource.' });
  }
  return next();
}

export function utilisateurPublic(u) {
  if (!u) return null;
  return { id: u.id, nom: u.nom, email: u.email, telephone: u.telephone, createdAt: u.createdAt };
}
