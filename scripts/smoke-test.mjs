/**
 * Test de fumée fonctionnel de bout en bout (API + règles métier).
 * Démarre un serveur temporaire sur une base isolée (DATA_DIR jetable, mode paiement simulation),
 * exécute un parcours commerçant + client réaliste, puis arrête le serveur.
 * Usage : node scripts/smoke-test.mjs  (ou npm test)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dossierDonnees = fs.mkdtempSync(path.join(os.tmpdir(), 'vendiflow-test-'));

function portLibre() {
  return new Promise((resolve, reject) => {
    const serveur = net.createServer();
    serveur.once('error', reject);
    serveur.listen(0, '127.0.0.1', () => {
      const { port } = serveur.address();
      serveur.close(() => resolve(port));
    });
  });
}

const PORT = await portLibre();
const BASE = `http://127.0.0.1:${PORT}`;

const environnement = { ...process.env, PORT: String(PORT), DATA_DIR: dossierDonnees };
delete environnement.CAMPAY_PERMANENT_TOKEN;
delete environnement.CAMPAY_BASE_URL;

const serveur = spawn(process.execPath, ['server/index.js'], {
  cwd: racine,
  env: environnement,
  stdio: ['ignore', 'pipe', 'pipe'],
});
let journalServeur = '';
serveur.stdout.on('data', (morceau) => (journalServeur += morceau));
serveur.stderr.on('data', (morceau) => (journalServeur += morceau));

async function attendreServeur() {
  for (let i = 0; i < 80; i += 1) {
    if (serveur.exitCode !== null) throw new Error(`Le serveur s’est arrêté au démarrage :\n${journalServeur}`);
    try {
      const reponse = await fetch(`${BASE}/api/sante`);
      if (reponse.ok) return;
    } catch {
      /* pas encore prêt */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Serveur injoignable après 12 s :\n${journalServeur}`);
}

/** Client HTTP simple avec support cookie de session. */
function creerClient() {
  let cookie = '';
  return async function appel(methode, chemin, corps, { envoyerCookie = true } = {}) {
    const entetes = {};
    if (corps !== undefined) entetes['Content-Type'] = 'application/json';
    if (envoyerCookie && cookie) entetes.Cookie = cookie;
    const reponse = await fetch(`${BASE}${chemin}`, {
      method: methode,
      headers: entetes,
      body: corps !== undefined ? JSON.stringify(corps) : undefined,
    });
    const brutes = reponse.headers.getSetCookie?.() || (reponse.headers.get('set-cookie') ? [reponse.headers.get('set-cookie')] : []);
    if (brutes.length) {
      cookie = brutes.map((c) => c.split(';')[0]).join('; ');
    }
    const type = reponse.headers.get('content-type') || '';
    const donnees = type.includes('application/json') ? await reponse.json() : await reponse.text();
    return { statut: reponse.status, donnees };
  };
}

const resultats = [];
async function etape(nom, fn) {
  try {
    await fn();
    resultats.push({ nom, ok: true });
    console.log(`  ✓ ${nom}`);
  } catch (erreur) {
    resultats.push({ nom, ok: false, erreur });
    console.log(`  ✗ ${nom}\n      ${erreur.message.split('\n').join('\n      ')}`);
  }
}

try {
  await attendreServeur();
  const publique = creerClient();
  const demo = creerClient();
  const autre = creerClient();
  const contexte = {};

  console.log('Test de fumée VendiFlow Fashion Cameroon');

  await etape('Santé : serveur démarré en mode paiement simulation', async () => {
    const { statut, donnees } = await publique('GET', '/api/sante');
    assert.equal(statut, 200);
    assert.equal(donnees.statut, 'ok');
    assert.equal(donnees.paiementFournisseur, 'simulation');
  });

  await etape('Configuration publique : 3 opérateurs Mobile Money', async () => {
    const { statut, donnees } = await publique('GET', '/api/public/configuration');
    assert.equal(statut, 200);
    assert.equal(donnees.operateurs.length, 3);
    assert.deepEqual(
      donnees.operateurs.map((o) => o.code).sort(),
      ['moov', 'mtn', 'orange'],
    );
  });

  await etape('Boutique démo Maison Wouri visible avec ses produits', async () => {
    const { statut, donnees } = await publique('GET', '/api/public/boutiques/maison-wouri');
    assert.equal(statut, 200);
    assert.equal(donnees.boutique.nom, 'Maison Wouri');
    assert.ok(donnees.produits.length >= 6, `produits démo: ${donnees.produits.length}`);
    assert.ok(donnees.produits.every((p) => p.prix > 0));
  });

  await etape('Accès commerçant refusé sans session (401)', async () => {
    const { statut } = await publique('GET', '/api/boutiques');
    assert.equal(statut, 401);
  });

  await etape('Connexion démo + /api/auth/moi retourne la boutique', async () => {
    const { statut, donnees } = await demo('POST', '/api/auth/connexion', {
      email: 'demo@vendiflow.cm',
      motDePasse: 'demo1234',
    });
    assert.equal(statut, 200);
    assert.equal(donnees.utilisateur.email, 'demo@vendiflow.cm');
    const moi = await demo('GET', '/api/auth/moi');
    assert.equal(moi.statut, 200);
    assert.equal(moi.donnees.boutiques.length, 1);
    assert.equal(moi.donnees.boutiques[0].slug, 'maison-wouri');
    contexte.boutique = moi.donnees.boutiques[0];
  });

  await etape('Création d’une boutique par un nouveau commerçant (slug unique)', async () => {
    const inscription = await autre('POST', '/api/auth/inscription', {
      nom: 'Testeur Autre',
      email: 'autre@test.cm',
      motDePasse: 'secret1234',
      telephone: '699000111',
    });
    assert.equal(inscription.statut, 201);
    const creation = await autre('POST', '/api/boutiques', {
      nom: 'Atelier Test',
      description: 'Boutique de test',
      ville: 'Yaoundé',
      fraisLivraison: 2000,
      whatsapp: '699000111',
    });
    assert.equal(creation.statut, 201);
    contexte.boutiqueAutre = creation.donnees.boutique;
    assert.equal(contexte.boutiqueAutre.slug, 'atelier-test');
    assert.equal(contexte.boutiqueAutre.fraisLivraison, 2000);
  });

  let idProduitAutre;
  await etape('Ajout d’un produit avec photo (URL) et prix FCFA', async () => {
    const { statut, donnees } = await autre('POST', `/api/boutiques/${contexte.boutiqueAutre.id}/produits`, {
      nom: 'Boubou brodé',
      description: 'Boubou en bazin riche',
      prix: 25000,
      prixBarre: 30000,
      categorie: 'Robes',
      tailles: ['M', 'L', 'XL'],
      couleurs: ['Bleu', 'Or'],
      stock: 5,
      images: ['/demo/ensemble.svg'],
      actif: true,
    });
    assert.equal(statut, 201);
    idProduitAutre = donnees.produit.id;
    assert.equal(donnees.produit.prix, 25000);
    assert.equal(donnees.produit.stock, 5);
  });

  await etape('Téléversement d’image accepté (data URL PNG) et image invalide rejetée', async () => {
    const pngUnPixel =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const ok = await autre('POST', '/api/uploads', { donnees: pngUnPixel, nom: 'pixel.png' });
    assert.equal(ok.statut, 201, JSON.stringify(ok.donnees));
    assert.ok(String(ok.donnees.url).startsWith('/uploads/'));
    const imageServie = await fetch(`${BASE}${ok.donnees.url}`);
    assert.equal(imageServie.status, 200);
    assert.equal(imageServie.headers.get('content-type'), 'image/png');

    const refus = await autre('POST', '/api/uploads', { donnees: 'data:text/html;base64,PHNjcmlwdD4=' });
    assert.equal(refus.statut, 400);

    const maj = await autre('PATCH', `/api/produits/${idProduitAutre}`, { images: [ok.donnees.url] });
    assert.equal(maj.statut, 200);
    assert.deepEqual(maj.donnees.produit.images, [ok.donnees.url]);
  });

  await etape('Cloisonnement : un autre commerçant ne peut ni modifier ni commander le produit d’autrui', async () => {
    const maj = await demo('PATCH', `/api/produits/${idProduitAutre}`, { prix: 1 });
    assert.equal(maj.statut, 404);
    const stat = await demo('GET', `/api/boutiques/${contexte.boutiqueAutre.id}/statistiques`);
    assert.equal(stat.statut, 404);
  });

  await etape('Vitrine publique : produit publié visible avec prix et stock', async () => {
    const { statut, donnees } = await publique('GET', '/api/public/boutiques/atelier-test');
    assert.equal(statut, 200);
    assert.equal(donnees.produits.length, 1);
    assert.equal(donnees.produits[0].nom, 'Boubou brodé');
    assert.equal(donnees.produits[0].prix, 25000);
    contexte.produit = donnees.produits[0];
  });

  await etape('Commande client Mobile Money (MTN) : total FCFA, frais livraison, stock décrémenté', async () => {
    const { statut, donnees } = await publique('POST', '/api/public/boutiques/atelier-test/commandes', {
      client: { nom: 'Cliente Fictive', telephone: '677123456', ville: 'Douala', quartier: 'Bonapriso', adresse: 'Rue 12' },
      articles: [{ produitId: contexte.produit.id, quantite: 2, taille: 'L' }],
      modeLivraison: 'domicile',
      modePaiement: 'mobile_money',
      operateur: 'mtn',
      telephonePaiement: '677123456',
      note: 'Livrer le matin',
    });
    assert.equal(statut, 201, JSON.stringify(donnees));
    const c = donnees.commande;
    assert.equal(c.sousTotal, 50000);
    assert.equal(c.fraisLivraison, 2000);
    assert.equal(c.total, 52000);
    assert.equal(c.statut, 'en_attente');
    assert.equal(c.paiementStatut, 'en_attente');
    assert.equal(c.paiement.fournisseur, 'simulation');
    assert.equal(c.paiement.operateur, 'mtn');
    assert.ok(c.tokenSuivi);
    contexte.commande = c;

    const vitrine = await publique('GET', '/api/public/boutiques/atelier-test');
    assert.equal(vitrine.donnees.produits[0].stock, 3);
  });

  await etape('Commande refusée si stock insuffisant (409)', async () => {
    const { statut } = await publique('POST', '/api/public/boutiques/atelier-test/commandes', {
      client: { nom: 'Cliente Fictive', telephone: '677123456' },
      articles: [{ produitId: contexte.produit.id, quantite: 10 }],
      modeLivraison: 'retrait',
      modePaiement: 'livraison',
    });
    assert.equal(statut, 409);
  });

  await etape('Commande à la livraison avec retrait : livraison gratuite', async () => {
    const { statut, donnees } = await publique('POST', '/api/public/boutiques/atelier-test/commandes', {
      client: { nom: 'Client Retrait', telephone: '690000222' },
      articles: [{ produitId: contexte.produit.id, quantite: 1 }],
      modeLivraison: 'retrait',
      modePaiement: 'livraison',
    });
    assert.equal(statut, 201);
    assert.equal(donnees.commande.fraisLivraison, 0);
    assert.equal(donnees.commande.total, 25000);
    assert.equal(donnees.commande.paiementStatut, 'non_paye');
    contexte.commandeLivraison = donnees.commande;
  });

  await etape('Statut de paiement protégé : jeton de suivi obligatoire (403 sinon)', async () => {
    const ref = contexte.commande.paiement.reference;
    const sansToken = await publique('GET', `/api/paiements/${encodeURIComponent(ref)}/statut`);
    assert.equal(sansToken.statut, 403);
    const avecToken = await publique(
      'GET',
      `/api/paiements/${encodeURIComponent(ref)}/statut?token=${contexte.commande.tokenSuivi}`,
    );
    assert.equal(avecToken.statut, 200);
  });

  await etape('Confirmation Mobile Money (mode démo) : commande payée et confirmée', async () => {
    const { statut, donnees } = await publique('POST', '/api/paiements/simuler', {
      token: contexte.commande.tokenSuivi,
    });
    assert.equal(statut, 200);
    assert.equal(donnees.commande.paiementStatut, 'paye');
    assert.equal(donnees.commande.statut, 'confirmee');
    contexte.commande = donnees.commande;
  });

  await etape('Suivi public accessible via token', async () => {
    const { statut, donnees } = await publique('GET', `/api/public/suivi/${contexte.commande.tokenSuivi}`);
    assert.equal(statut, 200);
    assert.equal(donnees.commande.numero, contexte.commande.numero);
    assert.equal(donnees.boutique.nom, 'Atelier Test');
    const inconnu = await publique('GET', '/api/public/suivi/token-inexistant');
    assert.equal(inconnu.statut, 404);
  });

  await etape('Commerçant : commandes, chiffre d’affaires encaissé, changement de statut', async () => {
    const liste = await autre('GET', `/api/boutiques/${contexte.boutiqueAutre.id}/commandes`);
    assert.equal(liste.statut, 200);
    assert.equal(liste.donnees.commandes.length, 2);

    const stats = await autre('GET', `/api/boutiques/${contexte.boutiqueAutre.id}/statistiques`);
    assert.equal(stats.statut, 200);
    assert.equal(stats.donnees.statistiques.chiffreAffaires, 52000);
    assert.equal(stats.donnees.statistiques.enAttente, 25000);
    assert.equal(stats.donnees.statistiques.nombreCommandes, 2);

    const maj = await autre('PATCH', `/api/commandes/${contexte.commande.id}`, { statut: 'expediee' });
    assert.equal(maj.statut, 200);
    assert.equal(maj.donnees.commande.statut, 'expediee');
    const invalide = await autre('PATCH', `/api/commandes/${contexte.commande.id}`, { statut: 'inconnu' });
    assert.equal(invalide.statut, 400);
  });

  await etape('Annulation après encaissement : alerte de remboursement posée', async () => {
    const annulation = await autre('PATCH', `/api/commandes/${contexte.commande.id}`, { statut: 'annulee' });
    assert.equal(annulation.statut, 200);
    assert.equal(annulation.donnees.commande.remboursement, true);
    const suivi = await publique('GET', `/api/public/suivi/${contexte.commande.tokenSuivi}`);
    assert.equal(suivi.donnees.commande.statut, 'annulee');
  });

  await etape('Formation : leçons accessibles, progression persistée par compte', async () => {
    const avant = await publique('GET', '/api/formation');
    assert.equal(avant.statut, 200);
    assert.ok(avant.donnees.cours.length >= 3);
    assert.equal(avant.donnees.progression.termines, 0);

    const sansAuth = await publique('POST', `/api/formation/${avant.donnees.cours[0].id}/terminer`);
    assert.equal(sansAuth.statut, 401);

    const fin = await autre('POST', `/api/formation/${avant.donnees.cours[0].id}/terminer`);
    assert.equal(fin.statut, 200);
    const apres = await autre('GET', '/api/formation');
    assert.equal(apres.donnees.progression.termines, 1);
  });

  await etape('Déconnexion : session invalidée', async () => {
    const sortie = await autre('POST', '/api/auth/deconnexion');
    assert.equal(sortie.statut, 200);
    const moi = await autre('GET', '/api/auth/moi');
    assert.equal(moi.statut, 401);
  });

  const echecs = resultats.filter((r) => !r.ok);
  console.log(`\n${resultats.length - echecs.length}/${resultats.length} vérifications réussies.`);
  if (echecs.length) {
    console.error('Échecs :', echecs.map((e) => e.nom).join(', '));
    process.exitCode = 1;
  }
} catch (erreur) {
  console.error('Erreur du test de fumée :', erreur);
  console.error('--- Journal serveur ---\n' + journalServeur);
  process.exitCode = 1;
} finally {
  serveur.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 200));
  if (serveur.exitCode === null) serveur.kill('SIGKILL');
  fs.rmSync(dossierDonnees, { recursive: true, force: true });
}
