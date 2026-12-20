import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formaterDateHeure, formaterFcfa, STATUTS_COMMANDE } from '../api.js';
import PanneauPaiement from '../components/PanneauPaiement.jsx';

const ETAPES = [
  { code: 'en_attente', libelle: 'Commande reçue' },
  { code: 'confirmee', libelle: 'Confirmée par la boutique' },
  { code: 'expediee', libelle: 'Expédiée' },
  { code: 'livree', libelle: 'Livrée' },
];

export default function Suivi() {
  const { token } = useParams();
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    let actif = true;
    api(`/api/public/suivi/${token}`)
      .then((reponse) => actif && setDonnees(reponse))
      .catch((erreurApi) => actif && setErreur(erreurApi.message));
    return () => {
      actif = false;
    };
  }, [token]);

  if (erreur) {
    return (
      <div className="conteneur" style={{ paddingTop: 70, paddingBottom: 70, textAlign: 'center' }}>
        <div className="vide">
          <h3>Commande introuvable</h3>
          <p>{erreur}</p>
          <Link className="btn btn-principal btn-petit" to="/" style={{ marginTop: 12 }}>
            Retour à l’accueil
          </Link>
        </div>
      </div>
    );
  }

  if (!donnees) return <div className="charge">Chargement du suivi…</div>;

  const { commande, boutique } = donnees;
  const annulee = commande.statut === 'annulee';
  const indexActuel = ETAPES.findIndex((etape) => etape.code === commande.statut);

  return (
    <div>
      <header className="boutique-entete">
        <div className="boutique-bande" style={{ background: boutique?.couleur || 'var(--accent)' }} />
        <div className="conteneur boutique-entete-inner">
          <div className="boutique-logo" style={{ background: boutique?.couleur || 'var(--accent)' }}>
            {(boutique?.nom || 'V').charAt(0).toUpperCase()}
          </div>
          <div className="boutique-titre">
            <h1 style={{ fontFamily: 'var(--titre)' }}>Suivi de commande</h1>
            <p>
              {commande.numero}
              {boutique ? ` · ${boutique.nom}` : ''}
            </p>
          </div>
        </div>
      </header>

      <div className="conteneur" style={{ paddingTop: 26, paddingBottom: 70, maxWidth: 820 }}>
        {annulee ? (
          <div className="alerte alerte-erreur">
            <strong>Cette commande a été annulée.</strong>
            {commande.remboursement
              ? ' Contactez la boutique pour organiser le remboursement de votre paiement Mobile Money.'
              : ' Aucun montant ne vous sera demandé.'}
          </div>
        ) : (
          <div className="etapes-suivi">
            {ETAPES.map((etape, index) => (
              <div key={etape.code} className={`etape-suivi ${index <= indexActuel ? 'faite' : ''}`}>
                {index <= indexActuel ? '✓ ' : ''}
                {etape.libelle}
              </div>
            ))}
          </div>
        )}

        <div className="carte">
          <PanneauPaiement commande={commande} onMaj={(maj) => setDonnees({ ...donnees, commande: maj })} />
        </div>

        <div className="grille-2" style={{ marginTop: 16, alignItems: 'start' }}>
          <div className="carte">
            <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>Articles commandés</h2>
            <div style={{ display: 'grid', gap: 10 }}>
              {commande.articles.map((article, index) => (
                <div className="ligne-panier" key={`${article.produitId}-${index}`}>
                  {article.image ? <img src={article.image} alt={article.nom} /> : null}
                  <div className="ligne-panier-infos">
                    <b>{article.nom}</b>
                    <span style={{ color: 'var(--gris)' }}>
                      {article.quantite} × {formaterFcfa(article.prix)}
                      {article.taille ? ` · Taille ${article.taille}` : ''}
                    </span>
                  </div>
                  <strong style={{ fontSize: '0.88rem' }}>{formaterFcfa(article.prix * article.quantite)}</strong>
                </div>
              ))}
            </div>
            <div className="recapitulatif" style={{ marginTop: 14 }}>
              <div>
                <span>Sous-total</span>
                <span>{formaterFcfa(commande.sousTotal)}</span>
              </div>
              <div>
                <span>Livraison</span>
                <span>{commande.fraisLivraison === 0 ? 'Gratuite' : formaterFcfa(commande.fraisLivraison)}</span>
              </div>
              <div className="total">
                <span>Total</span>
                <span>{formaterFcfa(commande.total)}</span>
              </div>
            </div>
          </div>

          <div className="carte">
            <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>Informations</h2>
            <p style={{ fontSize: '0.9rem' }}>
              <strong>Client :</strong> {commande.client.nom}
              <br />
              <strong>Téléphone :</strong> {commande.client.telephone}
              <br />
              <strong>Livraison :</strong> {[commande.client.quartier, commande.client.ville].filter(Boolean).join(', ') || '—'}
              {commande.client.adresse ? ` · ${commande.client.adresse}` : ''}
            </p>
            <p style={{ fontSize: '0.88rem', color: 'var(--gris)' }}>
              Commande passée le {formaterDateHeure(commande.createdAt)}
              <br />
              Statut : <strong style={{ color: 'var(--encre)' }}>{STATUTS_COMMANDE[commande.statut]?.libelle || commande.statut}</strong>
            </p>
            {commande.note && (
              <p style={{ fontSize: '0.88rem' }}>
                <strong>Votre note :</strong> {commande.note}
              </p>
            )}
            {boutique?.whatsapp && (
              <a
                className="btn btn-contour btn-petit"
                href={`https://wa.me/${String(boutique.whatsapp).replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  `Bonjour ${boutique.nom}, je vous contacte au sujet de ma commande ${commande.numero}.`,
                )}`}
                target="_blank"
                rel="noreferrer"
              >
                💬 Contacter la boutique sur WhatsApp
              </a>
            )}
            {boutique?.slug && (
              <div style={{ marginTop: 12 }}>
                <Link className="btn-lien" to={`/b/${boutique.slug}`}>
                  ← Retour à la boutique {boutique.nom}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
