import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader, AppButton, Modal, EmptyState, HouseholdMemberAvatar } from '../../components/shared/SharedComponents';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { apiFetch } from '../../services/api';
import MarketplacePhoto from './MarketplacePhoto';
import {
  IconSearch,
  IconPlus,
  IconGrid,
  IconFurniture,
  IconAppliances,
  IconClothing,
  IconBooks,
  IconElectronics,
  IconOther,
  IconTag,
  IconLock,
  IconHandshake,
  IconUpload,
  IconCamera,
  IconMessage,
  IconEdit,
  IconClock,
  IconCheck,
  IconTrash,
  IconClose,
  IconChevronLeft,
  IconChevronRight,
  IconShoppingBag,
  IconFilter,
  IconReset,
} from './MarketplaceIcons';
import './Marketplace.css';

const CATEGORIES = [
  { key: 'ALL', label: 'All items', Icon: IconGrid },
  { key: 'FURNITURE', label: 'Furniture & decor', Icon: IconFurniture },
  { key: 'APPLIANCES', label: 'Appliances', Icon: IconAppliances },
  { key: 'CLOTHING', label: 'Clothing & fashion', Icon: IconClothing },
  { key: 'BOOKS_HOBBIES', label: 'Books & hobbies', Icon: IconBooks },
  { key: 'ELECTRONICS', label: 'High-Tech', Icon: IconElectronics },
  { key: 'OTHER', label: 'Other', Icon: IconOther },
];

const CATEGORY_ICONS = {
  FURNITURE: IconFurniture,
  APPLIANCES: IconAppliances,
  CLOTHING: IconClothing,
  BOOKS_HOBBIES: IconBooks,
  ELECTRONICS: IconElectronics,
  OTHER: IconOther,
};

const CONDITIONS = [
  { key: 'ALL', label: 'All conditions' },
  { key: 'NEW', label: 'New' },
  { key: 'LIKE_NEW', label: 'Like new' },
  { key: 'VERY_GOOD', label: 'Very good' },
  { key: 'GOOD', label: 'Good' },
  { key: 'FAIR', label: 'Fair' },
];

const CONDITION_LABELS = {
  NEW: 'New',
  LIKE_NEW: 'Like new',
  VERY_GOOD: 'Very good',
  GOOD: 'Good',
  FAIR: 'Fair',
};

const CATEGORY_LABELS = {
  FURNITURE: 'Furniture & decor',
  APPLIANCES: 'Appliances',
  CLOTHING: 'Clothing & fashion',
  BOOKS_HOBBIES: 'Books & hobbies',
  ELECTRONICS: 'High-Tech',
  OTHER: 'Other',
};

const STATUS_LABELS = {
  AVAILABLE: 'Available',
  RESERVED: 'Reserved',
  SOLD: 'Sold',
};

