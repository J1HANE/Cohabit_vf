import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../../services/api';
import { IconMessage, IconChevronRight } from '../app/MarketplaceIcons';

export default function ContactHousehold({ listing, userId }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const isResponsible = Number(userId) === Number(listing.administratorId);

  async function contact() {
    if (opening || isResponsible) return;
    setOpening(true);
    setError('');
    try {
      const response = await apiFetch(`/api/conversations/households/${listing.householdId}`, { method: 'POST' });
      if (!response.ok) throw new Error();
      const { id } = await response.json();
      navigate(`/messages/${id}`);
    } catch {
      setError('Could not open the conversation. Check that the listing is still available.');
      setOpening(false);
    }
  }

  if (isResponsible) return null;
  return (
    <div className="listing-contact-action">
      <button type="button" className="app-btn app-btn-primary app-btn-md listing-contact-button"
        aria-label={`Contact ${listing.administratorName}, household manager ${listing.name}`}
        disabled={opening} onClick={contact}>
        <IconMessage size={19} /><span>{opening ? 'Opening…' : 'Contact the household manager'}</span><IconChevronRight size={18} />
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
