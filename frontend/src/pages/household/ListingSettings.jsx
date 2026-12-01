import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppButton } from '../../components/shared/SharedComponents';
import { apiFetch } from '../../services/api';
import ListingPhoto, { LISTINGS_URL } from './ListingPhoto';
import './HouseholdListings.css';

const SETTINGS_URL = `${LISTINGS_URL}/mine`;
const fields = [
  { key: 'location', label: 'City and neighborhood', maxLength: 160, placeholder: 'e.g. Casablanca, Maarif' },
  { key: 'monthlyRent', label: 'Monthly rent (MAD)', type: 'number', min: '0.01', max: '99999999.99', step: '0.01' },
  { key: 'bedrooms', label: 'Number of bedrooms', type: 'number', min: '1', max: '2147483647', step: '1' },
  { key: 'contactEmail', label: 'Contact email', type: 'email', maxLength: 254 },
  { key: 'contactPhone', label: 'Contact phone number', type: 'tel', maxLength: 32 },
];

export default function ListingSettings() {
  const [form, setForm] = useState(null);
  const [newPhotos, setNewPhotos] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch(SETTINGS_URL, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) {
          setForm({
            ...data,
            photoIds: data.photoIds || [],
            published: Boolean(data.published),
            hideContact: Boolean(data.hideContact),
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load the listing settings.');
      });
    return () => controller.abort();
  }, []);

  function addPhotos(event) {
    const files = Array.from(event.target.files);
    event.target.value = '';
    setError('');
    setMessage('');
    const currentPhotoCount = (form?.photoIds?.length || 0) + newPhotos.length;
    if (files.length + currentPhotoCount > 5) {
      setError('You can add up to five photos in total.');
      return;
    }
    if (files.some((file) => file.size > 2 * 1024 * 1024 || !['image/jpeg', 'image/png'].includes(file.type))) {
      setError('Choose JPEG or PNG files up to 2 MB each.');
      return;
    }
    setNewPhotos((previous) => [...previous, ...files.map((file) => ({ file, key: crypto.randomUUID() }))]);
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (form.published) {
      if (!form.location?.trim() || !form.monthlyRent || !form.bedrooms) {
        setError('Enter the location, rent and number of bedrooms to publish the listing.');
        return;
      }
    }

    setSaving(true);
    const payload = new FormData();
    payload.append('details', new Blob([JSON.stringify({
      location: form.location?.trim() || null,
      monthlyRent: form.monthlyRent && !isNaN(Number(form.monthlyRent)) ? Number(form.monthlyRent) : null,
      bedrooms: form.bedrooms && !isNaN(Number(form.bedrooms)) ? Number(form.bedrooms) : null,
      contactEmail: form.contactEmail?.trim() || null,
      contactPhone: form.contactPhone?.trim() || null,
      description: form.description?.trim() || null,
      published: Boolean(form.published),
      hideContact: Boolean(form.hideContact),
      photoIds: form.photoIds || [],
    })], { type: 'application/json' }));
    newPhotos.forEach(({ file }) => payload.append('photos', file));

    try {
      const response = await apiFetch(SETTINGS_URL, { method: 'PUT', body: payload });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Check the listing fields and photos.');
      setForm({
        ...data,
        photoIds: data.photoIds || [],
        published: Boolean(data.published),
        hideContact: Boolean(data.hideContact),
      });
      setNewPhotos([]);
      setMessage(data.published ? '✓ Listing published successfully!' : '✓ Listing saved as a draft!');
      setTimeout(() => setMessage(''), 4000);
    } catch (err) {
      setError(err.message || 'Something went wrong while saving.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="app-card hs-card listing-settings" aria-labelledby="listing-settings-title">
      <div className="listing-settings-heading">
        <h3 id="listing-settings-title" className="profile-section-title">Household listing</h3>
        <Link to="/household/search">Browse listings</Link>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="listing-success" role="status">{message}</p>}
      {!form && !error && <p role="status">Loading…</p>}
      {form && (
        <form onSubmit={save} className="app-form">
          <fieldset disabled={saving} className="listing-fields">
            <div className="listing-field-grid">
              {fields.map(({ key, label, type = 'text', ...attributes }) => (
                <label className="app-form-group" key={key}>
                  <span className="app-form-label">{label}</span>
                  <input className="app-form-input" type={type} value={form[key] ?? ''} {...attributes}
                    onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
                </label>
              ))}
            </div>
            <label className="app-form-group">
              <span className="app-form-label">About this household</span>
              <textarea className="app-form-textarea" rows={6} maxLength={5000}
                placeholder="Describe the home, shared spaces, amenities and life in the household…"
                value={form.description || ''}
                onChange={(event) => setForm({ ...form, description: event.target.value })} />
              <span>This description appears on the household details page.</span>
            </label>
            {form.published && (
              <Link to={`/household/search/${form.householdId}`}>View household details</Link>
            )}
            <p>Interested roommates can contact you through Cohabit messages.</p>
            <label className="listing-publish">
              <input type="checkbox" checked={form.hideContact}
                onChange={(event) => setForm({ ...form, hideContact: event.target.checked })} />
              Hide my email and phone number on the listing
            </label>
            <label className="app-form-group">
              <span className="app-form-label">Household photos</span>
              <input className="app-form-input" type="file" accept="image/jpeg,image/png" multiple onChange={addPhotos} />
              <span>Up to five JPEG or PNG photos, 2 MB each. The first photo is the cover image.</span>
            </label>
            <div className="listing-previews">
              {(form.photoIds || []).map((id, index) => (
                <div key={id} className="listing-preview">
                  <ListingPhoto photo={id} alt={`Photo ${index + 1} of the household`} />
                  <AppButton size="sm" variant="ghost" onClick={() => setForm({
                    ...form, photoIds: (form.photoIds || []).filter((photoId) => photoId !== id),
                  })}>Remove</AppButton>
                </div>
              ))}
              {newPhotos.map(({ file, key }) => (
                <div key={key} className="listing-preview">
                  <ListingPhoto photo={file} alt={file.name} />
                  <AppButton size="sm" variant="ghost" onClick={() => setNewPhotos(
                    newPhotos.filter((photo) => photo.key !== key)
                  )}>Remove</AppButton>
                </div>
              ))}
            </div>
            <label className="listing-publish">
              <input type="checkbox" checked={Boolean(form.published)}
                onChange={(event) => setForm({ ...form, published: event.target.checked })} />
              Look for roommates and publish the listing
            </label>
            {error && <p className="form-error" role="alert" style={{ marginTop: '0.5rem', marginBottom: '0.5rem' }}>{error}</p>}
            {message && <p className="listing-success" role="status" style={{ marginTop: '0.5rem', marginBottom: '0.5rem' }}>{message}</p>}
            <AppButton type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save listing'}
            </AppButton>
          </fieldset>
        </form>
      )}
    </section>
  );
}
