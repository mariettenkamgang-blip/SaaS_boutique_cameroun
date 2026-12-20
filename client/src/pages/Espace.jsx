import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';

const COULEURS = ['#c2410c', '#0f766e', '#7c3aed', '#be123c', '#1d4ed8', '#b45309', '#166534', '#111827'];

function FormulaireCreation({ onCree }) {
  const { rafraichir } = useAuth();
  const [formulaire, setFormulaire] = useState({
    nom: '',
    ville: 'Douala',
    description: '',
    couleur: COULEURS[0],
    telephone: '',
    whatsapp: '',
    fraisLivraison: 1500,
  });
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);

  const maj = (champ) => (e) => setFormulaire({ ...formulaire, [champ]: e.target.value });

  async function soumettre(e) {
    e.preventDefault();
    setErreur('');
    setEnCours(true);
    try {
      const donnees = await api('/api/boutiques', { methode: 'POST', corps: formulaire });
      await rafraichir();
      onCree(donnees.boutique);
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="conteneur" style={{ maxWidth: 720, paddingTop: 40, paddingBottom: 60 }}>
      <span className="surtitre">Première étape</span>
      <h1 style={{ fontSize: 'clamp(1.8rem, 3vw, 2.4rem)' }}>Créez votre boutique</h1>
      <p>Ces informations apparaîtront sur votre vitrine publique. Vous pourrez les modifier à tout moment.</p>
      {erreur && <div className="alerte alerte-erreur">{erreur}</div>}
      <form className="carte" onSubmit={soumettre}>
        <label className="champ">
          <span>Nom de la boutique</span>
          <input className="input" value={formulaire.nom} onChange={maj('nom')} placeholder="Ex. Atelier Ngo" required />
        </label>
        <div className="grille-champs">
          <label className="champ">
            <span>Ville</span>
            <input className="input" value={formulaire.ville} onChange={maj('ville')} placeholder="Douala" />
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
            <span>Téléphone</span>
            <input className="input" value={formulaire.telephone} onChange={maj('telephone')} placeholder="6 99 00 00 00" />
          </label>
          <label className="champ">
            <span>WhatsApp (avec indicatif)</span>
            <input
              className="input"
              value={formulaire.whatsapp}
              onChange={maj('whatsapp')}
              placeholder="237 6 99 00 00 00"
            />
          </label>
        </div>
        <label className="champ">
          <span>Présentation de la boutique</span>
          <textarea
            className="textarea"
            value={formulaire.description}
            onChange={maj('description')}
            placeholder="Ce que vous vendez, vos matières, vos villes de livraison…"
          />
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
        <button className="btn btn-principal" type="submit" disabled={enCours}>
          {enCours ? 'Création…' : 'Ouvrir ma boutique'}
        </button>
      </form>
    </div>
  );
}

export default function Espace() {
  const { utilisateur, boutiques, rafraichir, seDeconnecter } = useAuth();
  const navigate = useNavigate();
  const [boutiqueId, setBoutiqueId] = useState(localStorage.getItem('vf_boutique') || '');

  const boutique = boutiques.find((b) => b.id === boutiqueId) || boutiques[0] || null;

  function choisirBoutique(id) {
    localStorage.setItem('vf_boutique', id);
    setBoutiqueId(id);
  }

  if (!boutique) {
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
            <button
              className="btn btn-contour btn-petit"
              onClick={async () => {
                await seDeconnecter();
                navigate('/');
              }}
            >
              Se déconnecter
            </button>
          </div>
        </header>
        <FormulaireCreation onCree={(b) => choisirBoutique(b.id)} />
      </div>
    );
  }

  const initiale = boutique.nom.trim().charAt(0).toUpperCase();

  return (
    <div className="espace">
      <aside className="barre-laterale">
        <Link to="/" className="logo">
          <span className="logo-marque">V</span>
          <span>
            VendiFlow
            <small>Espace commerçant</small>
          </span>
        </Link>

        <div className="side-boutique">
          <span className="side-avatar" style={{ background: boutique.couleur }}>
            {initiale}
          </span>
          <div className="side-boutique-info">
            <strong>{boutique.nom}</strong>
            <span>{boutique.ville}</span>
          </div>
        </div>

        {boutiques.length > 1 && (
          <select
            className="select"
            value={boutique.id}
            onChange={(e) => choisirBoutique(e.target.value)}
            aria-label="Choisir une boutique"
          >
            {boutiques.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nom}
              </option>
            ))}
          </select>
        )}

        <nav className="side-nav">
          <NavLink to="/app" end className={({ isActive }) => `side-lien ${isActive ? 'actif' : ''}`}>
            📊 Vue d’ensemble
          </NavLink>
          <NavLink to="/app/produits" className={({ isActive }) => `side-lien ${isActive ? 'actif' : ''}`}>
            👗 Produits
          </NavLink>
          <NavLink to="/app/commandes" className={({ isActive }) => `side-lien ${isActive ? 'actif' : ''}`}>
            📦 Commandes
          </NavLink>
          <NavLink to="/app/boutique" className={({ isActive }) => `side-lien ${isActive ? 'actif' : ''}`}>
            ⚙️ Ma boutique
          </NavLink>
          <NavLink to="/app/formation" className={({ isActive }) => `side-lien ${isActive ? 'actif' : ''}`}>
            🎓 Formation
          </NavLink>
        </nav>

        <div className="side-pied">
          <a href={`/b/${boutique.slug}`} target="_blank" rel="noreferrer" className="btn btn-contour btn-petit">
            Voir ma boutique ↗
          </a>
          <span>{utilisateur?.email}</span>
          <button
            className="btn-lien"
            style={{ textAlign: 'left' }}
            onClick={async () => {
              await seDeconnecter();
              navigate('/');
            }}
          >
            Se déconnecter
          </button>
        </div>
      </aside>

      <main className="zone-principale">
        <Outlet context={{ boutique, rafraichir }} />
      </main>
    </div>
  );
}
