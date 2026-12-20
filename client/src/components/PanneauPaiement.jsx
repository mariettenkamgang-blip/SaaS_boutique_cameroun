import { useState } from 'react';
import { api, formaterFcfa, OPERATEURS } from '../api.js';

export default function PanneauPaiement({ commande, onMaj }) {
  const [enCours, setEnCours] = useState('');
  const [erreur, setErreur] = useState('');
  const paiement = commande.paiement;

  if (!paiement) {
    return (
      <div className="alerte alerte-info">
        <strong>Paiement à la livraison.</strong> Réglez {formaterFcfa(commande.total)} au livreur à la réception de
        votre colis.
      </div>
    );
  }

  const paye = commande.paiementStatut === 'paye' || paiement.statut === 'paye';
  const operateur = OPERATEURS.find((o) => o.code === paiement.operateur) || OPERATEURS[0];
  const simulation = paiement.fournisseur === 'simulation' || paiement.statut === 'simulation';
  const echoue = commande.paiementStatut === 'echoue' || paiement.statut === 'echoue';

  async function executer(action, requete) {
    setEnCours(action);
    setErreur('');
    try {
      const donnees = await requete();
      onMaj(donnees.commande);
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    } finally {
      setEnCours('');
    }
  }

  if (paye) {
    return (
      <div className="alerte alerte-succes">
        <strong>Paiement Mobile Money confirmé ✓</strong>
        <div style={{ marginTop: 6 }}>
          {operateur.nom} · {paiement.telephone} · {formaterFcfa(commande.total)}
          <br />
          Référence : <strong>{paiement.reference}</strong>
        </div>
      </div>
    );
  }

  return (
    <div>
      {echoue ? (
        <div className="alerte alerte-erreur">
          <strong>Le paiement n’a pas abouti.</strong>
          <div style={{ marginTop: 6 }}>{paiement.message || 'Veuillez réessayer.'}</div>
        </div>
      ) : (
        <div className="alerte alerte-info">
          <strong>Paiement Mobile Money en attente de confirmation</strong>
          <div style={{ marginTop: 6 }}>
            {operateur.nom} · {paiement.telephone} · {formaterFcfa(commande.total)}
            <br />
            {paiement.message ||
              'Une demande de paiement a été envoyée sur votre téléphone. Validez-la avec votre code Mobile Money.'}
            <br />
            Référence : <strong>{paiement.reference}</strong>
          </div>
        </div>
      )}

      {erreur && <div className="alerte alerte-erreur">{erreur}</div>}

      <div className="espace-ligne" style={{ marginBottom: 14 }}>
        {simulation ? (
          <>
            <div className="alerte alerte-info" style={{ marginBottom: 0, flex: '1 1 100%' }}>
              <strong>Mode démonstration.</strong> Aucun fournisseur Mobile Money réel n’est configuré sur cette
              instance : confirmez le paiement test pour valider la commande. Pour encaisser réellement, ajoutez la
              clé <code>CAMPAY_PERMANENT_TOKEN</code> dans les variables d’environnement.
            </div>
            <button
              className="btn btn-principal"
              disabled={enCours === 'simulation'}
              onClick={() =>
                executer('simulation', () =>
                  api('/api/paiements/simuler', { methode: 'POST', corps: { token: commande.tokenSuivi } }),
                )
              }
            >
              {enCours === 'simulation' ? 'Confirmation…' : 'Confirmer le paiement de démonstration'}
            </button>
          </>
        ) : (
          <>
            <button
              className="btn btn-principal"
              disabled={enCours === 'verifier'}
              onClick={() =>
                executer('verifier', () =>
                  api(
                    `/api/paiements/${encodeURIComponent(paiement.reference)}/statut?token=${commande.tokenSuivi}`,
                  ),
                )
              }
            >
              {enCours === 'verifier' ? 'Vérification…' : 'J’ai validé sur mon téléphone — vérifier'}
            </button>
            <button
              className="btn btn-contour"
              disabled={enCours === 'relancer'}
              onClick={() =>
                executer('relancer', () =>
                  api('/api/paiements/initier', {
                    methode: 'POST',
                    corps: {
                      token: commande.tokenSuivi,
                      operateur: paiement.operateur,
                      telephone: paiement.telephone,
                    },
                  }),
                )
              }
            >
              {enCours === 'relancer' ? 'Envoi…' : 'Relancer la demande de paiement'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
