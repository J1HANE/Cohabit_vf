import { apiFetch } from './api';

async function request(path, options, errorMessage) {
  const response = await apiFetch(`/api/incidents${path}`, options).catch(() => {
    throw new Error(errorMessage);
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || errorMessage);
  }
  return response.json();
}

export const incidentService = {
  list: (signal) => request('', { signal }, 'Impossible de charger les incidents.'),
  create: (incident) => request('', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(incident),
  }, 'Impossible de déclarer l’incident.'),
  updateStatus: (id, status) => request(`/${id}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  }, 'Impossible de modifier le statut.'),
};
