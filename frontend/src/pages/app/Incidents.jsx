import React, { useEffect, useState } from 'react';
import { AppButton, LoadingState, PageHeader } from '../../components/shared/SharedComponents';
import { incidentService } from '../../services/incidentService';
import './Incidents.css';

const categories = {
  PLUMBING: 'Plomberie',
  ELECTRICITY: 'Électricité',
  FURNITURE: 'Mobilier',
  INTERNET: 'Internet',
  OTHER: 'Autre',
};
const priorities = { LOW: 'Basse', MEDIUM: 'Moyenne', HIGH: 'Haute' };
const statuses = { NEW: 'Nouveau', IN_PROGRESS: 'En cours', RESOLVED: 'Résolu' };
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

function options(labels) {
  return Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>{label}</option>
  ));
}

function IncidentForm({ onCreated, onCancel }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const title = fields.get('title').trim();
    const description = fields.get('description').trim();
    if (!title || !description) {
      setError('Saisissez un titre et une description.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const incident = await incidentService.create({
        title, description, category: fields.get('category'), priority: fields.get('priority'),
      });
      onCreated(incident);
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="incident-panel" onSubmit={submit}>
      <h2>Déclarer un incident</h2>
      <fieldset className="incident-form-fields" disabled={saving}>
        <label className="app-form-group">
          <span className="app-form-label">Titre</span>
          <input className="app-form-input" name="title" required maxLength={160} />
        </label>
        <label className="app-form-group">
          <span className="app-form-label">Description</span>
          <textarea className="app-form-textarea" name="description" required maxLength={4000} rows={4} />
        </label>
        <div className="incident-form-options">
          <label className="app-form-group">
            <span className="app-form-label">Catégorie</span>
            <select className="app-form-select" name="category" required defaultValue="">
              <option value="" disabled>Choisir une catégorie</option>
              {options(categories)}
            </select>
          </label>
          <label className="app-form-group">
            <span className="app-form-label">Priorité</span>
            <select className="app-form-select" name="priority" required defaultValue="MEDIUM">
              {options(priorities)}
            </select>
          </label>
        </div>
      </fieldset>
      {error && <p className="incident-error" role="alert">{error}</p>}
      <div className="incident-form-actions">
        <AppButton type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</AppButton>
        <AppButton variant="ghost" onClick={onCancel} disabled={saving}>Annuler</AppButton>
      </div>
    </form>
  );
}

function IncidentCard({ incident, onUpdated }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function updateStatus(event) {
    setError('');
    setSaving(true);
    try {
      const updated = await incidentService.updateStatus(incident.id, event.target.value);
      onUpdated(updated);
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="incident-panel">
      <header className="incident-card-header">
        <div>
          <h3>{incident.title}</h3>
          <p className="incident-meta">
            {categories[incident.category]} · Priorité {priorities[incident.priority].toLowerCase()} ·{' '}
            <time dateTime={incident.createdAt}>{dateFormat.format(new Date(incident.createdAt))}</time>
          </p>
        </div>
        <label className="app-form-group">
          <span className="app-form-label">Statut</span>
          <select
            aria-label={`Statut de ${incident.title}`}
            className="app-form-select"
            value={incident.status}
            onChange={updateStatus}
            disabled={saving}
          >
            {options(statuses)}
          </select>
        </label>
      </header>
      <p className="incident-description">{incident.description}</p>
      {error && <p className="incident-error" role="alert">{error}</p>}
    </article>
  );
}

export default function Incidents() {
  const [incidents, setIncidents] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [confirmation, setConfirmation] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    incidentService.list(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setIncidents(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.message);
      });
    return () => controller.abort();
  }, [attempt]);

  function addIncident(incident) {
    setIncidents((current) => [incident, ...current]);
    setShowForm(false);
    setConfirmation('Incident déclaré.');
  }

  function replaceIncident(updated) {
    setIncidents((current) => current.map((incident) => (incident.id === updated.id ? updated : incident)));
    setConfirmation(`Statut de « ${updated.title} » mis à jour.`);
  }

  return (
    <div className="incidents-page page-fade">
      <PageHeader
        title="Incidents"
        action={incidents && !showForm && (
          <AppButton icon="+" onClick={() => {
            setConfirmation('');
            setShowForm(true);
          }}>Déclarer un incident</AppButton>
        )}
      />
      {showForm && <IncidentForm onCreated={addIncident} onCancel={() => setShowForm(false)} />}
      {!!confirmation && <p role="status">{confirmation}</p>}
      {loadError ? (
        <div className="incident-panel">
          <p className="incident-error" role="alert">{loadError}</p>
          <AppButton variant="ghost" onClick={() => {
            setLoadError('');
            setAttempt((current) => current + 1);
          }}>Réessayer</AppButton>
        </div>
      ) : incidents === null ? (
        <LoadingState message="Chargement des incidents…" />
      ) : (
        <div className="incident-list">
          {incidents.length === 0 && <p className="incident-panel">Aucun incident déclaré.</p>}
          {incidents.map((incident) => (
            <IncidentCard key={incident.id} incident={incident} onUpdated={replaceIncident} />
          ))}
        </div>
      )}
    </div>
  );
}
