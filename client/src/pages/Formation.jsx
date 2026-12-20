import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Formation() {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState('');
  const [coursOuvert, setCoursOuvert] = useState(null);
  const [enCours, setEnCours] = useState(false);

  async function charger() {
    try {
      const reponse = await api('/api/formation');
      setDonnees(reponse);
      setCoursOuvert((actuel) => {
        if (!actuel) return actuel;
        return reponse.cours.find((c) => c.id === actuel.id) || null;
      });
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    }
  }

  useEffect(() => {
    charger();
  }, []);

  async function terminer(cours) {
    setEnCours(true);
    setErreur('');
    try {
      await api(`/api/formation/${cours.id}/terminer`, { methode: 'POST' });
      await charger();
    } catch (erreurApi) {
      setErreur(erreurApi.message);
    } finally {
      setEnCours(false);
    }
  }

  const cours = donnees?.cours || [];
  const progression = donnees?.progression;

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Formation VendiFlow</h1>
          <p>Des leçons courtes et concrètes pour vendre plus de mode en ligne au Cameroun.</p>
        </div>
      </div>

      {erreur && <div className="alerte alerte-erreur">{erreur}</div>}

      {progression && (
        <div className="carte" style={{ marginBottom: 20 }}>
          <div className="espace-ligne" style={{ justifyContent: 'space-between' }}>
            <strong>
              Votre progression : {progression.termines} / {progression.total} leçons terminées
            </strong>
            <span style={{ fontSize: '0.85rem', color: 'var(--gris)' }}>
              {progression.total ? Math.round((progression.termines / progression.total) * 100) : 0} %
            </span>
          </div>
          <div
            style={{
              height: 10,
              borderRadius: 999,
              background: 'var(--creme)',
              border: '1px solid var(--bord)',
              marginTop: 10,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${progression.total ? (progression.termines / progression.total) * 100 : 0}%`,
                background: 'linear-gradient(90deg, var(--accent), #e8a13c)',
              }}
            />
          </div>
        </div>
      )}

      {!donnees ? (
        <div className="carte">Chargement des leçons…</div>
      ) : (
        <div className="liste-cours">
          {cours.map((c) => (
            <article className="cours-carte" key={c.id}>
              <div className="cours-meta">
                <span>{c.niveau}</span>
                <span>⏱ {c.duree}</span>
                {c.termine && <span style={{ color: 'var(--vert)' }}>✓ Terminée</span>}
              </div>
              <h3 style={{ margin: 0 }}>{c.titre}</h3>
              <p style={{ margin: 0, fontSize: '0.92rem' }}>{c.resume}</p>
              <div style={{ marginTop: 'auto', paddingTop: 10 }}>
                <button className="btn btn-principal btn-petit" onClick={() => setCoursOuvert(c)}>
                  {c.termine ? 'Revoir la leçon' : 'Ouvrir la leçon'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {coursOuvert && (
        <div className="voile" onClick={(e) => e.target === e.currentTarget && setCoursOuvert(null)}>
          <div className="modale modale-large">
            <button className="modale-fermer" onClick={() => setCoursOuvert(null)} aria-label="Fermer">
              ✕
            </button>
            <div className="cours-meta" style={{ marginBottom: 10 }}>
              <span>{coursOuvert.niveau}</span>
              <span>⏱ {coursOuvert.duree}</span>
            </div>
            <h2>{coursOuvert.titre}</h2>
            <p>{coursOuvert.resume}</p>
            <div style={{ display: 'grid', gap: 14 }}>
              {coursOuvert.chapitres.map((chapitre, index) => (
                <section
                  key={chapitre.titre}
                  style={{
                    border: '1px solid var(--bord)',
                    borderRadius: 'var(--radius-petit)',
                    padding: '14px 16px',
                    background: '#fffdf9',
                  }}
                >
                  <h3 style={{ fontSize: '1rem', margin: '0 0 6px' }}>
                    {index + 1}. {chapitre.titre}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.92rem' }}>{chapitre.texte}</p>
                </section>
              ))}
            </div>
            <div className="modale-actions">
              <button className="btn btn-contour" onClick={() => setCoursOuvert(null)}>
                Fermer
              </button>
              {coursOuvert.termine ? (
                <button className="btn btn-contour" disabled>
                  ✓ Leçon terminée
                </button>
              ) : (
                <button className="btn btn-principal" disabled={enCours} onClick={() => terminer(coursOuvert)}>
                  {enCours ? 'Enregistrement…' : 'Marquer comme terminée'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
