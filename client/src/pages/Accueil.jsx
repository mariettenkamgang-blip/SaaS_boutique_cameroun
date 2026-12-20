import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formaterFcfa } from '../api.js';

const FONCTIONNALITES = [
  {
    icone: '🛍️',
    titre: 'Boutique en ligne prête à partager',
    texte:
      'Créez votre vitrine en quelques minutes, obtenez un lien public et partagez-le sur WhatsApp, Facebook et TikTok.',
  },
  {
    icone: '📸',
    titre: 'Produits avec photos et prix FCFA',
    texte:
      'Importez vos photos depuis votre téléphone, fixez vos prix en FCFA, gérez tailles, couleurs et stock sans effort.',
  },
  {
    icone: '📦',
    titre: 'Commandes centralisées',
    texte:
      'Chaque commande arrive dans votre tableau de bord : client, articles, livraison. Suivez-la de l’attente à la livraison.',
  },
  {
    icone: '📱',
    titre: 'Mobile Money intégré',
    texte:
      'MTN Mobile Money, Orange Money, Moov Money : vos clients paient depuis leur téléphone et vous voyez le statut en direct.',
  },
  {
    icone: '🎓',
    titre: 'Formation mode & e-commerce',
    texte:
      'Six leçons pratiques en français : photo produit, calcul des prix, livraison, sécurité Mobile Money et vente sur les réseaux.',
  },
  {
    icone: '📊',
    titre: 'Chiffre d’affaires en clair',
    texte:
      'Suivez votre chiffre d’affaires encaissé, les montants en attente, votre stock faible et vos meilleures ventes.',
  },
];

const ETAPES = [
  {
    titre: 'Créez votre compte',
    texte: 'Inscription gratuite avec votre e-mail. Votre espace commerçant est prêt immédiatement.',
  },
  {
    titre: 'Publiez vos articles',
    texte: 'Ajoutez photos, prix en FCFA, tailles et stock. Votre boutique publique est en ligne.',
  },
  {
    titre: 'Encaissez par Mobile Money',
    texte: 'Vos clients commandent et paient depuis leur téléphone. Vous suivez tout dans le tableau de bord.',
  },
];

