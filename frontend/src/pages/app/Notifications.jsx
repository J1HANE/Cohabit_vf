import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, AppButton } from '../../components/shared/SharedComponents';
import { useNotifications } from '../../context/NotificationContext';
import './Notifications.css';

function formatTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins} min ago`;
  if (diffHours < 24) return `${diffHours} h ago`;
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getIcon(type) {
  switch (type) {
    case 'EXPENSE':
      return '💰';
    case 'TASK':
      return '🧹';
    case 'PAYMENT_REQUEST':
      return '💳';
    case 'SETTLEMENT':
      return '🤝';
    default:
      return '🔔';
  }
}

export default function Notifications() {
  const navigate = useNavigate();
  const { notifications, unreadCount, markAsRead, markAllAsRead, loading, error, fetchNotifications } = useNotifications();
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return !n.isRead;
    return true;
  });

  const handleNotificationClick = (item) => {
    if (!item.isRead) {
      markAsRead(item.id);
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  return (
    <div className="notifications-page page-fade">
      <PageHeader
        title="Notifications"
        subtitle="Keep up with activity in your household"
        action={
          unreadCount > 0 ? (
            <AppButton variant="ghost" size="md" onClick={markAllAsRead}>
              Mark all as read
            </AppButton>
          ) : null
        }
      />

      {/* Filter tabs */}
      <div className="notifications-filter-bar">
        <button
          type="button"
          className={`notifications-tab${filter === 'all' ? ' active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          className={`notifications-tab${filter === 'unread' ? ' active' : ''}`}
          onClick={() => setFilter('unread')}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {/* Notifications list */}
      <div className="notifications-list">
        {error && !loading && notifications.length === 0 ? (
          <div className="notifications-loading">
            <p role="alert">{error}</p>
            <AppButton variant="ghost" onClick={fetchNotifications}>Try again</AppButton>
          </div>
        ) : loading && notifications.length === 0 ? (
          <div className="notifications-loading">
            <p>Loading notifications...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="notifications-empty-card app-card">
            <div className="notifications-empty-icon">✨</div>
            <h3>You are all caught up!</h3>
            <p>
              {filter === 'unread'
                ? 'No unread notifications.'
                : 'No notifications yet.'}
            </p>
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className={`notification-card app-card${!item.isRead ? ' unread' : ''}`}
              onClick={() => handleNotificationClick(item)}
            >
              <div className="notification-card-icon">{getIcon(item.type)}</div>
              <div className="notification-card-body">
                <div className="notification-card-header">
                  <h4 className="notification-card-title">{item.title}</h4>
                  <span className="notification-card-date">
                    {formatTime(item.createdAt)}
                  </span>
                </div>
                <p className="notification-card-message">{item.message}</p>
                {item.link && (
                  <span className="notification-card-link-hint">
                    View details →
                  </span>
                )}
              </div>
              <div className="notification-card-actions" onClick={(e) => e.stopPropagation()}>
                {!item.isRead ? (
                  <button
                    type="button"
                    className="notification-card-mark-read"
                    onClick={() => markAsRead(item.id)}
                    title="Mark as read"
                    aria-label="Mark as read"
                  >
                    ✓
                  </button>
                ) : (
                  <span className="notification-card-read-label">Read</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
