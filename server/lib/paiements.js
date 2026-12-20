// Adaptateur Mobile Money.
// Fournisseur réel : Campay (agrégateur camerounais) dès que CAMPAY_PERMANENT_TOKEN est défini.
// Sinon : mode démonstration explicite (aucun prélèvement réel).

const BASE_CAMPAY = (process.env.CAMPAY_BASE_URL || 'https://demo.campay.net/api').replace(/\/+$/, '');

export function fournisseurActif() {
  return process.env.CAMPAY_PERMANENT_TOKEN ? 'campay' : 'simulation';
}

export function normaliserTelephone(telephone) {
  const chiffres = String(telephone || '').replace(/[^0-9]/g, '');
  if (chiffres.startsWith('237')) return chiffres;
  if (chiffres.length === 9) return `237${chiffres}`;
  return chiffres;
}

export const OPERATEURS = [
  { code: 'mtn', nom: 'MTN Mobile Money', couleur: '#ffcc00' },
  { code: 'orange', nom: 'Orange Money', couleur: '#ff7900' },
  { code: 'moov', nom: 'Moov Money', couleur: '#0a6ebd' },
];

async function jetonCampay() {
  const reponse = await fetch(`${BASE_CAMPAY}/token/`, {
    method: 'POST',
    headers: { Authorization: `Token ${process.env.CAMPAY_PERMANENT_TOKEN}` },
  });
  if (!reponse.ok) throw new Error(`Campay: jeton refusé (${reponse.status})`);
  const donnees = await reponse.json();
  if (!donnees.token) throw new Error('Campay: aucun jeton retourné');
  return donnees.token;
}

export async function initierPaiement({ reference, montant, telephone, operateur, description }) {
  if (fournisseurActif() === 'simulation') {
    return {
      fournisseur: 'simulation',
      statut: 'simulation',
      reference,
      message:
        "Paiement en mode démonstration : aucun fournisseur Mobile Money n'est configuré sur cette instance. Confirmez le paiement test pour valider la commande.",
    };
  }

  const jeton = await jetonCampay();
  const reponse = await fetch(`${BASE_CAMPAY}/collect/`, {
    method: 'POST',
    headers: { Authorization: `Token ${jeton}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: String(montant),
      currency: 'XAF',
      from: normaliserTelephone(telephone),
      description: description || 'Commande VendiFlow',
      external_reference: reference,
      ...(operateur ? { provider: operateur } : {}),
    }),
  });
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    throw new Error(donnees.message || `Campay: initiation refusée (${reponse.status})`);
  }
  return {
    fournisseur: 'campay',
    statut: 'en_attente',
    reference: donnees.reference || reference,
    message:
      'Une demande de paiement a été envoyée sur votre téléphone. Composez le code Mobile Money pour confirmer.',
  };
}

export async function verifierPaiement(reference) {
  if (fournisseurActif() === 'simulation') {
    return { statut: 'simulation', brut: 'SIMULATION' };
  }
  const jeton = await jetonCampay();
  const reponse = await fetch(`${BASE_CAMPAY}/transaction/${encodeURIComponent(reference)}/`, {
    headers: { Authorization: `Token ${jeton}` },
  });
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new Error(donnees.message || `Campay: statut indisponible (${reponse.status})`);
  const statutBrut = String(donnees.status || '').toUpperCase();
  const correspondance = {
    SUCCESSFUL: 'paye',
    PENDING: 'en_attente',
    INITIATED: 'en_attente',
    FAILED: 'echoue',
    EXPIRED: 'echoue',
    CANCELLED: 'echoue',
  };
  return { statut: correspondance[statutBrut] || 'en_attente', brut: donnees.status || null };
}
