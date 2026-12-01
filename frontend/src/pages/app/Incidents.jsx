import React, { useEffect, useState } from 'react';
import { AppButton, LoadingState, PageHeader } from '../../components/shared/SharedComponents';
import { incidentService } from '../../services/incidentService';
import './Incidents.css';

const categories = {
  PLUMBING: 'Plumbing',
  ELECTRICITY: 'Electricity',
  FURNITURE: 'Furniture',
  INTERNET: 'Internet',
  OTHER: 'Other',
};
const priorities = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' };
const statuses = { NEW: 'New', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved' };
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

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
      setError('Enter a title and description.');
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
      <h2>Report an incident</h2>
      <fieldset className="incident-form-fields" disabled={saving}>
        <label className="app-form-group">
          <span className="app-form-label">Title</span>
          <input className="app-form-input" name="title" required maxLength={160} />
        </label>
        <label className="app-form-group">
          <span className="app-form-label">Description</span>
          <textarea className="app-form-textarea" name="description" required maxLength={4000} rows={4} />
        </label>
        <div className="incident-form-options">
          <label className="app-form-group">
            <span className="app-form-label">Category</span>
            <select className="app-form-select" name="category" required defaultValue="">
              <option value="" disabled>Choose a category</option>
              {options(categories)}
            </select>
          </label>
          <label className="app-form-group">
            <span className="app-form-label">Priority</span>
            <select className="app-form-select" name="priority" required defaultValue="MEDIUM">
              {options(priorities)}
            </select>
          </label>
        </div>
      </fieldset>
      {error && <p className="incident-error" role="alert">{error}</p>}
      <div className="incident-form-actions">
        <AppButton type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</AppButton>
        <AppButton variant="ghost" onClick={onCancel} disabled={saving}>Cancel</AppButton>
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
            {categories[incident.category]} · Priority {priorities[incident.priority].toLowerCase()} ·{' '}
            <time dateTime={incident.createdAt}>{dateFormat.format(new Date(incident.createdAt))}</time>
          </p>
        </div>
        <label className="app-form-group">
          <span className="app-form-label">Status</span>
          <select
            aria-label={`Status de ${incident.title}`}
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
    setConfirmation('Incident reported.');
  }

  function replaceIncident(updated) {
    setIncidents((current) => current.map((incident) => (incident.id === updated.id ? updated : incident)));
    setConfirmation(`Status of “ ${updated.title} ” updated.`);
  }

  return (
    <div className="incidents-page page-fade">
      <PageHeader
        title="Incidents"
        action={incidents && !showForm && (
          <AppButton icon="+" onClick={() => {
            setConfirmation('');
            setShowForm(true);
          }}>Report an incident</AppButton>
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
          }}>Try again</AppButton>
        </div>
      ) : incidents === null ? (
        <LoadingState message="Loading incidents…" />
      ) : (
        <div className="incident-list">
          {incidents.length === 0 && <p className="incident-panel">No incidents reported.</p>}
          {incidents.map((incident) => (
            <IncidentCard key={incident.id} incident={incident} onUpdated={replaceIncident} />
          ))}
        </div>
      )}
    </div>
  );
}