export default function Accueil() {
  const [boutiques, setBoutiques] = useState([]);
  const [cours, setCours] = useState([]);

  useEffect(() => {
    api('/api/public/vitrines')
      .then((d) => setBoutiques(d.boutiques || []))
      .catch(() => setBoutiques([]));
    api('/api/formation')
      .then((d) => setCours(d.cours || []))
      .catch(() => setCours([]));
  }, []);

  return (
    <div>
      <header className="entete">
        <div className="conteneur entete-inner">
          <Link to="/" className="logo">
            <span className="logo-marque">V</span>
            <span>
              VendiFlow
              <small>Fashion Cameroon</small>
            </span>
          </Link>
          <nav className="nav-publique">
            <a href="#fonctionnalites" className="nav-mobile-cache">
              Fonctionnalités
            </a>
            <a href="#formation" className="nav-mobile-cache">
              Formation
            </a>
            <Link to="/connexion">Se connecter</Link>
            <Link to="/inscription" className="btn btn-principal btn-petit">
              Créer ma boutique
            </Link>
          </nav>
        </div>
      </header>

      <section className="hero">
        <div className="conteneur hero-grille">
          <div>
            <span className="hero-badge">🇨🇲 Fait pour les commerçants camerounais</span>
            <h1>
              Vendez votre mode en ligne, <em>encaissez en Mobile Money</em>.
            </h1>
            <p className="hero-sous-titre">
              VendiFlow Fashion Cameroon est la plateforme tout-en-un des boutiques de mode : catalogue avec
              photos, prix en FCFA, commandes suivies et paiement Mobile Money — plus une formation complète
              pour vendre mieux.
            </p>
            <div className="hero-actions">
              <Link to="/inscription" className="btn btn-principal">
                Ouvrir ma boutique — c’est gratuit
              </Link>
              <Link to="/b/maison-wouri" className="btn btn-contour">
                Voir une boutique de démonstration
              </Link>
            </div>
            <ul className="hero-preuves">
              <li>Prix affichés en FCFA</li>
              <li>Mobile Money MTN, Orange, Moov</li>
              <li>Interface pensée pour le téléphone</li>
            </ul>
          </div>

          <div className="hero-visuel">
            <div className="apercu-boutique">
              <div className="apercu-entete">
                <strong>Maison Wouri</strong>
                <span>Douala · Cameroun</span>
              </div>
              <div className="apercu-grille">
                <div className="apercu-carte">
                  <img src="/demo/robe.svg" alt="Robe wax longue" />
                  <div>
                    Robe wax longue
                    <b>{formaterFcfa(28000)}</b>
                  </div>
                </div>
                <div className="apercu-carte">
                  <img src="/demo/sac.svg" alt="Sac à main en cuir" />
                  <div>
                    Sac cuir Bafoussam
                    <b>{formaterFcfa(24500)}</b>
                  </div>
                </div>
              </div>
            </div>
            <div className="etiquette-flottante">
              <b>Paiement reçu</b>
              {formaterFcfa(45500)} via MTN Mobile Money
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="fonctionnalites">
        <div className="conteneur">
          <div className="section-titre">
            <span className="surtitre">Tout-en-un</span>
            <h2>Une boutique complète, sans savoir-faire technique</h2>
            <p>
              Vous gérez votre activité de mode à Douala, Yaoundé ou Bafoussam. VendiFlow s’occupe de la vitrine,
              des commandes et du paiement.
            </p>
          </div>
          <div className="grille-3">
            {FONCTIONNALITES.map((f) => (
              <article className="carte carte-fonction" key={f.titre}>
                <span className="puce-icone" aria-hidden="true">
                  {f.icone}
                </span>
                <h3>{f.titre}</h3>
                <p>{f.texte}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-tinte">
        <div className="conteneur">
          <div className="section-titre">
            <span className="surtitre">En 3 étapes</span>
            <h2>De votre premier article à votre première vente</h2>
          </div>
          <div className="etapes">
            {ETAPES.map((e) => (
              <article className="etape" key={e.titre}>
                <h3>{e.titre}</h3>
                <p>{e.texte}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="formation">
        <div className="conteneur">
          <div className="section-titre">
            <span className="surtitre">Formation VendiFlow</span>
            <h2>Apprenez à vendre votre mode en ligne</h2>
            <p>
              Des leçons courtes et concrètes, adaptées au marché camerounais, accessibles depuis votre tableau de
              bord.
            </p>
          </div>
          <div className="liste-cours">
            {(cours.length ? cours : [{ id: 'a', titre: 'Chargement des leçons…', resume: '', niveau: '', duree: '' }]).map(
              (c) => (
                <article className="cours-carte" key={c.id}>
                  <div className="cours-meta">
                    {c.niveau && <span>{c.niveau}</span>}
                    {c.duree && <span>{c.duree}</span>}
                  </div>
                  <h3>{c.titre}</h3>
                  <p>{c.resume}</p>
                </article>
              ),
            )}
          </div>
        </div>
      </section>

      {boutiques.length > 0 && (
        <section className="section section-tinte">
          <div className="conteneur">
            <div className="section-titre">
              <span className="surtitre">Vitrine</span>
              <h2>Des boutiques déjà en ligne avec VendiFlow</h2>
            </div>
            <div className="grille-3">
              {boutiques.map((b) => (
                <Link to={`/b/${b.slug}`} className="carte" key={b.id} style={{ padding: 0, overflow: 'hidden' }}>
                  <div style={{ height: 8, background: b.couleur }} />
                  <div style={{ padding: 20 }}>
                    <h3 style={{ marginBottom: 4 }}>{b.nom}</h3>
                    <p style={{ fontSize: '0.86rem', marginBottom: 10 }}>
                      {b.ville} · {b.nombreProduits} article{b.nombreProduits > 1 ? 's' : ''}
                    </p>
                    <div className="apercu-grille" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                      {b.apercu.map((p) => (
                        <div className="apercu-carte" key={p.id}>
                          {p.image ? <img src={p.image} alt={p.nom} /> : <div style={{ aspectRatio: '1/1' }} />}
                        </div>
                      ))}
                    </div>
                    <p style={{ margin: '12px 0 0', fontWeight: 600, color: 'var(--accent-fonce)' }}>
                      Visiter la boutique →
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="conteneur">
          <div className="bande-cta">
            <div>
              <h2>Prêt à vendre votre collection ?</h2>
              <p>
                Créez votre boutique VendiFlow aujourd’hui et recevez votre première commande Mobile Money dès
                demain.
              </p>
            </div>
            <Link to="/inscription" className="btn btn-principal">
              Créer ma boutique gratuitement
            </Link>
          </div>
        </div>
      </section>

      <footer className="pied">
        <div className="conteneur pied-inner">
          <div>
            <strong>VendiFlow Fashion Cameroon</strong> — SaaS e-commerce pour la mode camerounaise.
          </div>
          <div>
            <Link to="/connexion">Espace commerçant</Link> · <Link to="/inscription">Inscription</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
