import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api, formaterDateHeure, formaterFcfa, OPERATEURS, STATUTS_COMMANDE } from '../api.js';

const FILTRES = [
  { code: 'tous', libelle: 'Toutes' },
  { code: 'en_attente', libelle: 'En attente' },
  { code: 'confirmee', libelle: 'Confirmées' },
  { code: 'expediee', libelle: 'Expédiées' },
  { code: 'livree', libelle: 'Livrées' },
  { code: 'annulee', libelle: 'Annulées' },
];

function lienWhatsapp(telephone, message) {
  let chiffres = String(telephone || '').replace(/[^0-9]/g, '');
  if (chiffres.startsWith('0')) chiffres = `237${chiffres.slice(1)}`;
  else if (chiffres.length === 9) chiffres = `237${chiffres}`;
  return `https://wa.me/${chiffres}?text=${encodeURIComponent(message)}`;
}

export default function Commandes() {
  const { boutique } = useOutletContext();
  const [commandes, setCommandes] = useState([]);
  const [charge, setCharge] = useState(true);
  const [filtre, setFiltre] = useState('tous');
  const [ouverte, setOuverte] = useState(null);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  async function charger() {
    setCharge(true);
    try {
      const donnees = await api(`/api/boutiques/${boutique.id}/commandes`);
      setCommandes(donnees.commandes || []);
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    } finally {
      setCharge(false);
    }
  }

  useEffect(() => {
    charger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boutique.id]);

  async function changerStatut(commande, statut) {
    setErreur('');
    try {
      const donnees = await api(`/api/commandes/${commande.id}`, { methode: 'PATCH', corps: { statut } });
      setCommandes((liste) => liste.map((c) => (c.id === commande.id ? donnees.commande : c)));
      setMessage(`Commande ${commande.numero} mise à jour : ${STATUTS_COMMANDE[statut]?.libelle || statut}.`);
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    }
  }

  const filtrees = commandes.filter((c) => filtre === 'tous' || c.statut === filtre);

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Commandes</h1>
          <p>Suivez les commandes, encaissez les paiements et prévenez vos clients.</p>
        </div>
      </div>

      {message && <div className="alerte alerte-succes">{message}</div>}
      {erreur && <div className="alerte alerte-erreur">{erreur}</div>}

      <div className="filtres" style={{ marginTop: 0 }}>
        {FILTRES.map((f) => (
          <button
            key={f.code}
            className={`filtre ${filtre === f.code ? 'actif' : ''}`}
            onClick={() => setFiltre(f.code)}
          >
            {f.libelle}
            {f.code !== 'tous' && ` (${commandes.filter((c) => c.statut === f.code).length})`}
          </button>
        ))}
      </div>

      {charge ? (
        <div className="carte">Chargement des commandes…</div>
      ) : filtrees.length === 0 ? (
        <div className="vide">
          <h3>Aucune commande dans cette vue</h3>
          <p>
            Dès qu’un client valide son panier sur <strong>/b/{boutique.slug}</strong>, sa commande apparaît ici.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {filtrees.map((commande) => {
            const operateur = OPERATEURS.find((o) => o.code === commande.paiement?.operateur);
            const estOuverte = ouverte === commande.id;
            return (
              <article className="carte" key={commande.id} style={{ padding: 0, overflow: 'hidden' }}>
                <div
                  style={{
                    padding: '16px 18px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 12,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <strong style={{ fontFamily: 'var(--titre)', fontSize: '1.08rem' }}>{commande.numero}</strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--gris)' }}>
                      {formaterDateHeure(commande.createdAt)} · {commande.client.nom} · {commande.client.telephone}
                    </div>
                  </div>
                  <div className="espace-ligne">
                    <span className={`pastille ${commande.paiementStatut === 'paye' ? 'paye' : 'neutre'}`}>
                      {commande.paiementStatut === 'paye'
                        ? 'Payé'
                        : commande.modePaiement === 'mobile_money'
                          ? 'Paiement en attente'
                          : 'Paiement à la livraison'}
                    </span>
                    <span className={`pastille ${STATUTS_COMMANDE[commande.statut]?.classe || 'neutre'}`}>
                      {STATUTS_COMMANDE[commande.statut]?.libelle || commande.statut}
                    </span>
                    <strong>{formaterFcfa(commande.total)}</strong>
                    <button
                      className="btn btn-contour btn-petit"
                      onClick={() => setOuverte(estOuverte ? null : commande.id)}
                    >
                      {estOuverte ? 'Masquer' : 'Détails'}
                    </button>
                  </div>
                </div>

                {estOuverte && (
                  <div style={{ borderTop: '1px solid var(--bord)', padding: '16px 18px', background: '#fffdf9' }}>
                    <div className="grille-2">
                      <div>
                        <h3 style={{ fontSize: '0.95rem', marginBottom: 8 }}>Articles</h3>
                        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                          {commande.articles.map((article, index) => (
                            <li
                              key={`${article.produitId}-${index}`}
                              style={{ display: 'flex', gap: 10, alignItems: 'center' }}
                            >
                              {article.image ? (
                                <img
                                  src={article.image}
                                  alt={article.nom}
                                  style={{ width: 46, height: 46, borderRadius: 10, objectFit: 'cover' }}
                                />
                              ) : null}
                              <div style={{ flex: 1, fontSize: '0.88rem' }}>
                                <b>{article.nom}</b>
                                <div style={{ color: 'var(--gris)', fontSize: '0.8rem' }}>
                                  {article.quantite} × {formaterFcfa(article.prix)}
                                  {article.taille ? ` · Taille ${article.taille}` : ''}
                                </div>
                              </div>
                              <strong style={{ fontSize: '0.88rem' }}>
                                {formaterFcfa(article.prix * article.quantite)}
                              </strong>
                            </li>
                          ))}
                        </ul>
                        <div className="recapitulatif" style={{ marginTop: 14 }}>
                          <div>
                            <span>Sous-total</span>
                            <span>{formaterFcfa(commande.sousTotal)}</span>
                          </div>
                          <div>
                            <span>Livraison ({commande.modeLivraison === 'retrait' ? 'retrait' : 'domicile'})</span>
                            <span>{formaterFcfa(commande.fraisLivraison)}</span>
                          </div>
                          <div className="total">
                            <span>Total</span>
                            <span>{formaterFcfa(commande.total)}</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <h3 style={{ fontSize: '0.95rem', marginBottom: 8 }}>Livraison & paiement</h3>
                        <p style={{ fontSize: '0.88rem', marginTop: 0 }}>
                          <strong>{commande.client.nom}</strong>
                          <br />
                          {commande.client.telephone}
                          <br />
                          {[commande.client.quartier, commande.client.ville].filter(Boolean).join(', ')}
                          {commande.client.adresse ? <>, {commande.client.adresse}</> : null}
                        </p>
                        {commande.note && (
                          <p style={{ fontSize: '0.86rem' }}>
                            <strong>Note du client :</strong> {commande.note}
                          </p>
                        )}
                        <p style={{ fontSize: '0.86rem' }}>
                          <strong>Paiement :</strong>{' '}
                          {commande.modePaiement === 'mobile_money'
                            ? `Mobile Money${operateur ? ` (${operateur.nom})` : ''}`
                            : 'À la livraison'}
                          {commande.paiement?.reference ? ` · Réf. ${commande.paiement.reference}` : ''}
                        </p>
                        {commande.remboursement && (
                          <div className="alerte alerte-erreur">
                            Commande annulée après encaissement : remboursement Mobile Money à effectuer.
                          </div>
                        )}

                        <label className="champ" style={{ marginTop: 12 }}>
                          <span>Mettre à jour le statut</span>
                          <select
                            className="select"
                            value={commande.statut}
                            onChange={(e) => changerStatut(commande, e.target.value)}
                          >
                            {Object.entries(STATUTS_COMMANDE).map(([code, info]) => (
                              <option key={code} value={code}>
                                {info.libelle}
                              </option>
                            ))}
                          </select>
                        </label>

                        <a
                          className="btn btn-contour btn-petit"
                          href={lienWhatsapp(
                            commande.client.telephone,
                            `Bonjour ${commande.client.nom}, ici ${boutique.nom} concernant votre commande ${commande.numero}.`,
                          )}
                          target="_blank"
                          rel="noreferrer"
                        >
                          💬 Contacter le client sur WhatsApp
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
