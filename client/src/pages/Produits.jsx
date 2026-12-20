import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api, formaterFcfa } from '../api.js';

const FORMULAIRE_VIDE = {
  nom: '',
  description: '',
  prix: '',
  prixBarre: '',
  categorie: 'Robes',
  tailles: '',
  couleurs: '',
  stock: '5',
  actif: true,
  images: [],
};

function lireFichier(fichier) {
  return new Promise((resoudre, rejeter) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resoudre(lecteur.result);
    lecteur.onerror = () => rejeter(new Error('Lecture de l’image impossible.'));
    lecteur.readAsDataURL(fichier);
  });
}

export default function Produits() {
  const { boutique } = useOutletContext();
  const [produits, setProduits] = useState([]);
  const [charge, setCharge] = useState(true);
  const [modaleOuverte, setModaleOuverte] = useState(false);
  const [produitEnEdition, setProduitEnEdition] = useState(null);
  const [formulaire, setFormulaire] = useState(FORMULAIRE_VIDE);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState('');

  async function charger() {
    setCharge(true);
    try {
      const donnees = await api(`/api/boutiques/${boutique.id}/produits`);
      setProduits(donnees.produits || []);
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

  function ouvrirCreation() {
    setProduitEnEdition(null);
    setFormulaire(FORMULAIRE_VIDE);
    setErreur('');
    setModaleOuverte(true);
  }

  function ouvrirEdition(produit) {
    setProduitEnEdition(produit);
    setFormulaire({
      nom: produit.nom,
      description: produit.description,
      prix: produit.prix,
      prixBarre: produit.prixBarre || '',
      categorie: produit.categorie,
      tailles: (produit.tailles || []).join(', '),
      couleurs: (produit.couleurs || []).join(', '),
      stock: produit.stock,
      actif: produit.actif,
      images: produit.images || [],
    });
    setErreur('');
    setModaleOuverte(true);
  }

  const maj = (champ) => (e) => setFormulaire({ ...formulaire, [champ]: e.target.value });

  async function televerser(e) {
    const fichiers = Array.from(e.target.files || []);
    e.target.value = '';
    if (!fichiers.length) return;
    setEnCours(true);
    try {
      const urls = [];
      for (const fichier of fichiers.slice(0, 4)) {
        if (fichier.size > 3 * 1024 * 1024) throw new Error('Chaque image doit faire moins de 3 Mo.');
        const donnees = await lireFichier(fichier);
        const reponse = await api('/api/uploads', { methode: 'POST', corps: { donnees } });
        urls.push(reponse.url);
      }
      setFormulaire((actuel) => ({ ...actuel, images: [...actuel.images, ...urls].slice(0, 6) }));
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    } finally {
      setEnCours(false);
    }
  }

  function retirerImage(url) {
    setFormulaire({ ...formulaire, images: formulaire.images.filter((i) => i !== url) });
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    setEnCours(true);
    const corps = {
      nom: formulaire.nom,
      description: formulaire.description,
      prix: Number(formulaire.prix),
      prixBarre: formulaire.prixBarre ? Number(formulaire.prixBarre) : 0,
      categorie: formulaire.categorie,
      tailles: formulaire.tailles.split(',').map((t) => t.trim()).filter(Boolean),
      couleurs: formulaire.couleurs.split(',').map((t) => t.trim()).filter(Boolean),
      stock: Number(formulaire.stock),
      actif: formulaire.actif,
      images: formulaire.images,
    };
    try {
      if (produitEnEdition) {
        await api(`/api/produits/${produitEnEdition.id}`, { methode: 'PATCH', corps });
        setMessage('Produit mis à jour.');
      } else {
        await api(`/api/boutiques/${boutique.id}/produits`, { methode: 'POST', corps });
        setMessage('Produit ajouté à votre boutique.');
      }
      setModaleOuverte(false);
      await charger();
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    } finally {
      setEnCours(false);
    }
  }

  async function supprimer(produit) {
    if (!window.confirm(`Supprimer « ${produit.nom} » ? Cette action est définitive.`)) return;
    try {
      await api(`/api/produits/${produit.id}`, { methode: 'DELETE' });
      await charger();
      setMessage('Produit supprimé.');
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    }
  }

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Mes produits</h1>
          <p>{produits.length} article(s) dans votre catalogue.</p>
        </div>
        <button className="btn btn-principal btn-petit" onClick={ouvrirCreation}>
          + Nouveau produit
        </button>
      </div>

      {message && <div className="alerte alerte-succes">{message}</div>}
      {erreur && !modaleOuverte && <div className="alerte alerte-erreur">{erreur}</div>}

      {charge ? (
        <div className="carte">Chargement du catalogue…</div>
      ) : produits.length === 0 ? (
        <div className="vide">
          <h3>Votre catalogue est vide</h3>
          <p>Ajoutez votre premier article : photo, prix en FCFA, tailles et stock.</p>
          <button className="btn btn-principal" onClick={ouvrirCreation}>
            Ajouter mon premier produit
          </button>
        </div>
      ) : (
        <div className="liste-produits-admin">
          {produits.map((produit) => (
            <article className="produit-admin" key={produit.id}>
              <div className="produit-admin-visuel">
                {produit.images?.[0] ? (
                  <img src={produit.images[0]} alt={produit.nom} />
                ) : (
                  <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--gris)' }}>
                    Sans photo
                  </div>
                )}
              </div>
              <div className="produit-admin-corps">
                <h3>{produit.nom}</h3>
                <span className="prix">{formaterFcfa(produit.prix)}</span>
                <span className="meta">
                  {produit.categorie} · Stock {produit.stock} · {produit.actif ? 'En ligne' : 'Masqué'}
                </span>
                <div className="produit-admin-actions">
                  <button className="btn btn-contour btn-petit" onClick={() => ouvrirEdition(produit)}>
                    Modifier
                  </button>
                  <button className="btn btn-contour btn-petit" onClick={() => supprimer(produit)}>
                    Supprimer
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {modaleOuverte && (
        <div className="voile" onClick={(e) => e.target === e.currentTarget && setModaleOuverte(false)}>
          <div className="modale modale-large">
            <button className="modale-fermer" onClick={() => setModaleOuverte(false)} aria-label="Fermer">
              ✕
            </button>
            <h2>{produitEnEdition ? 'Modifier le produit' : 'Nouveau produit'}</h2>
            {erreur && <div className="alerte alerte-erreur">{erreur}</div>}
            <form onSubmit={enregistrer}>
              <label className="champ">
                <span>Nom du produit</span>
                <input
                  className="input"
                  value={formulaire.nom}
                  onChange={maj('nom')}
                  placeholder="Ex. Robe wax longue"
                  required
                />
              </label>
              <div className="grille-champs">
                <label className="champ">
                  <span>Prix de vente (FCFA)</span>
                  <input
                    className="input"
                    type="number"
                    min="100"
                    step="50"
                    value={formulaire.prix}
                    onChange={maj('prix')}
                    placeholder="28000"
                    required
                  />
                </label>
                <label className="champ">
                  <span>Prix barré (optionnel)</span>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="50"
                    value={formulaire.prixBarre}
                    onChange={maj('prixBarre')}
                    placeholder="35000"
                  />
                </label>
                <label className="champ">
                  <span>Catégorie</span>
                  <input className="input" list="liste-categories" value={formulaire.categorie} onChange={maj('categorie')} />
                  <datalist id="liste-categories">
                    <option value="Robes" />
                    <option value="Homme" />
                    <option value="Ensembles" />
                    <option value="Chaussures" />
                    <option value="Accessoires" />
                    <option value="Sacs" />
                    <option value="Bijoux" />
                  </datalist>
                </label>
                <label className="champ">
                  <span>Stock disponible</span>
                  <input className="input" type="number" min="0" step="1" value={formulaire.stock} onChange={maj('stock')} />
                </label>
                <label className="champ">
                  <span>Tailles (séparées par des virgules)</span>
                  <input className="input" value={formulaire.tailles} onChange={maj('tailles')} placeholder="S, M, L, XL" />
                </label>
                <label className="champ">
                  <span>Couleurs (séparées par des virgules)</span>
                  <input className="input" value={formulaire.couleurs} onChange={maj('couleurs')} placeholder="Bleu, Rouge" />
                </label>
              </div>
              <label className="champ">
                <span>Description</span>
                <textarea
                  className="textarea"
                  value={formulaire.description}
                  onChange={maj('description')}
                  placeholder="Matière, coupe, occasion, conseils de taille…"
                />
              </label>

              <span style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 8 }}>
                Photos du produit (jusqu’à 6)
              </span>
              {formulaire.images.length > 0 && (
                <div className="images-produit">
                  {formulaire.images.map((url) => (
                    <div className="vignette" key={url}>
                      <img src={url} alt="Aperçu du produit" />
                      <button type="button" onClick={() => retirerImage(url)} aria-label="Retirer l’image">
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <label className="zone-upload">
                📷 Ajouter des photos depuis mon téléphone
                <input type="file" accept="image/*" multiple onChange={televerser} disabled={enCours} />
                <div className="aide" style={{ marginTop: 4 }}>
                  JPG, PNG ou WEBP — 3 Mo maximum par image.
                </div>
              </label>

              <label className="champ" style={{ marginTop: 16, display: 'flex', gap: 10, alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={formulaire.actif}
                  onChange={(e) => setFormulaire({ ...formulaire, actif: e.target.checked })}
                  style={{ width: 18, height: 18 }}
                />
                <span style={{ margin: 0 }}>Afficher ce produit sur ma boutique publique</span>
              </label>

              <div className="modale-actions">
                <button type="button" className="btn btn-contour" onClick={() => setModaleOuverte(false)}>
                  Annuler
                </button>
                <button className="btn btn-principal" type="submit" disabled={enCours}>
                  {enCours ? 'Enregistrement…' : produitEnEdition ? 'Enregistrer les modifications' : 'Ajouter le produit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
