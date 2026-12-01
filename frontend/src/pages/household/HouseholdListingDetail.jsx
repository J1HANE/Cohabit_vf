import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../services/api';
import { LISTINGS_URL } from './ListingPhoto';
import ListingsHeader from './ListingsHeader';
import ListingGallery from './ListingGallery';
import { IconEdit, IconMessage } from '../app/MarketplaceIcons';
import ContactHousehold from './ContactHousehold';
import './HouseholdListings.css';

const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'MAD' });

export default function HouseholdListingDetail() {
  const { id } = useParams();
  const { user, loading } = useAuth();
  const [result, setResult] = useState(null);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    apiFetch(`${LISTINGS_URL}/${id}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          if (!controller.signal.aborted) setResult({ id, error: response.status === 404
            ? 'This listing is unavailable or has been removed.' : 'Could not load this household.' });
          return;
        }
        const listing = await response.json();
        if (!controller.signal.aborted) setResult({ id, listing });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ id, error: 'Could not connect to the server.' });
      });
    return () => controller.abort();
  }, [id, userId]);

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  const current = result?.id === id ? result : null;
  const listing = current?.listing;

  return (
    <main className="household-listings listing-detail-page">
      <ListingsHeader detail />
      {!current && <p role="status">Loading household…</p>}
      {current?.error && <p role="alert">{current.error}</p>}
      {listing && (
        <article className="listing-detail">
          <header className="listings-heading listing-detail-heading">
            <div>
              <p className="listing-location"><span aria-hidden="true" className="listing-location-dot" />{listing.location}</p>
              <h1>{listing.name}</h1>
              <p className="listing-heading-meta">{listing.bedrooms} {listing.bedrooms === 1 ? 'bedroom' : 'bedrooms'}<span>·</span>Shared home in {listing.location}</p>
            </div>
            <div className="listing-heading-rent"><strong>{money.format(listing.monthlyRent)}</strong><span>monthly rent</span></div>
          </header>
          <div className="listing-detail-layout">
            <div>
              <ListingGallery key={id} listing={listing} />
              <section className="listing-description">
                <h2>About this household</h2>
                <p>{listing.description || 'The household manager has not added a description yet.'}</p>
              </section>
            </div>
            <aside className="listing-detail-info" aria-label="Household information">
              <div className="listing-owner">
                <span className="listing-owner-avatar" aria-hidden="true">{listing.administratorName?.slice(0, 1).toUpperCase()}</span>
                <div><span>Your contact</span><h2>{listing.administratorName}</h2><p>Household manager</p></div>
              </div>
              <dl>
                <div><dt>Location</dt><dd>{listing.location}</dd></div>
                <div><dt>Bedrooms</dt><dd>{listing.bedrooms}</dd></div>
              </dl>
              {(listing.contactEmail || listing.contactPhone) && (
                <div className="listing-contact">
                  {listing.contactEmail && <a href={`mailto:${listing.contactEmail}`}><IconMessage size={17} />{listing.contactEmail}</a>}
                  {listing.contactPhone && <a href={`tel:${listing.contactPhone.replace(/[^+0-9]/g, '')}`}>{listing.contactPhone}</a>}
                </div>
              )}
              <ContactHousehold listing={listing} userId={userId} />
              {Number(userId) === Number(listing.administratorId) && (
                <Link className="app-btn app-btn-ghost app-btn-md listing-contact-button" to="/household/settings"><IconEdit size={18} />Edit my listing</Link>
              )}
            </aside>
          </div>
        </article>
      )}
    </main>
  );
}
