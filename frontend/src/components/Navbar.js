import React, { useState, useEffect, useRef } from 'react';
import {
  DualSourceIQLogo,
  UserIcon,
  BellIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  BoxIcon,
  HelpCircleIcon
} from './Icons';

function Navbar({
  notifications = [],
  onNotificationClick,
  onMarkAllRead,
  onClearUpdates,
  onStartTour
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState('all'); // 'all' | 'alerts' | 'updates'
  const wrapperRef = useRef(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const hasUpdates = notifications.some((n) => n.source === 'event');

  // Close popover on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const visibleNotifications = notifications.filter((n) => {
    if (filter === 'alerts') return n.severity === 'critical' || n.severity === 'warning';
    if (filter === 'updates') return n.severity === 'info';
    return true;
  });

  const renderIcon = (notif) => {
    if (notif.severity === 'critical' || notif.severity === 'warning') {
      return <AlertTriangleIcon size={14} />;
    }
    if (notif.targetTab === 'inventory') {
      return <BoxIcon />;
    }
    return <CheckCircleIcon size={14} />;
  };

  return (
    <header className="top-navbar">
      <div className="brand-section">
        <DualSourceIQLogo size={32} />
        <div className="brand-text-wrapper">
          <span className="brand-title">
            DualSource<span className="brand-accent">IQ</span>
          </span>
          <span className="brand-divider">|</span>
          <span className="brand-subtitle">Dual-Supplier Inventory &amp; Risk Optimization</span>
        </div>
      </div>

      <div className="navbar-actions">
        <span className="workspace-pill">
          <span className="workspace-pill-dot"></span>
          Monte Carlo &amp; RSRF
        </span>

        {/* Take Tour Button */}
        {onStartTour && (
          <button
            type="button"
            className="tour-trigger-btn"
            onClick={onStartTour}
            title="Start a quick guided tour"
          >
            <HelpCircleIcon size={13} />
            <span>Take Tour</span>
          </button>
        )}

        {/* Notification Bell Center */}
        <div className="notification-wrapper" ref={wrapperRef}>
          <button
            type="button"
            data-tour="notif-bell"
            className={`notification-btn ${isOpen ? 'open' : ''}`}
            onClick={() => setIsOpen((prev) => !prev)}
            title={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
            aria-label="Toggle notifications"
            aria-expanded={isOpen}
          >
            <BellIcon />
            {unreadCount > 0 && (
              <span className="notification-badge">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {isOpen && (
            <div className="notification-popover" role="dialog" aria-label="Notification Center">
              <div className="notification-popover-header">
                <div className="notification-popover-title">
                  <span>Notifications</span>
                  <span className="notification-count-tag">
                    {unreadCount} unread
                  </span>
                </div>
                <div className="notification-header-actions">
                  {unreadCount > 0 && onMarkAllRead && (
                    <button
                      type="button"
                      className="notification-link-btn"
                      onClick={onMarkAllRead}
                    >
                      Mark all read
                    </button>
                  )}
                  {hasUpdates && onClearUpdates && (
                    <button
                      type="button"
                      className="notification-link-btn muted"
                      onClick={onClearUpdates}
                    >
                      Clear updates
                    </button>
                  )}
                </div>
              </div>

              <div className="notification-tabs">
                <button
                  type="button"
                  className={`notification-tab-btn ${filter === 'all' ? 'active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  All ({notifications.length})
                </button>
                <button
                  type="button"
                  className={`notification-tab-btn ${filter === 'alerts' ? 'active' : ''}`}
                  onClick={() => setFilter('alerts')}
                >
                  Alerts ({notifications.filter((n) => n.severity !== 'info').length})
                </button>
                <button
                  type="button"
                  className={`notification-tab-btn ${filter === 'updates' ? 'active' : ''}`}
                  onClick={() => setFilter('updates')}
                >
                  Updates ({notifications.filter((n) => n.severity === 'info').length})
                </button>
              </div>

              <div className="notification-list">
                {visibleNotifications.length === 0 ? (
                  <div className="notification-empty">
                    <div style={{ fontWeight: 700, color: '#2d352c', marginBottom: '3px' }}>
                      All caught up
                    </div>
                    <div>
                      {filter === 'alerts'
                        ? 'No active stockout or disruption alerts right now.'
                        : 'No recent updates yet. Run a simulation or edit inventory to see updates here.'}
                    </div>
                  </div>
                ) : (
                  visibleNotifications.map((notif) => (
                    <button
                      key={notif.id}
                      type="button"
                      className={`notification-item ${!notif.read ? 'unread' : ''} ${notif.severity}`}
                      onClick={() => {
                        if (onNotificationClick) onNotificationClick(notif);
                        setIsOpen(false);
                      }}
                    >
                      <span className={`notification-icon-pill ${notif.severity}`}>
                        {renderIcon(notif)}
                      </span>
                      <div className="notification-item-body">
                        <div className="notification-item-top">
                          <span className="notification-item-title">{notif.title}</span>
                          <span className="notification-item-time">{notif.timeLabel}</span>
                        </div>
                        <p className="notification-item-msg">{notif.message}</p>
                        {notif.actionLabel && (
                          <span className="notification-item-action">{notif.actionLabel} →</span>
                        )}
                      </div>
                      {!notif.read && (
                        <span className={`notification-unread-dot ${notif.severity}`} />
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="user-profile-widget">
          <div className="user-avatar-circle">
            <UserIcon />
          </div>
          <span className="user-name-text">Operations Desk</span>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
