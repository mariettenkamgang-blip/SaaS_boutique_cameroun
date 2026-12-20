import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api, formaterDateHeure, formaterFcfa, STATUTS_COMMANDE } from '../api.js';

export default function VueEnsemble() {
  const { boutique } = useOutletContext();
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    let actif = true;
    api(`/api/boutiques/${boutique.id}/statistiques`)
      .then((d) => {
        if (actif) setDonnees(d);
      })
      .catch((e) => {
        if (actif) setErreur(e.message);
      });
    return () => {
      actif = false;
    };
  }, [boutique.id]);

  const stats = donnees?.statistiques;

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Bonjour, {boutique.nom} 👋</h1>
          <p>Voici l’activité de votre boutique aujourd’hui.</p>
        </div>
        <div className="espace-ligne">
          <Link to="/app/produits" className="btn btn-contour btn-petit">
            + Ajouter un produit
          </Link>
          <Link to="/app/commandes" className="btn btn-principal btn-petit">
            Voir les commandes
          </Link>
        </div>
      </div>

      {erreur && <div className="alerte alerte-erreur">{erreur}</div>}

      {!stats ? (
        <div className="carte">Chargement des statistiques…</div>
      ) : (
        <>
          <div className="grille-stats">
            <div className="stat-carte">
              <span>Chiffre d’affaires encaissé</span>
              <strong>{formaterFcfa(stats.chiffreAffaires)}</strong>
              <small>Paiements Mobile Money confirmés</small>
            </div>
            <div className="stat-carte">
              <span>Montants en attente</span>
              <strong>{formaterFcfa(stats.enAttente)}</strong>
              <small>À encaisser ou paiement à la livraison</small>
            </div>
            <div className="stat-carte">
              <span>Commandes</span>
              <strong>{stats.nombreCommandes}</strong>
              <small>{stats.commandesEnAttente} en attente de traitement</small>
            </div>
            <div className="stat-carte">
              <span>Produits en ligne</span>
              <strong>{stats.produitsActifs}</strong>
              <small>{stats.stockFaible} article(s) en stock faible</small>
            </div>
          </div>

          <div className="carte" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '18px 20px 0' }}>
              <h2 style={{ fontSize: '1.2rem' }}>Dernières commandes</h2>
            </div>
            {donnees.commandesRecentes.length === 0 ? (
              <p style={{ padding: '4px 20px 22px' }}>
                Aucune commande pour le moment. Partagez le lien de votre boutique :{' '}
                <strong>/b/{boutique.slug}</strong>
              </p>
            ) : (
              <div className="tableau-wrap">
                <table className="tableau">
                  <thead>
                    <tr>
                      <th>Commande</th>
                      <th>Client</th>
                      <th>Total</th>
                      <th>Paiement</th>
                      <th>Statut</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {donnees.commandesRecentes.map((c) => (
                      <tr key={c.id}>
                        <td data-label="Commande">
                          <strong>{c.numero}</strong>
                        </td>
                        <td data-label="Client">
                          {c.client.nom}
                          <br />
                          <span style={{ color: 'var(--gris)', fontSize: '0.82rem' }}>{c.client.telephone}</span>
                        </td>
                        <td data-label="Total">{formaterFcfa(c.total)}</td>
                        <td data-label="Paiement">
                          <span className={`pastille ${c.paiementStatut === 'paye' ? 'paye' : 'neutre'}`}>
                            {c.paiementStatut === 'paye' ? 'Payé' : c.modePaiement === 'mobile_money' ? 'En attente' : 'À la livraison'}
                          </span>
                        </td>
                        <td data-label="Statut">
                          <span className={`pastille ${STATUTS_COMMANDE[c.statut]?.classe || 'neutre'}`}>
                            {STATUTS_COMMANDE[c.statut]?.libelle || c.statut}
                          </span>
                        </td>
                        <td data-label="Date">{formaterDateHeure(c.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
