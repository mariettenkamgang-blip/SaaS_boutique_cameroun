import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formaterFcfa, OPERATEURS } from '../api.js';
import PanneauPaiement from '../components/PanneauPaiement.jsx';

const clePanier = (slug) => `vf_panier_${slug}`;

const FORMULAIRE_VIDE = {
  nom: '',
  telephone: '',
  ville: '',
  quartier: '',
  adresse: '',
  modeLivraison: 'domicile',
  modePaiement: 'mobile_money',
  operateur: 'mtn',
  telephonePaiement: '',
  note: '',
};

export default function BoutiquePublique() {
  const { slug } = useParams();
  const [donnees, setDonnees] = useState(null);
  const [erreurChargement, setErreurChargement] = useState('');
  const [panier, setPanier] = useState([]);
  const [categorie, setCategorie] = useState('Tout');
  const [recherche, setRecherche] = useState('');
  const [produitOuvert, setProduitOuvert] = useState(null);
  const [taille, setTaille] = useState('');
  const [couleur, setCouleur] = useState('');
  const [quantite, setQuantite] = useState(1);
  const [indexImage, setIndexImage] = useState(0);
  const [erreurProduit, setErreurProduit] = useState('');
  const [tiroir, setTiroir] = useState(false);
  const [etape, setEtape] = useState('catalogue');
  const [commande, setCommande] = useState(null);
  const [form, setForm] = useState(FORMULAIRE_VIDE);
  const [erreurCommande, setErreurCommande] = useState('');
  const [enCours, setEnCours] = useState(false);

  async function chargerBoutique() {
    try {
      const reponse = await api(`/api/public/boutiques/${slug}`);
      setDonnees(reponse);
      setErreurChargement('');
      setForm((f) => (f.ville ? f : { ...f, ville: reponse.boutique.ville || '' }));
    } catch (error) {
      setErreurChargement(error.message);
    }
  }

  useEffect(() => {
    chargerBoutique();
    setEtape('catalogue');
    setCommande(null);
    try {
      const enregistre = JSON.parse(localStorage.getItem(clePanier(slug)) || '[]');
      if (Array.isArray(enregistre)) setPanier(enregistre);
    } catch {
      /* panier local indisponible */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    try {
      localStorage.setItem(clePanier(slug), JSON.stringify(panier));
    } catch {
      /* stockage indisponible */
    }
  }, [panier, slug]);

  if (erreurChargement) {
    return (
      <div className="conteneur" style={{ paddingTop: 70, paddingBottom: 70, textAlign: 'center' }}>
        <div className="vide">
          <h3>Boutique introuvable</h3>
          <p>{erreurChargement}</p>
          <div className="espace-ligne" style={{ justifyContent: 'center', marginTop: 14 }}>
            <Link className="btn btn-contour btn-petit" to="/">
              Retour à l’accueil
            </Link>
            <Link className="btn btn-principal btn-petit" to="/inscription">
              Créer ma boutique
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!donnees) return <div className="charge">Chargement de la boutique…</div>;

  const boutique = donnees.boutique;
  const produits = donnees.produits || [];
  const categories = ['Tout', ...Array.from(new Set(produits.map((p) => p.categorie).filter(Boolean)))];
  const terme = recherche.trim().toLowerCase();
  const filtres = produits.filter(
    (p) =>
      (categorie === 'Tout' || p.categorie === categorie) &&
      (!terme || `${p.nom} ${p.description || ''} ${p.couleur || ''}`.toLowerCase().includes(terme)),
  );

  const lignes = panier
    .map((l) => ({ ...l, produit: produits.find((p) => p.id === l.produitId) }))
    .filter((l) => l.produit);
  const nombreArticles = lignes.reduce((t, l) => t + l.quantite, 0);
  const sousTotal = lignes.reduce((t, l) => t + l.produit.prix * l.quantite, 0);
  const fraisLivraison = form.modeLivraison === 'retrait' ? 0 : boutique.fraisLivraison || 0;
  const total = sousTotal + fraisLivraison;

  const maj = (champ) => (e) => setForm({ ...form, [champ]: e.target.value });

  function ouvrirProduit(produit) {
    setProduitOuvert(produit);
    setTaille(produit.tailles?.[0] || '');
    setCouleur(produit.couleurs?.[0] || '');
    setQuantite(1);
    setIndexImage(0);
    setErreurProduit('');
  }

  function ajouter(produit, tailleChoisie, quantiteChoisie) {
    if (!produit || produit.stock <= 0) return false;
    const dejaAuPanier = panier
      .filter((l) => l.produitId === produit.id)
      .reduce((t, l) => t + l.quantite, 0);
    const possible = Math.min(quantiteChoisie, produit.stock - dejaAuPanier);
    if (possible <= 0) return false;
    setPanier((actuel) => {
      const index = actuel.findIndex(
        (l) => l.produitId === produit.id && l.taille === (tailleChoisie || ''),
      );
      if (index >= 0) {
        const copie = [...actuel];
        copie[index] = { ...copie[index], quantite: copie[index].quantite + possible };
        return copie;
      }
      return [...actuel, { produitId: produit.id, taille: tailleChoisie || '', quantite: possible }];
    });
    return true;
  }

  function ajouterDepuisFiche() {
    if (!produitOuvert) return;
    if (!ajouter(produitOuvert, taille, quantite)) {
      setErreurProduit('Stock insuffisant pour cette quantité.');
      return;
    }
    setProduitOuvert(null);
    setTiroir(true);
  }

  function changerQuantite(produitId, tailleLigne, delta) {
    const produit = produits.find((p) => p.id === produitId);
    if (!produit) return;
    setPanier((actuel) =>
      actuel
        .map((l) => {
          if (l.produitId !== produitId || l.taille !== tailleLigne) return l;
          return { ...l, quantite: Math.min(produit.stock, Math.max(0, l.quantite + delta)) };
        })
        .filter((l) => l.quantite > 0),
    );
  }

  function retirer(produitId, tailleLigne) {
    setPanier((actuel) => actuel.filter((l) => !(l.produitId === produitId && l.taille === tailleLigne)));
  }

  async function envoyerCommande(e) {
    e.preventDefault();
    setErreurCommande('');
    if (lignes.length === 0) {
      setErreurCommande('Votre panier est vide.');
      return;
    }
    setEnCours(true);
    try {
      const reponse = await api(`/api/public/boutiques/${slug}/commandes`, {
        methode: 'POST',
        corps: {
          client: {
            nom: form.nom,
            telephone: form.telephone,
            ville: form.ville,
            quartier: form.quartier,
            adresse: form.adresse,
          },
          articles: lignes.map((l) => ({ produitId: l.produitId, quantite: l.quantite, taille: l.taille })),
          modeLivraison: form.modeLivraison,
          modePaiement: form.modePaiement,
          operateur: form.operateur,
          telephonePaiement: form.telephonePaiement || form.telephone,
          note: form.note,
        },
      });
      setCommande(reponse.commande);
      setPanier([]);
      setTiroir(false);
      setEtape('confirmation');
      window.scrollTo({ top: 0 });
      chargerBoutique();
    } catch (error) {
      setErreurCommande(error.message);
    } finally {
      setEnCours(false);
    }
  }

  const enTete = (
    <header className="boutique-entete">
      <div className="boutique-bande" style={{ background: boutique.couleur }} />
      <div className="conteneur boutique-entete-inner">
        <div className="boutique-logo" style={{ background: boutique.couleur }}>
          {boutique.logo ? (
            <img src={boutique.logo} alt={boutique.nom} />
          ) : (
            boutique.nom.charAt(0).toUpperCase()
          )}
        </div>
        <div className="boutique-titre">
          <h1 style={{ fontFamily: 'var(--titre)' }}>{boutique.nom}</h1>
          {boutique.description && <p style={{ color: 'var(--encre-douce)' }}>{boutique.description}</p>}
          <div className="boutique-contact">
            {boutique.ville && <span className="pastille neutre">📍 {boutique.ville}</span>}
            <span className="pastille neutre">
              🚚 Livraison {formaterFcfa(boutique.fraisLivraison)} · Retrait gratuit
            </span>
            {boutique.whatsapp && (
              <a
                className="btn btn-contour btn-petit"
                href={`https://wa.me/${String(boutique.whatsapp).replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noreferrer"
              >
                💬 WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </header>
  );

  function lignePanier(ligne, dansTiroir) {
    const produit = ligne.produit;
    return (
      <div className="ligne-panier" key={`${ligne.produitId}-${ligne.taille}`}>
        {produit.images?.[0] ? (
          <img src={produit.images[0]} alt={produit.nom} />
        ) : (
          <div style={{ width: 66, height: 66, borderRadius: 12, background: 'var(--creme)' }} />
        )}
        <div className="ligne-panier-infos">
          <b>{produit.nom}</b>
          <span style={{ color: 'var(--gris)' }}>
            {formaterFcfa(produit.prix)}
            {ligne.taille ? ` · Taille ${ligne.taille}` : ''}
          </span>
          <div className="quantite">
            <button type="button" onClick={() => changerQuantite(ligne.produitId, ligne.taille, -1)} aria-label="Diminuer">
              −
            </button>
            <span>{ligne.quantite}</span>
            <button type="button" onClick={() => changerQuantite(ligne.produitId, ligne.taille, 1)} aria-label="Augmenter">
              +
            </button>
          </div>
        </div>
        <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
          <strong style={{ fontSize: '0.88rem' }}>{formaterFcfa(produit.prix * ligne.quantite)}</strong>
          <button type="button" className="btn-lien" style={{ fontSize: '0.78rem' }} onClick={() => retirer(ligne.produitId, ligne.taille)}>
            Retirer
          </button>
          {!dansTiroir && null}
        </div>
      </div>
    );
  }

  /* ---------- Étape confirmation ---------- */

  if (etape === 'confirmation' && commande) {
    return (
      <div>
        {enTete}
        <div className="conteneur confirmation" style={{ maxWidth: 700 }}>
          <div className="ronde-valide">✓</div>
          <h1 style={{ marginTop: 0, fontFamily: 'var(--titre)' }}>
            Merci {String(commande.client.nom || '').split(' ')[0]} !
          </h1>
          <p style={{ color: 'var(--encre-douce)' }}>
            Votre commande <strong>{commande.numero}</strong> a bien été transmise à {boutique.nom}.
          </p>

          <div className="carte" style={{ textAlign: 'left', marginTop: 18 }}>
            <PanneauPaiement commande={commande} onMaj={setCommande} />
          </div>

          <div className="carte" style={{ textAlign: 'left', marginTop: 14 }}>
            <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>Récapitulatif de votre commande</h2>
            <div style={{ display: 'grid', gap: 10 }}>
              {commande.articles.map((article, index) => (
                <div className="ligne-panier" key={`${article.produitId}-${index}`}>
                  {article.image ? <img src={article.image} alt={article.nom} /> : null}
                  <div className="ligne-panier-infos">
                    <b>{article.nom}</b>
                    <span style={{ color: 'var(--gris)' }}>
                      {article.quantite} × {formaterFcfa(article.prix)}
                      {article.taille ? ` · Taille ${article.taille}` : ''}
                    </span>
                  </div>
                  <strong style={{ fontSize: '0.88rem' }}>{formaterFcfa(article.prix * article.quantite)}</strong>
                </div>
              ))}
            </div>
            <div className="recapitulatif" style={{ marginTop: 14 }}>
              <div>
                <span>Sous-total</span>
                <span>{formaterFcfa(commande.sousTotal)}</span>
              </div>
              <div>
                <span>Livraison</span>
                <span>{commande.fraisLivraison === 0 ? 'Gratuite' : formaterFcfa(commande.fraisLivraison)}</span>
              </div>
              <div className="total">
                <span>Total</span>
                <span>{formaterFcfa(commande.total)}</span>
              </div>
            </div>
            <div className="espace-ligne" style={{ marginTop: 16 }}>
              <Link className="btn btn-contour" to={`/suivi/${commande.tokenSuivi}`}>
                Suivre ma commande
              </Link>
              <button
                type="button"
                className="btn btn-principal"
                onClick={() => {
                  setCommande(null);
                  setEtape('catalogue');
                  setForm({ ...FORMULAIRE_VIDE, ville: boutique.ville || '' });
                }}
              >
                Continuer mes achats
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Étape finalisation ---------- */

  if (etape === 'paiement') {
    return (
      <div>
        {enTete}
        <div className="conteneur" style={{ paddingTop: 26, paddingBottom: 70 }}>
          <button type="button" className="btn btn-contour btn-petit" onClick={() => setEtape('catalogue')}>
            ← Retour à la boutique
          </button>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.1rem)', marginTop: 18, fontFamily: 'var(--titre)' }}>
            Finaliser ma commande
          </h1>

          <div className="grille-2" style={{ alignItems: 'start', marginTop: 8 }}>
            <form className="carte" onSubmit={envoyerCommande}>
              <h2 style={{ fontSize: '1.1rem', marginTop: 0 }}>Vos coordonnées</h2>
              {erreurCommande && <div className="alerte alerte-erreur">{erreurCommande}</div>}
              <div className="grille-champs">
                <label className="champ">
                  <span>Nom complet *</span>
                  <input className="input" required value={form.nom} onChange={maj('nom')} placeholder="Ex. : Aïcha Bello" />
                </label>
                <label className="champ">
                  <span>Téléphone (WhatsApp) *</span>
                  <input
                    className="input"
                    required
                    value={form.telephone}
                    onChange={maj('telephone')}
                    placeholder="6 99 00 00 00"
                    inputMode="tel"
                  />
                </label>
                <label className="champ">
                  <span>Ville *</span>
                  <input className="input" required value={form.ville} onChange={maj('ville')} />
                </label>
                <label className="champ">
                  <span>Quartier</span>
                  <input className="input" value={form.quartier} onChange={maj('quartier')} placeholder="Bastos, Akwa…" />
                </label>
              </div>

              <h2 style={{ fontSize: '1.1rem', marginTop: 10 }}>Livraison</h2>
              <div className="options-paiement">
                <label className={`option-paiement ${form.modeLivraison === 'domicile' ? 'actif' : ''}`}>
                  <input
                    type="radio"
                    name="modeLivraison"
                    checked={form.modeLivraison === 'domicile'}
                    onChange={() => setForm({ ...form, modeLivraison: 'domicile' })}
                  />
                  <div>
                    <strong>Livraison à domicile ou au quartier</strong>
                    <small>{formaterFcfa(boutique.fraisLivraison)} · le livreur vous appelle à l’arrivée</small>
                  </div>
                </label>
                <label className={`option-paiement ${form.modeLivraison === 'retrait' ? 'actif' : ''}`}>
                  <input
                    type="radio"
                    name="modeLivraison"
                    checked={form.modeLivraison === 'retrait'}
                    onChange={() => setForm({ ...form, modeLivraison: 'retrait' })}
                  />
                  <div>
                    <strong>Retrait à la boutique</strong>
                    <small>Gratuit · {boutique.ville || 'à convenir'} · la boutique vous contacte pour le lieu exact</small>
                  </div>
                </label>
              </div>
              {form.modeLivraison === 'domicile' && (
                <label className="champ">
                  <span>Adresse ou repère de livraison</span>
                  <textarea
                    className="textarea"
                    value={form.adresse}
                    onChange={maj('adresse')}
                    placeholder="Ex. : près du carrefour, immeuble rouge, 2e étage…"
                  />
                </label>
              )}

              <h2 style={{ fontSize: '1.1rem', marginTop: 10 }}>Paiement</h2>
              <div className="options-paiement">
                <label className={`option-paiement ${form.modePaiement === 'mobile_money' ? 'actif' : ''}`}>
                  <input
                    type="radio"
                    name="modePaiement"
                    checked={form.modePaiement === 'mobile_money'}
                    onChange={() => setForm({ ...form, modePaiement: 'mobile_money' })}
                  />
                  <div>
                    <strong>Mobile Money</strong>
                    <small>MTN MoMo, Orange Money ou Moov Money · demande envoyée sur votre téléphone</small>
                  </div>
                </label>
                <label className={`option-paiement ${form.modePaiement === 'livraison' ? 'actif' : ''}`}>
                  <input
                    type="radio"
                    name="modePaiement"
                    checked={form.modePaiement === 'livraison'}
                    onChange={() => setForm({ ...form, modePaiement: 'livraison' })}
                  />
                  <div>
                    <strong>Paiement à la livraison</strong>
                    <small>Vous réglez en espèces au livreur</small>
                  </div>
                </label>
              </div>

              {form.modePaiement === 'mobile_money' && (
                <>
                  <span style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 8 }}>
                    Votre opérateur *
                  </span>
                  <div className="options-paiement">
                    {OPERATEURS.map((operateur) => (
                      <label
                        key={operateur.code}
                        className={`option-paiement ${form.operateur === operateur.code ? 'actif' : ''}`}
                      >
                        <input
                          type="radio"
                          name="operateur"
                          checked={form.operateur === operateur.code}
                          onChange={() => setForm({ ...form, operateur: operateur.code })}
                        />
                        <span className="pastille-op" style={{ background: operateur.couleur }}>
                          {operateur.initiales}
                        </span>
                        <div>
                          <strong>{operateur.nom}</strong>
                          <small>Débit confirmation par notification USSD</small>
                        </div>
                      </label>
                    ))}
                  </div>
                  <label className="champ">
                    <span>Numéro Mobile Money *</span>
                    <input
                      className="input"
                      required
                      value={form.telephonePaiement}
                      onChange={maj('telephonePaiement')}
                      placeholder="6 99 00 00 00"
                      inputMode="tel"
                    />
                    <div className="aide">Une demande de paiement sera envoyée sur ce numéro après la commande.</div>
                  </label>
                </>
              )}

              <label className="champ">
                <span>Note pour la boutique (facultatif)</span>
                <textarea
                  className="textarea"
                  value={form.note}
                  onChange={maj('note')}
                  placeholder="Précisions sur la taille, la couleur, la livraison…"
                />
              </label>

              <button className="btn btn-principal" type="submit" disabled={enCours} style={{ width: '100%' }}>
                {enCours
                  ? 'Envoi de la commande…'
                  : form.modePaiement === 'mobile_money'
                    ? `Commander et payer ${formaterFcfa(total)}`
                    : `Commander · ${formaterFcfa(total)}`}
              </button>
            </form>

            <aside className="carte">
              <h2 style={{ fontSize: '1.1rem', marginTop: 0 }}>Votre panier ({nombreArticles})</h2>
              <div style={{ display: 'grid', gap: 12 }}>
                {lignes.map((ligne) => lignePanier(ligne, false))}
              </div>
              <div className="recapitulatif" style={{ marginTop: 14 }}>
                <div>
                  <span>Sous-total</span>
                  <span>{formaterFcfa(sousTotal)}</span>
                </div>
                <div>
                  <span>Livraison</span>
                  <span>{fraisLivraison === 0 ? 'Gratuite' : formaterFcfa(fraisLivraison)}</span>
                </div>
                <div className="total">
                  <span>Total</span>
                  <span>{formaterFcfa(total)}</span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Catalogue ---------- */

  return (
    <div>
      {enTete}

      <div className="conteneur" style={{ paddingTop: 22 }}>
        <div className="espace-ligne" style={{ justifyContent: 'space-between' }}>
          <div className="filtres" style={{ margin: 0 }}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filtre ${categorie === cat ? 'actif' : ''}`}
                onClick={() => setCategorie(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
          <input
            className="input"
            style={{ maxWidth: 220, marginBottom: 0 }}
            placeholder="Rechercher un article…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            aria-label="Rechercher un article"
          />
        </div>

        {filtres.length === 0 ? (
          <div className="vide" style={{ marginTop: 22 }}>
            <h3>Aucun article dans cette catégorie</h3>
            <p>Essayez une autre catégorie ou effacez votre recherche.</p>
          </div>
        ) : (
          <div className="catalogue" style={{ marginTop: 20 }}>
            {filtres.map((produit) => {
              const enSolde = produit.prixBarre && produit.prixBarre > produit.prix;
              const remise = enSolde ? Math.round(((produit.prixBarre - produit.prix) / produit.prixBarre) * 100) : 0;
              return (
                <button type="button" className="carte-produit" key={produit.id} onClick={() => ouvrirProduit(produit)}>
                  <div className="carte-produit-visuel">
                    {produit.images?.[0] ? (
                      <img src={produit.images[0]} alt={produit.nom} loading="lazy" />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', color: 'var(--gris)' }}>
                        Visuel indisponible
                      </div>
                    )}
                    {enSolde && <span className="etiquette-solde">−{remise} %</span>}
                    {produit.stock <= 0 && <span className="etiquette-rupture">Rupture de stock</span>}
                  </div>
                  <div className="carte-produit-corps">
                    {produit.categorie && <span className="categorie">{produit.categorie}</span>}
                    <h3>{produit.nom}</h3>
                    <div className="prix-ligne">
                      <b>{formaterFcfa(produit.prix)}</b>
                      {enSolde && <s>{formaterFcfa(produit.prixBarre)}</s>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <footer className="pied" style={{ marginTop: 30 }}>
          <div className="pied-inner">
            <span>
              {boutique.nom} · Boutique propulsée par <strong>VendiFlow Fashion</strong>
            </span>
            <span>Paiement sécurisé Mobile Money · Prix en FCFA</span>
          </div>
        </footer>
      </div>

      {nombreArticles > 0 && (
        <button type="button" className="bouton-panier" onClick={() => setTiroir(true)}>
          🛒 Panier <span>{nombreArticles}</span> {formaterFcfa(sousTotal)}
        </button>
      )}

      {tiroir && (
        <div className="tiroir-panier" onClick={(e) => e.target === e.currentTarget && setTiroir(false)}>
          <div className="tiroir-panier-panneau">
            <div className="espace-ligne" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '1.3rem', fontFamily: 'var(--titre)' }}>Votre panier</h2>
              <button type="button" className="modale-fermer" onClick={() => setTiroir(false)} aria-label="Fermer">
                ✕
              </button>
            </div>

            {lignes.length === 0 ? (
              <p style={{ color: 'var(--gris)' }}>Votre panier est vide. Ajoutez des articles depuis la boutique.</p>
            ) : (
              <>
                <div style={{ display: 'grid', gap: 12 }}>
                  {lignes.map((ligne) => lignePanier(ligne, true))}
                </div>
                <div className="recapitulatif" style={{ marginTop: 'auto' }}>
                  <div>
                    <span>Sous-total</span>
                    <span>{formaterFcfa(sousTotal)}</span>
                  </div>
                  <div>
                    <span>Livraison</span>
                    <span>calculée à l’étape suivante</span>
                  </div>
                  <div className="total">
                    <span>Total articles</span>
                    <span>{formaterFcfa(sousTotal)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-principal"
                  style={{ width: '100%' }}
                  onClick={() => {
                    setTiroir(false);
                    setEtape('paiement');
                    window.scrollTo({ top: 0 });
                  }}
                >
                  Passer la commande
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {produitOuvert && (
        <div className="voile" onClick={(e) => e.target === e.currentTarget && setProduitOuvert(null)}>
          <div className="modale modale-large">
            <button type="button" className="modale-fermer" onClick={() => setProduitOuvert(null)} aria-label="Fermer">
              ✕
            </button>
            <div className="detail-produit">
              <div className="detail-galerie">
                {produitOuvert.images?.[indexImage] ? (
                  <img
                    className="principale"
                    src={produitOuvert.images[indexImage]}
                    alt={produitOuvert.nom}
                  />
                ) : (
                  <div
                    className="principale"
                    style={{ display: 'grid', placeItems: 'center', color: 'var(--gris)', borderRadius: 'var(--radius)' }}
                  >
                    Visuel indisponible
                  </div>
                )}
                {produitOuvert.images?.length > 1 && (
                  <div className="detail-vignettes">
                    {produitOuvert.images.map((image, index) => (
                      <button
                        type="button"
                        key={image}
                        className={index === indexImage ? 'actif' : ''}
                        onClick={() => setIndexImage(index)}
                        aria-label={`Image ${index + 1}`}
                      >
                        <img src={image} alt="" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                {produitOuvert.categorie && <div className="surtitre">{produitOuvert.categorie}</div>}
                <h2 style={{ marginTop: 4 }}>{produitOuvert.nom}</h2>
                <div className="prix-ligne" style={{ marginBottom: 14 }}>
                  <b style={{ fontSize: '1.3rem' }}>{formaterFcfa(produitOuvert.prix)}</b>
                  {produitOuvert.prixBarre > produitOuvert.prix && <s>{formaterFcfa(produitOuvert.prixBarre)}</s>}
                </div>
                {produitOuvert.description && (
                  <p style={{ fontSize: '0.92rem' }}>{produitOuvert.description}</p>
                )}

                {produitOuvert.tailles?.length > 0 && (
                  <>
                    <span style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600 }}>Taille</span>
                    <div className="choix">
                      {produitOuvert.tailles.map((t) => (
                        <button
                          type="button"
                          key={t}
                          className={taille === t ? 'actif' : ''}
                          onClick={() => setTaille(t)}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {produitOuvert.couleurs?.length > 0 && (
                  <>
                    <span style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600 }}>Couleur</span>
                    <div className="choix">
                      {produitOuvert.couleurs.map((c) => (
                        <button
                          type="button"
                          key={c}
                          className={couleur === c ? 'actif' : ''}
                          onClick={() => setCouleur(c)}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {produitOuvert.stock > 0 ? (
                  <>
                    <span style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600 }}>Quantité</span>
                    <div className="choix">
                      <div className="quantite" style={{ marginTop: 0 }}>
                        <button
                          type="button"
                          onClick={() => setQuantite(Math.max(1, quantite - 1))}
                          aria-label="Diminuer"
                        >
                          −
                        </button>
                        <span>{quantite}</span>
                        <button
                          type="button"
                          onClick={() => setQuantite(Math.min(produitOuvert.stock, quantite + 1))}
                          aria-label="Augmenter"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    {erreurProduit && <div className="alerte alerte-erreur">{erreurProduit}</div>}
                    <button type="button" className="btn btn-principal" style={{ width: '100%' }} onClick={ajouterDepuisFiche}>
                      Ajouter au panier · {formaterFcfa(produitOuvert.prix * quantite)}
                    </button>
                    <p className="aide" style={{ marginTop: 8 }}>
                      {produitOuvert.stock <= 2
                        ? `Plus que ${produitOuvert.stock} en stock`
                        : `${produitOuvert.stock} disponibles`}
                    </p>
                  </>
                ) : (
                  <div className="alerte alerte-erreur">Cet article est momentanément en rupture de stock.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
