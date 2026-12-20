import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api } from './api.js';
import Accueil from './pages/Accueil.jsx';
import Auth from './pages/Auth.jsx';
import Espace from './pages/Espace.jsx';
import VueEnsemble from './pages/VueEnsemble.jsx';
import Produits from './pages/Produits.jsx';
import Commandes from './pages/Commandes.jsx';
import MaBoutique from './pages/MaBoutique.jsx';
import Formation from './pages/Formation.jsx';
import BoutiquePublique from './pages/BoutiquePublique.jsx';
import Suivi from './pages/Suivi.jsx';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function Chargement() {
  return <div className="charge">Chargement de votre espace VendiFlow…</div>;
}

function EspaceProtege({ children }) {
  const { utilisateur } = useAuth();
  if (utilisateur === undefined) return <Chargement />;
  if (!utilisateur) return <Navigate to="/connexion" replace />;
  return children;
}

export default function App() {
  const [utilisateur, setUtilisateur] = useState(undefined);
  const [boutiques, setBoutiques] = useState([]);

  const rafraichir = useCallback(async () => {
    try {
      const donnees = await api('/api/auth/moi');
      setUtilisateur(donnees.utilisateur);
      setBoutiques(donnees.boutiques || []);
    } catch {
      setUtilisateur(null);
      setBoutiques([]);
    }
  }, []);

  useEffect(() => {
    rafraichir();
  }, [rafraichir]);

  const valeur = {
    utilisateur,
    boutiques,
    rafraichir,
    seDeconnecter: async () => {
      try {
        await api('/api/auth/deconnexion', { methode: 'POST' });
      } catch {
        /* la session locale est nettoyée malgré tout */
      }
      setUtilisateur(null);
      setBoutiques([]);
    },
  };

  return (
    <AuthContext.Provider value={valeur}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Accueil />} />
          <Route path="/connexion" element={<Auth mode="connexion" />} />
          <Route path="/inscription" element={<Auth mode="inscription" />} />
          <Route
            path="/app"
            element={
              <EspaceProtege>
                <Espace />
              </EspaceProtege>
            }
          >
            <Route index element={<VueEnsemble />} />
            <Route path="produits" element={<Produits />} />
            <Route path="commandes" element={<Commandes />} />
            <Route path="boutique" element={<MaBoutique />} />
            <Route path="formation" element={<Formation />} />
          </Route>
          <Route path="/b/:slug" element={<BoutiquePublique />} />
          <Route path="/suivi/:token" element={<Suivi />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthContext.Provider>
  );
}
