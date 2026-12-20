# VendiFlow Fashion Cameroon

SaaS e-commerce en français conçu pour les commerçants de mode au Cameroun : créer une boutique en ligne, ajouter des produits avec images et prix en FCFA, gérer les commandes, encaisser par Mobile Money (MTN MoMo, Orange Money, Moov Money) et se former à la vente en ligne.

## Fonctionnalités

- **Espace commerçant** : inscription/connexion, création de boutique (nom, lien public, couleur, ville, frais de livraison, WhatsApp), tableau de bord (chiffre d'affaires encaissé, montants en attente, commandes, stock faible).
- **Catalogue** : produits avec photos (téléversement ou URL), prix en FCFA, prix barré, catégorie, tailles, couleurs, stock, activation/suspension.
- **Boutique publique** (`/b/:slug`) : vitrine moderne mobile-first, recherche, filtres par catégorie, fiche produit multi-images, panier, commande avec livraison à domicile ou retrait.
- **Mobile Money** : le client choisit son opérateur, une demande de paiement est envoyée sur son numéro, il valide, puis la boutique vérifie la confirmation. Le paiement à la livraison reste disponible.
- **Commandes** : liste filtrable, détail (articles, client, paiement), mise à jour du statut (en attente → confirmée → expédiée → livrée / annulée), contact WhatsApp du client, alerte de remboursement si annulation après encaissement.
- **Suivi client** (`/suivi/:token`) : lien de suivi, étapes de progression, panneau de paiement.
- **Formation** : leçons courtes en français avec progression sauvegardée par compte.
- **Démo** : boutique « Maison Wouri » (`/b/maison-wouri`) et compte commerçant `demo@vendiflow.cm` / `demo1234`.

## Paiement Mobile Money : fournisseur réel ou mode démonstration

Sans clé fournisseur, l'application tourne en **mode démonstration** explicite : aucun prélèvement réel, le paiement est confirmé par le bouton de démonstration, et l'interface l'indique clairement.

Pour encaisser réellement via [Campay](https://www.campay.net) (agrégateur Mobile Money camerounais), ajoutez la variable d'environnement suivante (Settings → Environment variables) puis redéployez :

| Variable | Description |
| --- | --- |
| `CAMPAY_PERMANENT_TOKEN` | Jeton permanent de l'application Campay |
| `CAMPAY_BASE_URL` | Facultatif — par défaut `https://demo.campay.net/api` (environnement de test Campay) ; en production, utilisez l'URL fournie par Campay |

Avec la clé, `POST /api/paiements/initier` appelle Campay (`/token/` puis `/collect/`), et `GET /api/paiements/:reference/statut` interroge `/transaction/:reference/`. Les numéros doivent être saisis avec l'indicatif 237 (le serveur ajoute `237` si nécessaire).

> La vérification technique du parcours Campay (webhook ou interrogation de statut) n'est pas couverte par les tests automatisés car elle nécessite un compte Campay actif.

## Technologies

- **Serveur** : Node.js (ESM), Express 5, stockage JSON persistant (`data/db.json`), fichiers téléversés dans `data/uploads`, sessions par cookie `HttpOnly` + hachage `scrypt`. Aucun module natif, image Alpine compatible.
- **Client** : React 19, React Router 7, Vite 7. Design system CSS maison (aucune dépendance UI), interface 100 % en français, mobile-first.

## Lancer localement

```bash
npm install            # dépendances serveur (Express)
npm run build          # installe le client et produit client/dist
npm start              # sert l'API + l'interface sur http://localhost:3000
npm test               # test de fumée API de bout en bout (serveur temporaire)
```

Le serveur écoute sur `process.env.PORT` (3000 par défaut) et sur `0.0.0.0`.

## API principale

| Route | Usage |
| --- | --- |
| `POST /api/auth/inscription`, `POST /api/auth/connexion`, `POST /api/auth/deconnexion`, `GET /api/auth/moi` | Authentification |
| `GET/POST /api/boutiques`, `PATCH /api/boutiques/:id` | Boutiques du commerçant |
| `GET /api/boutiques/:id/statistiques`, `GET /api/boutiques/:id/commandes` | Tableau de bord et commandes |
| `GET/POST /api/boutiques/:id/produits`, `PATCH/DELETE /api/produits/:id` | Produits |
| `PATCH /api/commandes/:id` | Statut d'une commande |
| `POST /api/uploads` | Téléversement image (data URL, 3 Mo max, JPG/PNG/WEBP/GIF) |
| `GET /api/public/boutiques/:slug`, `POST /api/public/boutiques/:slug/commandes` | Vitrine et commande client |
| `POST /api/paiements/initier`, `GET /api/paiements/:reference/statut` | Mobile Money |
| `POST /api/paiements/simuler` | Confirmation en mode démonstration uniquement |
| `GET /api/public/suivi/:token` | Suivi public d'une commande |
| `GET /api/formation`, `POST /api/formation/:id/terminer` | Formation |

## Notes de déploiement

- `npm run build` produit `client/dist` ; `npm start` sert le client et l'API sur le même port.
- La base est un fichier JSON dans le dossier `data/` : sur un hébergement sans disque persistant (offre gratuite), les données créées peuvent ne pas survivre à un redéploiement. La démo est recréée automatiquement au démarrage si la base est vide.
