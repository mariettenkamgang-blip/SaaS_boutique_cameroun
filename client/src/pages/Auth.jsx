import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';

export default function Auth({ mode }) {
  const estInscription = mode === 'inscription';
  const navigate = useNavigate();
  const { rafraichir, utilisateur } = useAuth();
  const [formulaire, setFormulaire] = useState({
    nom: '',
    email: '',
    telephone: '',
    motDePasse: '',
  });
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);

  const maj = (champ) => (evenement) => setFormulaire({ ...formulaire, [champ]: evenement.target.value });

  async function soumettre(evenement) {
    evenement.preventDefault();
    setErreur('');
    setEnCours(true);
    try {
      const chemin = estInscription ? '/api/auth/inscription' : '/api/auth/connexion';
      const corps = estInscription
        ? formulaire
        : { email: formulaire.email, motDePasse: formulaire.motDePasse };
      await api(chemin, { methode: 'POST', corps });
      await rafraichir();
      navigate('/app', { replace: true });
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="page-auth">
      <div className="auth-panneau">
        <div className="auth-formulaire">
          <Link to="/" className="logo" style={{ marginBottom: 26 }}>
            <span className="logo-marque">V</span>
            <span>
              VendiFlow
              <small>Fashion Cameroon</small>
            </span>
          </Link>
          <h1 style={{ fontSize: 'clamp(1.7rem, 3vw, 2.2rem)' }}>
            {estInscription ? 'Créez votre espace commerçant' : 'Content de vous revoir'}
          </h1>
          <p>
            {estInscription
              ? 'Quelques secondes suffisent pour ouvrir votre boutique de mode en ligne.'
              : 'Connectez-vous pour gérer votre boutique, vos produits et vos commandes.'}
          </p>

          {utilisateur && (
            <div className="alerte alerte-succes">
              Vous êtes déjà connecté. <Link to="/app">Accéder à mon espace</Link>
            </div>
          )}
          {erreur && <div className="alerte alerte-erreur">{erreur}</div>}

          <form onSubmit={soumettre}>
            {estInscription && (
              <label className="champ">
                <span>Nom de la boutique ou votre nom</span>
                <input
                  className="input"
                  value={formulaire.nom}
                  onChange={maj('nom')}
                  placeholder="Ex. Maison Wouri"
                  required
                />
              </label>
            )}
            <label className="champ">
              <span>Adresse e-mail</span>
              <input
                className="input"
                type="email"
                value={formulaire.email}
                onChange={maj('email')}
                placeholder="vous@exemple.cm"
                autoComplete="email"
                required
              />
            </label>
            {estInscription && (
              <label className="champ">
                <span>Numéro de téléphone (Mobile Money)</span>
                <input
                  className="input"
                  value={formulaire.telephone}
                  onChange={maj('telephone')}
                  placeholder="6 99 00 00 00"
                />
              </label>
            )}
            <label className="champ">
              <span>Mot de passe</span>
              <input
                className="input"
                type="password"
                value={formulaire.motDePasse}
                onChange={maj('motDePasse')}
                placeholder="6 caractères minimum"
                autoComplete={estInscription ? 'new-password' : 'current-password'}
                required
              />
            </label>
            <button className="btn btn-principal btn-plein" type="submit" disabled={enCours}>
              {enCours ? 'Veuillez patienter…' : estInscription ? 'Créer mon compte' : 'Se connecter'}
            </button>
          </form>

          <p style={{ marginTop: 18, fontSize: '0.9rem' }}>
            {estInscription ? (
              <>
                Vous avez déjà un compte ? <Link to="/connexion" className="btn-lien">Se connecter</Link>
              </>
            ) : (
              <>
                Pas encore de boutique ? <Link to="/inscription" className="btn-lien">Créer ma boutique</Link>
              </>
            )}
          </p>

          {!estInscription && (
            <div className="alerte alerte-info" style={{ marginTop: 12 }}>
              Compte de démonstration : <strong>demo@vendiflow.cm</strong> / <strong>demo1234</strong>
            </div>
          )}
        </div>
      </div>

      <div className="auth-visuel">
        <div>
          <span className="hero-badge" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff' }}>
            VendiFlow Fashion Cameroon
          </span>
          <h2>Votre boutique de mode, vos commandes et Mobile Money au même endroit.</h2>
        </div>
        <div className="auth-visuel-temoignage">
          <p>
            « Je publie mes robes en wax le matin et je reçois des commandes Mobile Money dans la journée. Je vois
            tout mon chiffre d’affaires en FCFA sans calculer. »
          </p>
          <strong>Nadège — Atelier Ngo, Yaoundé</strong>
        </div>
      </div>
    </div>
  );
}