export default function Marketplace() {
  const { user } = useAuth();
  const { household } = useHousehold();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const detailId = searchParams.get('article');
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'mine'
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedCondition, setSelectedCondition] = useState('ALL');
  const [selectedPriceType, setSelectedPriceType] = useState('ALL');
  const [maxPrice, setMaxPrice] = useState('');

  // Detail Modal
  const [detail, setDetail] = useState(null);
  const [detailFailure, setDetailFailure] = useState(null);
  const detailItem = detail && String(detail.id) === detailId ? detail : null;
  const detailError = detailFailure?.id === detailId ? detailFailure.message : '';
  const [detailPhotoIndex, setDetailPhotoIndex] = useState(0);
  const [contacting, setContacting] = useState(false);
  const [contactError, setContactError] = useState('');

  // Create / Edit Modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    priceType: 'FIXED',
    category: 'FURNITURE',
    itemSize: '',
    itemCondition: 'GOOD',
    status: 'AVAILABLE',
  });
  const [existingPhotoIds, setExistingPhotoIds] = useState([]);
  const [newPhotos, setNewPhotos] = useState([]);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (activeTab === 'mine') {
        const res = await apiFetch('/api/marketplace/mine');
        if (!res.ok) throw new Error('Could not load your items.');
        setItems(await res.json());
      } else {
        const queryParams = new URLSearchParams();
        if (selectedCategory !== 'ALL') queryParams.set('category', selectedCategory);
        if (selectedCondition !== 'ALL') queryParams.set('condition', selectedCondition);
        if (selectedPriceType !== 'ALL') queryParams.set('priceType', selectedPriceType);
        if (search.trim()) queryParams.set('search', search.trim());
        if (maxPrice && !isNaN(Number(maxPrice))) queryParams.set('maxPrice', maxPrice);

        const res = await apiFetch(`/api/marketplace?${queryParams.toString()}`);
        if (!res.ok) throw new Error('Could not load marketplace items.');
        setItems(await res.json());
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedCategory, selectedCondition, selectedPriceType, search, maxPrice]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(detailId || '')) return;
    const controller = new AbortController();
    apiFetch(`/api/marketplace/${detailId}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('This listing is unavailable.');
        return response.json();
      })
      .then((item) => {
        if (controller.signal.aborted) return;
        setDetail(item);
        setDetailPhotoIndex(0);
        setDetailFailure(null);
        setContactError('');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDetailFailure({ id: detailId, message: 'Could not open this listing.' });
        }
      });
    return () => controller.abort();
  }, [detailId]);

  function closeDetails() {
    setDetail(null);
    setDetailFailure(null);
    setSearchParams((params) => {
      const next = new URLSearchParams(params);
      next.delete('article');
      return next;
    }, { replace: true });
  }

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      title: '',
      description: '',
      price: '',
      priceType: 'FIXED',
      category: 'FURNITURE',
      itemSize: '',
      itemCondition: 'GOOD',
      status: 'AVAILABLE',
    });
    setExistingPhotoIds([]);
    setNewPhotos([]);
    setFormError('');
    setShowFormModal(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      title: item.title || '',
      description: item.description || '',
      price: item.price ? item.price.toString() : '',
      priceType: item.priceType || 'FIXED',
      category: item.category || 'FURNITURE',
      itemSize: item.itemSize || '',
      itemCondition: item.itemCondition || 'GOOD',
      status: item.status || 'AVAILABLE',
    });
    setExistingPhotoIds(item.photoIds || []);
    setNewPhotos([]);
    setFormError('');
    closeDetails();
    setShowFormModal(true);
  };

  const handleFilesUpload = (files) => {
    setFormError('');
    if (!files || files.length === 0) return;

    const currentCount = existingPhotoIds.length + newPhotos.length;
    if (currentCount + files.length > 5) {
      setFormError('You can add up to five photos.');
      return;
    }

    const invalid = files.some(
      (f) => f.size > 2 * 1024 * 1024 || !['image/jpeg', 'image/png'].includes(f.type)
    );
    if (invalid) {
      setFormError('Choose JPEG or PNG files up to 2 MB each.');
      return;
    }

    setNewPhotos((prev) => [...prev, ...files.map((file) => ({ file, key: crypto.randomUUID() }))]);
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.title.trim()) {
      setFormError('Item title is required.');
      return;
    }
    const priceNum = parseFloat(formData.price);
    if (isNaN(priceNum) || priceNum <= 0) {
      setFormError('Enter a valid price greater than zero.');
      return;
    }

    setFormSaving(true);
    const payload = new FormData();
    payload.append(
      'details',
      new Blob(
        [
          JSON.stringify({
            title: formData.title.trim(),
            description: formData.description?.trim() || null,
            price: priceNum,
            priceType: formData.priceType,
            category: formData.category,
            itemSize: formData.itemSize?.trim() || null,
            itemCondition: formData.itemCondition,
            status: formData.status,
            photoIds: existingPhotoIds,
          }),
        ],
        { type: 'application/json' }
      )
    );

    newPhotos.forEach(({ file }) => payload.append('photos', file));

    try {
      const url = editingItem ? `/api/marketplace/${editingItem.id}` : '/api/marketplace';
      const method = editingItem ? 'PUT' : 'POST';
      const res = await apiFetch(url, { method, body: payload });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save the item.');

      setShowFormModal(false);
      await loadItems();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setFormSaving(false);
    }
  };

  const handleStatusChange = async (itemId, newStatus) => {
    try {
      const res = await apiFetch(`/api/marketplace/${itemId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Could not update the status.');
      const updated = await res.json();
      if (detailItem && detailItem.id === itemId) {
        setDetail(updated);
      }
      await loadItems();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!window.confirm('Are you sure you want to delete this item?')) return;
    try {
      const res = await apiFetch(`/api/marketplace/${itemId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete this item.');
      closeDetails();
      await loadItems();
    } catch (err) {
      alert(err.message);
    }
  };

  // Open chat with seller
  const handleContactSeller = async (item) => {
    setContacting(true);
    setContactError('');
    try {
      const res = await apiFetch(`/api/conversations/marketplace/${item.id}`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not open the conversation with the seller.');
      navigate(`/messages/${data.id}?article=${item.id}`);
    } catch (err) {
      setContactError(err.message);
      setContacting(false);
    }
  };

  const isOwner = (item) => {
    if (!user || !item) return false;
    return Number(item.sellerId) === Number(user.id);
  };

  const totalPhotosCount = existingPhotoIds.length + newPhotos.length;
  const hasActiveFilters = search || selectedCategory !== 'ALL' || selectedCondition !== 'ALL' || selectedPriceType !== 'ALL' || maxPrice;

  return (
    <div className="marketplace-page page-fade">
      <PageHeader
        title="Marketplace"
        subtitle="Buy and sell furniture, clothing and everyday items with fellow roommates."
        action={
          <AppButton variant="primary" size="md" icon={<IconPlus size={16} />} onClick={openCreateModal}>
            Vendre un article
          </AppButton>
        }
      />

      {/* Tabs */}
      <div className="marketplace-tabs">
        <button
          type="button"
          className={`marketplace-tab${activeTab === 'browse' ? ' active' : ''}`}
          onClick={() => setActiveTab('browse')}
        >
          <IconShoppingBag size={18} />
          <span>Browse items</span>
        </button>
        <button
          type="button"
          className={`marketplace-tab${activeTab === 'mine' ? ' active' : ''}`}
          onClick={() => setActiveTab('mine')}
        >
          <IconTag size={18} />
          <span>My items & sales</span>
        </button>
      </div>

      {activeTab === 'browse' && (
        <>
          {/* Categories Bar */}
          <div className="marketplace-categories-scroll">
            {CATEGORIES.map(({ key, label, Icon }) => {
              const isActive = selectedCategory === key;
              return (
                <button
                  key={key}
                  type="button"
                  className={`category-chip${isActive ? ' active' : ''}`}
                  onClick={() => setSelectedCategory(key)}
                >
                  <Icon size={16} className="category-chip-icon" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Secondary Filters */}
          <div className="marketplace-filters-panel">
            <div className="mp-search-container">
              <IconSearch size={16} className="mp-search-icon" />
              <input
                type="search"
                className="mp-search-input"
                placeholder="Search by title, furniture or roommate…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button type="button" className="mp-search-clear" onClick={() => setSearch('')}>
                  <IconClose size={12} />
                </button>
              )}
            </div>

            <select
              className="mp-filter-select"
              value={selectedCondition}
              onChange={(e) => setSelectedCondition(e.target.value)}
            >
              {CONDITIONS.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>

            <select
              className="mp-filter-select"
              value={selectedPriceType}
              onChange={(e) => setSelectedPriceType(e.target.value)}
            >
              <option value="ALL">All price types</option>
              <option value="FIXED">Fixed price</option>
              <option value="NEGOTIABLE">Negotiable price</option>
            </select>

            <div className="mp-price-input-wrapper">
              <input
                type="number"
                min="0"
                className="mp-price-input"
                placeholder="Max price"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
              <span className="mp-price-currency">MAD</span>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                className="mp-reset-btn"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('ALL');
                  setSelectedCondition('ALL');
                  setSelectedPriceType('ALL');
                  setMaxPrice('');
                }}
              >
                <IconReset size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}

      {/* Grid of items */}
      {loading ? (
        <div className="mp-loading-box">
          <div className="mp-spinner" />
          <p>Loading marketplace items...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="mp-empty-container">
          <div className="mp-empty-icon-wrap">
            <IconShoppingBag size={42} />
          </div>
          <h3 className="mp-empty-title">
            {activeTab === 'mine' ? 'You have not listed any items yet' : 'No items found'}
          </h3>
          <p className="mp-empty-desc">
            {activeTab === 'mine'
              ? 'Give your items a second life by publishing your first listing.'
              : 'Try adjusting your search or be the first to list an item.'}
          </p>
          <AppButton variant="primary" size="md" icon={<IconPlus size={16} />} onClick={openCreateModal}>
            List an item
          </AppButton>
        </div>
      ) : (
        <div className="marketplace-grid">
          {items.map((item) => {
            const coverPhotoId = item.photoIds && item.photoIds.length > 0 ? item.photoIds[0] : null;
            const CategoryIcon = CATEGORY_ICONS[item.category] || IconOther;

            return (
              <article
                key={item.id}
                className="marketplace-card"
                onClick={() => {
                  setDetail(item);
                  setDetailPhotoIndex(0);
                  setContactError('');
                  setSearchParams((params) => {
                    const next = new URLSearchParams(params);
                    next.set('article', item.id);
                    return next;
                  }, { replace: true });
                }}
              >
                <div className="mp-card-media">
                  <MarketplacePhoto photoId={coverPhotoId} alt={item.title} />

                  {item.status !== 'AVAILABLE' && (
                    <span className={`mp-status-tag mp-status-${item.status}`}>
                      {STATUS_LABELS[item.status] || item.status}
                    </span>
                  )}

                  <div className="mp-price-tag">
                    <span className="mp-price-amount">{Number(item.price).toFixed(0)} <small>MAD</small></span>
                    {item.priceType === 'NEGOTIABLE' ? (
                      <span className="mp-price-type mp-price-negotiable">
                        <IconHandshake size={11} /> Negotiable
                      </span>
                    ) : (
                      <span className="mp-price-type mp-price-fixed">
                        <IconLock size={10} /> Fixe
                      </span>
                    )}
                  </div>
                </div>

                <div className="mp-card-body">
                  <div className="mp-card-header">
                    <span className="mp-pill mp-pill-category">
                      <CategoryIcon size={12} className="mp-pill-icon" />
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                    <span className="mp-pill mp-pill-condition">
                      {CONDITION_LABELS[item.itemCondition] || item.itemCondition}
                    </span>
                    {item.itemSize && (
                      <span className="mp-pill mp-pill-size">{item.itemSize}</span>
                    )}
                  </div>

                  <h3 className="mp-card-title">{item.title}</h3>
                  {item.description && <p className="mp-card-desc">{item.description}</p>}

                  <div className="mp-card-footer">
                    <div className="mp-card-seller">
                      <HouseholdMemberAvatar
                        member={{ name: item.sellerName, color: item.sellerColor }}
                        size="xs"
                      />
                      <span className="mp-card-seller-name">
                        {item.sellerName}{item.householdName ? ` • ${item.householdName}` : ''}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Item Detail Modal */}
      <Modal
        isOpen={Boolean(detailId)}
        onClose={closeDetails}
        title={detailItem?.title || 'Item details'}
      >
        {(detailError || (detailId && !/^[1-9]\d*$/.test(detailId))) && (
          <p className="form-error" role="alert">{detailError || 'This listing is unavailable.'}</p>
        )}
        {!detailItem && !detailError && /^[1-9]\d*$/.test(detailId || '') && (
          <p role="status">Loading listing…</p>
        )}
        {detailItem && (
          <div className="mp-detail-content">
            {/* Gallery */}
            <div className="mp-gallery">
              <MarketplacePhoto
                key={detailItem.photoIds?.[detailPhotoIndex] || 'no-photo'}
                photoId={detailItem.photoIds?.[detailPhotoIndex]}
                alt={detailItem.title}
                lazy={false}
              />
              {detailItem.photoIds?.length > 1 && (
                <>
                  <button
                    type="button"
                    className="mp-gallery-nav-btn mp-gallery-prev"
                    disabled={detailPhotoIndex === 0}
                    onClick={() => setDetailPhotoIndex(detailPhotoIndex - 1)}
                    aria-label="Previous photo"
                  >
                    <IconChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    className="mp-gallery-nav-btn mp-gallery-next"
                    disabled={detailPhotoIndex === detailItem.photoIds.length - 1}
                    onClick={() => setDetailPhotoIndex(detailPhotoIndex + 1)}
                    aria-label="Next photo"
                  >
                    <IconChevronRight size={20} />
                  </button>
                  <div className="mp-gallery-counter">
                    {detailPhotoIndex + 1} / {detailItem.photoIds.length}
                  </div>
                </>
              )}
            </div>

            {/* Thumbnail Strip */}
            {detailItem.photoIds?.length > 1 && (
              <div className="mp-detail-thumbs">
                {detailItem.photoIds.map((pId, idx) => (
                  <button
                    key={pId}
                    type="button"
                    className={`mp-detail-thumb-btn${idx === detailPhotoIndex ? ' active' : ''}`}
                    onClick={() => setDetailPhotoIndex(idx)}
                  >
                    <MarketplacePhoto photoId={pId} alt="Miniature" lazy={false} />
                  </button>
                ))}
              </div>
            )}

            <div className="mp-detail-header">
              <div>
                <h2 className="mp-detail-title">{detailItem.title}</h2>
                <div style={{ marginTop: '0.4rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <span className={`mp-status-tag mp-status-${detailItem.status}`} style={{ position: 'static' }}>
                    {STATUS_LABELS[detailItem.status] || detailItem.status}
                  </span>
                </div>
              </div>
              <div className="mp-detail-price-box">
                <span className="mp-detail-price">{Number(detailItem.price).toFixed(0)} <small>MAD</small></span>
                <span className="mp-detail-price-type">
                  {detailItem.priceType === 'NEGOTIABLE' ? (
                    <>
                      <IconHandshake size={13} /> Negotiable price
                    </>
                  ) : (
                    <>
                      <IconLock size={12} /> Fixed price
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Specs / Tags */}
            <div className="mp-detail-specs">
              <div className="mp-spec-item">
                <span className="mp-spec-label">Category</span>
                <strong className="mp-spec-val">{CATEGORY_LABELS[detailItem.category] || detailItem.category}</strong>
              </div>
              <div className="mp-spec-item">
                <span className="mp-spec-label">Condition</span>
                <strong className="mp-spec-val">{CONDITION_LABELS[detailItem.itemCondition] || detailItem.itemCondition}</strong>
              </div>
              {detailItem.itemSize && (
                <div className="mp-spec-item">
                  <span className="mp-spec-label">Size / dimensions</span>
                  <strong className="mp-spec-val">{detailItem.itemSize}</strong>
                </div>
              )}
            </div>

            {/* Description */}
            {detailItem.description && (
              <div className="mp-detail-desc-card">
                <span className="mp-desc-label">Seller’s description</span>
                <p className="mp-detail-desc">{detailItem.description}</p>
              </div>
            )}

            {/* Seller info */}
            <div className="mp-detail-seller-card">
              <HouseholdMemberAvatar
                member={{ name: detailItem.sellerName, color: detailItem.sellerColor }}
                size="md"
              />
              <div className="mp-detail-seller-info">
                <div className="mp-detail-seller-name">{detailItem.sellerName}</div>
                <div className="mp-detail-seller-household">
                  Household : {detailItem.householdName || 'Roommate'}
                </div>
              </div>
            </div>

            {contactError && <p className="form-error" role="alert">{contactError}</p>}

            {/* Actions */}
            <div className="mp-detail-actions">
              {isOwner(detailItem) ? (
                <>
                  <AppButton variant="ghost" size="md" icon={<IconEdit size={16} />} onClick={() => openEditModal(detailItem)}>
                    Edit
                  </AppButton>
                  {detailItem.status === 'AVAILABLE' && (
                    <AppButton variant="warning" size="md" icon={<IconClock size={16} />} onClick={() => handleStatusChange(detailItem.id, 'RESERVED')}>
                      Mark as reserved
                    </AppButton>
                  )}
                  {detailItem.status === 'RESERVED' && (
                    <AppButton variant="accent" size="md" icon={<IconCheck size={16} />} onClick={() => handleStatusChange(detailItem.id, 'AVAILABLE')}>
                      Mark as available
                    </AppButton>
                  )}
                  {detailItem.status !== 'SOLD' && (
                    <AppButton variant="primary" size="md" icon={<IconTag size={16} />} onClick={() => handleStatusChange(detailItem.id, 'SOLD')}>
                      Mark as sold
                    </AppButton>
                  )}
                  <AppButton variant="danger" size="md" icon={<IconTrash size={16} />} onClick={() => handleDeleteItem(detailItem.id)}>
                    Delete
                  </AppButton>
                </>
              ) : (
                <AppButton
                  variant="primary"
                  size="lg"
                  fullWidth
                  icon={<IconMessage size={18} />}
                  disabled={contacting || detailItem.status === 'SOLD'}
                  onClick={() => handleContactSeller(detailItem)}
                >
                  {contacting ? 'Opening conversation...' : 'Message the seller'}
                </AppButton>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Publish / Edit Modal */}
      <Modal
        isOpen={showFormModal}
        onClose={() => !formSaving && setShowFormModal(false)}
        title={editingItem ? 'Edit item' : 'Sell an item on the marketplace'}
      >
        <form onSubmit={handleSaveForm} className="app-form mp-form">
          {formError && <p className="form-error" role="alert" style={{ marginBottom: '1rem' }}>{formError}</p>}

          <div className="app-form-group">
            <label className="app-form-label">Item title *</label>
            <input
              className="app-form-input"
              placeholder="e.g. Philips toaster, wooden coffee table, denim jacket…"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              maxLength={160}
              required
            />
          </div>

          <div className="mp-form-grid">
            <div className="app-form-group">
              <label className="app-form-label">Category *</label>
              <select
                className="app-form-select"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              >
                <option value="FURNITURE">Furniture & decor</option>
                <option value="APPLIANCES">Appliances</option>
                <option value="CLOTHING">Clothing & fashion</option>
                <option value="BOOKS_HOBBIES">Books & hobbies</option>
                <option value="ELECTRONICS">High-Tech</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="app-form-group">
              <label className="app-form-label">Product condition *</label>
              <select
                className="app-form-select"
                value={formData.itemCondition}
                onChange={(e) => setFormData({ ...formData, itemCondition: e.target.value })}
              >
                <option value="NEW">New (with tags or packaging)</option>
                <option value="LIKE_NEW">Like new</option>
                <option value="VERY_GOOD">Very good</option>
                <option value="GOOD">Good</option>
                <option value="FAIR">Fair</option>
              </select>
            </div>
          </div>

          <div className="mp-form-grid">
            <div className="app-form-group">
              <label className="app-form-label">Price (MAD) *</label>
              <div className="mp-price-input-wrapper">
                <input
                  className="app-form-input mp-price-form-input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="e.g. 50.00"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  required
                />
                <span className="mp-price-currency">MAD</span>
              </div>
            </div>

            <div className="app-form-group">
              <label className="app-form-label">Price type</label>
              <div className="mp-radio-group">
                <button
                  type="button"
                  className={`mp-radio-btn${formData.priceType === 'FIXED' ? ' active' : ''}`}
                  onClick={() => setFormData({ ...formData, priceType: 'FIXED' })}
                >
                  <IconLock size={15} />
                  <span>Fixed price</span>
                </button>
                <button
                  type="button"
                  className={`mp-radio-btn${formData.priceType === 'NEGOTIABLE' ? ' active' : ''}`}
                  onClick={() => setFormData({ ...formData, priceType: 'NEGOTIABLE' })}
                >
                  <IconHandshake size={15} />
                  <span>Negotiable</span>
                </button>
              </div>
            </div>
          </div>

          <div className="app-form-group">
            <label className="app-form-label">Size / dimensions (optional)</label>
            <input
              className="app-form-input"
              placeholder="e.g. M, L, 42, 120x60 cm, 2 seats…"
              value={formData.itemSize}
              onChange={(e) => setFormData({ ...formData, itemSize: e.target.value })}
              maxLength={50}
            />
            <span className="mp-field-hint">
              Recommended for clothing, shoes or furniture.
            </span>
          </div>

          <div className="app-form-group">
            <label className="app-form-label">Description (optional)</label>
            <textarea
              className="app-form-input"
              rows={3}
              placeholder="Describe the features, brand and reason for selling…"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          {/* Photos Upload Zone */}
          <div className="app-form-group">
            <div className="mp-photos-header">
              <label className="app-form-label">Item photos</label>
              <span className="mp-photo-counter">{totalPhotosCount} / 5 photos</span>
            </div>

            <div
              className={`mp-dropzone${isDragging ? ' dragging' : ''}${totalPhotosCount >= 5 ? ' disabled' : ''}`}
              onClick={() => totalPhotosCount < 5 && fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                if (totalPhotosCount < 5) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files) {
                  handleFilesUpload(Array.from(e.dataTransfer.files));
                }
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files) handleFilesUpload(Array.from(e.target.files));
                  e.target.value = '';
                }}
                disabled={totalPhotosCount >= 5}
              />
              <div className="mp-dropzone-icon">
                <IconUpload size={22} />
              </div>
              <div className="mp-dropzone-texts">
                <span className="mp-dropzone-main">
                  {totalPhotosCount >= 5 ? 'Five-photo limit reached' : 'Click or drag your photos here'}
                </span>
                <span className="mp-dropzone-sub">
                  JPEG or PNG &bull; up to 2 MB per photo
                </span>
              </div>
            </div>

            {/* Photos Previews */}
            {totalPhotosCount > 0 && (
              <div className="mp-photo-previews">
                {existingPhotoIds.map((pId, index) => (
                  <div key={pId} className="mp-photo-preview-item">
                    <MarketplacePhoto photoId={pId} alt={`Photo ${index + 1}`} lazy={false} />
                    {index === 0 && <span className="mp-cover-badge">Cover</span>}
                    <button
                      type="button"
                      className="mp-photo-remove-btn"
                      onClick={() => setExistingPhotoIds(existingPhotoIds.filter((id) => id !== pId))}
                      title="Remove photo"
                    >
                      <IconClose size={12} />
                    </button>
                  </div>
                ))}

                {newPhotos.map(({ file, key }, index) => {
                  const actualIndex = existingPhotoIds.length + index;
                  return (
                    <div key={key} className="mp-photo-preview-item">
                      <MarketplacePhoto photoId={file} alt={file.name} lazy={false} />
                      {actualIndex === 0 && <span className="mp-cover-badge">Cover</span>}
                      <button
                        type="button"
                        className="mp-photo-remove-btn"
                        onClick={() => setNewPhotos(newPhotos.filter((item) => item.key !== key))}
                        title="Remove photo"
                      >
                        <IconClose size={12} />
                      </button>
                    </div>
                  );
                })}

                {totalPhotosCount < 5 && (
                  <button
                    type="button"
                    className="mp-photo-add-slot"
                    onClick={() => fileInputRef.current?.click()}
                    title="Add another photo"
                  >
                    <IconPlus size={20} />
                    <span>Add</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div style={{ marginTop: '1.5rem' }}>
            <AppButton type="submit" variant="primary" size="lg" fullWidth disabled={formSaving}>
              {formSaving
                ? 'Saving...'
                : editingItem
                ? 'Update item'
                : 'Publish item'}
            </AppButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
