export async function api(chemin, { methode = 'GET', corps } = {}) {
  const options = {
    method: methode,
    credentials: 'same-origin',
    headers: corps ? { 'Content-Type': 'application/json' } : undefined,
    body: corps ? JSON.stringify(corps) : undefined,
  };
  let reponse;
  try {
    reponse = await fetch(chemin, options);
  } catch {
    throw new Error('Connexion impossible. Vérifiez votre réseau puis réessayez.');
  }
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    const erreur = new Error(donnees.erreur || 'Une erreur est survenue. Merci de réessayer.');
    erreur.statut = reponse.status;
    throw erreur;
  }
  return donnees;
}

export function formaterFcfa(montant) {
  const valeur = Number(montant) || 0;
  const nombre = new Intl.NumberFormat('fr-FR').format(Math.round(valeur));
  return `${nombre.replace(/\u202f|\u00a0/g, ' ')} FCFA`;
}

export function formaterDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formaterDateHeure(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const STATUTS_COMMANDE = {
  en_attente: { libelle: 'En attente', classe: 'attente' },
  confirmee: { libelle: 'Confirmée', classe: 'confirmee' },
  expediee: { libelle: 'Expédiée', classe: 'expediee' },
  livree: { libelle: 'Livrée', classe: 'livree' },
  annulee: { libelle: 'Annulée', classe: 'annulee' },
};

export const STATUTS_PAIEMENT = {
  paye: 'Payé',
  en_attente: 'En attente',
  non_paye: 'À la livraison',
  echoue: 'Échoué',
  simulation: 'Simulation',
};

export const OPERATEURS = [
  { code: 'mtn', nom: 'MTN Mobile Money', couleur: '#ffcc00', initiales: 'MTN' },
  { code: 'orange', nom: 'Orange Money', couleur: '#ff7900', initiales: 'OM' },
  { code: 'moov', nom: 'Moov Money', couleur: '#0a6ebd', initiales: 'MOOV' },
];
