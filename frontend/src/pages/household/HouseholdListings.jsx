import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../services/api';
import ListingPhoto, { LISTINGS_URL } from './ListingPhoto';
import ContactHousehold from './ContactHousehold';
import ListingsHeader from './ListingsHeader';
import { IconSearch } from '../app/MarketplaceIcons';
import './HouseholdListings.css';

const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'MAD' });

function ListingCard({ listing, userId }) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const photoId = listing.photoIds[photoIndex];
  return (
    <article className="listing-card">
      <div className="listing-gallery">
        <ListingPhoto key={photoId} photo={photoId} alt={`${listing.name}, photo ${photoIndex + 1}`} lazy />
        {listing.photoIds.length > 1 && (
          <div className="listing-gallery-controls">
            <button type="button" aria-label="Previous photo" disabled={photoIndex === 0}
              onClick={() => setPhotoIndex(photoIndex - 1)}>‹</button>
            <span aria-live="polite">{photoIndex + 1} / {listing.photoIds.length}</span>
            <button type="button" aria-label="Next photo" disabled={photoIndex === listing.photoIds.length - 1}
              onClick={() => setPhotoIndex(photoIndex + 1)}>›</button>
          </div>
        )}
      </div>
      <div className="listing-card-body">
        <p className="listing-location">{listing.location}</p>
        <h2><Link className="listing-details-link" to={`/household/search/${listing.householdId}`}>{listing.name}</Link></h2>
        <div className="listing-facts">
          <span><strong>{money.format(listing.monthlyRent)}</strong> / month</span>
          <span>{listing.bedrooms} {listing.bedrooms === 1 ? 'bedroom' : 'bedrooms'}</span>
        </div>
        <div className="listing-contact">
          <p>Household contact <strong>{listing.administratorName}</strong></p>
          {listing.contactEmail && <a href={`mailto:${listing.contactEmail}`}>{listing.contactEmail}</a>}
          {listing.contactPhone && <a href={`tel:${listing.contactPhone.replace(/[^+0-9]/g, '')}`}>{listing.contactPhone}</a>}
        </div>
        <ContactHousehold listing={listing} userId={userId} />
      </div>
    </article>
  );
}

export default function HouseholdListings() {
  const { user, loading } = useAuth();
  const [result, setResult] = useState(null);
  const [query, setQuery] = useState('');
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    apiFetch(LISTINGS_URL, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const listings = await response.json();
        if (!controller.signal.aborted) setResult({ listings });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ error: true });
      });
    return () => controller.abort();
  }, [userId]);

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const term = query.trim().toLocaleLowerCase('en-GB');
  const listings = result?.listings?.filter((listing) =>
    `${listing.name} ${listing.location}`.toLocaleLowerCase('en-GB').includes(term)
  );

  return (
    <main className="household-listings">
      <ListingsHeader />
      <header className="listings-heading">
        <h1>Your next <span>home.</span></h1>
        <p>Discover households looking for new roommates and contact them directly.</p>
      </header>
      <label className="app-form-group listings-search">
        <span className="app-form-label">City, neighborhood or household name</span>
        <div className="listings-search-field"><IconSearch size={21} /><input className="app-form-input" type="search" value={query}
          onChange={(event) => setQuery(event.target.value)} placeholder="Search by city, neighborhood or household…" /></div>
      </label>
      {!result && <p role="status">Loading listings…</p>}
      {result?.error && <p role="alert">Could not load listings. Refresh the page to try again.</p>}
      {listings?.length === 0 && <p role="status">{term ? 'No listings match your search.' : 'No households are looking for roommates right now.'}</p>}
      <div className="listings-grid">
        {listings?.map((listing) => <ListingCard key={listing.householdId} listing={listing} userId={userId} />)}
      </div>
    </main>
  );
}
