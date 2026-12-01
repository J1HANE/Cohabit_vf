import { useRef, useState } from 'react';
import ListingPhoto from './ListingPhoto';
import { IconCamera, IconChevronLeft, IconChevronRight, IconClose } from '../app/MarketplaceIcons';

export default function ListingGallery({ listing }) {
  const [selected, setSelected] = useState(0);
  const dialog = useRef(null);
  const photos = listing.photoIds;
  function next(direction) {
    setSelected((index) => (index + direction + photos.length) % photos.length);
  }
  if (!photos.length) return <div className="listing-gallery-empty"><IconCamera size={32} /><p>No photos available</p></div>;

  return (
    <section className="listing-detail-gallery" aria-label="Household photos">
      <div className="listing-main-photo">
        <button type="button" className="listing-photo-open" onClick={() => dialog.current.showModal()}
          aria-label={`Enlarge photo ${selected + 1} of ${listing.name}`}>
          <ListingPhoto key={photos[selected]} photo={photos[selected]} alt={`${listing.name}, photo ${selected + 1}`} />
        </button>
        <span className="listing-photo-count"><IconCamera size={16} />{selected + 1} / {photos.length}</span>
        <button type="button" className="listing-view-photos" onClick={() => dialog.current.showModal()}>
          <IconCamera size={17} />View photos
        </button>
      </div>
      {photos.length > 1 && (
        <div className="listing-thumbnails" aria-label="Choose a photo">
          {photos.map((photo, index) => (
            <button type="button" key={photo} aria-label={`Show photo ${index + 1}`}
              aria-pressed={selected === index} onClick={() => setSelected(index)}>
              <ListingPhoto photo={photo} alt={`Preview ${index + 1}`} />
            </button>
          ))}
        </div>
      )}
      <dialog ref={dialog} className="listing-lightbox" aria-label={`Photos of ${listing.name}`}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current.close(); }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') { event.preventDefault(); next(1); }
          if (event.key === 'ArrowLeft') { event.preventDefault(); next(-1); }
        }}>
        <div className="listing-lightbox-toolbar">
          <span>{listing.name} · {selected + 1} / {photos.length}</span>
          <button type="button" aria-label="Close photos" autoFocus onClick={() => dialog.current.close()}><IconClose size={24} /></button>
        </div>
        <div className="listing-lightbox-content">
          <button type="button" aria-label="Previous photo" disabled={photos.length < 2} onClick={() => next(-1)}><IconChevronLeft size={28} /></button>
          <div className="listing-lightbox-image"><ListingPhoto key={photos[selected]} photo={photos[selected]} alt={`${listing.name}, photo ${selected + 1}`} /></div>
          <button type="button" aria-label="Next photo" disabled={photos.length < 2} onClick={() => next(1)}><IconChevronRight size={28} /></button>
        </div>
      </dialog>
    </section>
  );
}
