import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../api.js';

const COULEURS = ['#c2410c', '#0f766e', '#7c3aed', '#be123c', '#1d4ed8', '#b45309', '#166534', '#111827'];

export default function MaBoutique() {
  const { boutique, rafraichir } = useOutletContext();
  const [formulaire, setFormulaire] = useState(null);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    setFormulaire({
      nom: boutique.nom,
      slug: boutique.slug,
      description: boutique.description || '',
      couleur: boutique.couleur,
      ville: boutique.ville || '',
      telephone: boutique.telephone || '',
      whatsapp: boutique.whatsapp || '',
      fraisLivraison: boutique.fraisLivraison,
      actif: boutique.actif,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boutique.id]);

  if (!formulaire) return <div className="carte">Chargement de votre boutique…</div>;

  const maj = (champ) => (e) => setFormulaire({ ...formulaire, [champ]: e.target.value });
  const lienPublic = `${window.location.origin}/b/${boutique.slug}`;

  async function copier() {
    try {
      await navigator.clipboard.writeText(lienPublic);
      setMessage('Lien de votre boutique copié. Partagez-le sur WhatsApp, Facebook ou TikTok !');
    } catch {
      setErreur('Copie impossible sur ce navigateur : sélectionnez le lien puis copiez-le manuellement.');
    }
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    setMessage('');
    setEnCours(true);
    try {
      const donnees = await api(`/api/boutiques/${boutique.id}`, {
        methode: 'PATCH',
        corps: {
          nom: formulaire.nom,
          slug: formulaire.slug,
          description: formulaire.description,
          couleur: formulaire.couleur,
          ville: formulaire.ville,
          telephone: formulaire.telephone,
          whatsapp: formulaire.whatsapp,
          fraisLivraison: Number(formulaire.fraisLivraison),
          actif: formulaire.actif,
        },
      });
      await rafraichir();
      setFormulaire({ ...formulaire, slug: donnees.boutique.slug });
      setMessage('Boutique mise à jour.');
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Ma boutique</h1>
          <p>Personnalisez votre vitrine et partagez votre lien public.</p>
        </div>
        <a href={`/b/${boutique.slug}`} target="_blank" rel="noreferrer" className="btn btn-contour btn-petit">
          Voir la boutique ↗
        </a>
      </div>

      {message && <div className="alerte alerte-succes">{message}</div>}
      {erreur && <div className="alerte alerte-erreur">{erreur}</div>}

      <div className="carte" style={{ marginBottom: 18 }}>
        <h2 style={{ fontSize: '1.1rem', marginTop: 0 }}>Lien public de votre boutique</h2>
        <div className="espace-ligne">
          <div className="pastille-copie" style={{ flex: 1 }}>
            {lienPublic}
          </div>
          <button className="btn btn-principal btn-petit" onClick={copier}>
            Copier le lien
          </button>
        </div>
        <p className="aide" style={{ marginTop: 8 }}>
          Ajoutez ce lien dans votre bio Instagram ou votre statut WhatsApp : vos clients commandent directement et
          paient par Mobile Money.
        </p>
      </div>

      <form className="carte" onSubmit={enregistrer}>
        <h2 style={{ fontSize: '1.1rem', marginTop: 0 }}>Informations de la boutique</h2>
        <div className="grille-champs">
          <label className="champ">
            <span>Nom de la boutique</span>
            <input className="input" value={formulaire.nom} onChange={maj('nom')} required />
          </label>
          <label className="champ">
            <span>Lien (slug)</span>
            <input
              className="input"
              value={formulaire.slug}
              onChange={maj('slug')}
              pattern="[a-zA-Z0-9\-]+"
              title="Lettres, chiffres et tirets uniquement"
            />
            <div className="aide">Adresse : /b/{formulaire.slug || 'ma-boutique'}</div>
          </label>
          <label className="champ">
            <span>Ville</span>
            <input className="input" value={formulaire.ville} onChange={maj('ville')} />
          </label>
          <label className="champ">
            <span>Frais de livraison (FCFA)</span>
            <input
              className="input"
              type="number"
              min="0"
              step="100"
              value={formulaire.fraisLivraison}
              onChange={maj('fraisLivraison')}
            />
          </label>
          <label className="champ">
            <span>Téléphone affiché</span>
            <input className="input" value={formulaire.telephone} onChange={maj('telephone')} />
          </label>
          <label className="champ">
            <span>Numéro WhatsApp (avec indicatif 237)</span>
            <input className="input" value={formulaire.whatsapp} onChange={maj('whatsapp')} placeholder="237699000000" />
          </label>
        </div>

        <label className="champ">
          <span>Présentation</span>
          <textarea className="textarea" value={formulaire.description} onChange={maj('description')} />
        </label>

        <span style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 8 }}>
          Couleur de la boutique
        </span>
        <div className="choix">
          {COULEURS.map((c) => (
            <button
              key={c}
              type="button"
              className={formulaire.couleur === c ? 'actif' : ''}
              style={{ background: c, borderColor: c, color: '#fff', width: 44, height: 44, padding: 0 }}
              onClick={() => setFormulaire({ ...formulaire, couleur: c })}
              aria-label={`Couleur ${c}`}
            />
          ))}
        </div>

        <label className="champ" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input
            type="checkbox"
            checked={formulaire.actif}
            onChange={(e) => setFormulaire({ ...formulaire, actif: e.target.checked })}
            style={{ width: 18, height: 18 }}
          />
          <span style={{ margin: 0 }}>Boutique visible publiquement (décochez pour fermer temporairement)</span>
        </label>

        <button className="btn btn-principal" type="submit" disabled={enCours}>
          {enCours ? 'Enregistrement…' : 'Enregistrer les modifications'}
        </button>
      </form>
    </div>
  );
}
