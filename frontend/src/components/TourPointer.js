import React, { useState, useEffect, useCallback } from 'react';

export const TOUR_STEPS = [
  {
    selector: '[data-tour="nav-dashboard"]',
    tab: 'dashboard',
    placement: 'right',
    title: 'Risk Dashboard',
    description: 'Get a quick health check of your inventory—spot urgent stockouts, low-stock warnings, and pending purchase requests.'
  },
  {
    selector: '[data-tour="nav-inventory"]',
    tab: 'inventory',
    placement: 'right',
    title: 'Your Inventory List',
    description: 'Check all products, stock counts, and reorder levels in one place. Add or edit items anytime.'
  },
  {
    selector: '[data-tour="notif-bell"]',
    tab: null,
    placement: 'bottom',
    title: 'Quick Alerts',
    description: 'Click the bell to spot low-stock warnings and recent simulation updates. Click any alert to jump straight to it.'
  },
  {
    selector: '[data-tour="nav-simulation"]',
    tab: 'simulation',
    placement: 'right',
    title: 'Supplier Settings',
    description: 'Set regular and express supplier costs and delivery times to find the safest order split.'
  },
  {
    selector: '[data-tour="nav-forecast"]',
    tab: 'forecast',
    placement: 'right',
    title: 'Future Demand',
    description: 'View upcoming demand trends for any product and send expected changes straight to What-If testing.'
  },
  {
    selector: '[data-tour="nav-whatif"]',
    tab: 'whatif',
    placement: 'right',
    title: 'What-If Scenarios',
    description: 'Test sudden demand spikes or shipping delays to compare backup plans before a shortage happens.'
  },
  {
    selector: '[data-tour="nav-rsrf"]',
    tab: 'rsrf',
    placement: 'right',
    title: 'Delay Recovery Plan',
    description: 'See how much to shift to your fast supplier during delivery delays and what the extra spend looks like.'
  },
  {
    selector: '[data-tour="nav-reports"]',
    tab: 'reports',
    placement: 'right',
    title: 'Reports & Exports',
    description: 'Download CSV summaries of your forecasts, risk simulations, and inventory health for team reviews.'
  }
];

function TourPointer({ isOpen, onClose, setActiveTab }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);

  const currentStep = TOUR_STEPS[stepIndex];

  const updatePosition = useCallback(() => {
    if (!isOpen || !currentStep) return;
    const el = document.querySelector(currentStep.selector);
    if (el) {
      const rect = el.getBoundingClientRect();
      setTargetRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height
      });
    } else {
      setTargetRect(null);
    }
  }, [isOpen, currentStep]);

  // Reset to step 0 when opened
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  // Auto-switch tab and measure target position
  useEffect(() => {
    if (!isOpen || !currentStep) return;
    if (currentStep.tab && setActiveTab) {
      setActiveTab(currentStep.tab);
    }
    const raf = requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, currentStep, setActiveTab, updatePosition]);

  // Keyboard navigation (Escape, ArrowRight, ArrowLeft)
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (stepIndex < TOUR_STEPS.length - 1) setStepIndex((s) => s + 1);
        else onClose();
      } else if (e.key === 'ArrowLeft') {
        if (stepIndex > 0) setStepIndex((s) => s - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, stepIndex, onClose]);

  if (!isOpen || !currentStep || !targetRect) return null;

  const pad = 5;
  const spotTop = targetRect.top - pad;
  const spotLeft = targetRect.left - pad;
  const spotWidth = targetRect.width + pad * 2;
  const spotHeight = targetRect.height + pad * 2;

  const cardWidth = 295;
  const margin = 14;
  let cardStyle = {};
  let arrowSide = 'left';

  if (currentStep.placement === 'bottom') {
    const rawLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.max(12, Math.min(rawLeft, window.innerWidth - cardWidth - 16));
    cardStyle = {
      top: `${spotTop + spotHeight + margin}px`,
      left: `${clampedLeft}px`
    };
    arrowSide = 'top';
  } else {
    const rawTop = targetRect.top + targetRect.height / 2 - 74;
    const clampedTop = Math.max(64, Math.min(rawTop, window.innerHeight - 195));
    cardStyle = {
      top: `${clampedTop}px`,
      left: `${spotLeft + spotWidth + margin}px`
    };
    arrowSide = 'left';
  }

  const arrowTopOffset = Math.max(
    18,
    Math.min(targetRect.top + targetRect.height / 2 - parseFloat(cardStyle.top) - 6, 130)
  );
  const arrowLeftOffset = Math.max(
    18,
    Math.min(targetRect.left + targetRect.width / 2 - parseFloat(cardStyle.left) - 6, cardWidth - 30)
  );

  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div className="tour-overlay" role="dialog" aria-label="Guided Tour">
      {/* Clickable backdrop to dismiss */}
      <div className="tour-backdrop" onClick={onClose} />

      {/* Highlight cutout ring */}
      <div
        className="tour-spotlight"
        style={{
          top: `${spotTop}px`,
          left: `${spotLeft}px`,
          width: `${spotWidth}px`,
          height: `${spotHeight}px`
        }}
      />

      {/* Simple Pointer Card */}
      <div className="tour-card" style={{ ...cardStyle, width: `${cardWidth}px` }}>
        <div
          className={`tour-arrow tour-arrow-${arrowSide}`}
          style={
            arrowSide === 'top'
              ? { left: `${arrowLeftOffset}px` }
              : { top: `${arrowTopOffset}px` }
          }
        />

        <div className="tour-card-header">
          <span className="tour-step-pill">
            Step {stepIndex + 1} of {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            className="tour-close-btn"
            onClick={onClose}
            title="Skip tour"
            aria-label="Close tour"
          >
            &times;
          </button>
        </div>

        <h4 className="tour-card-title">{currentStep.title}</h4>
        <p className="tour-card-desc">{currentStep.description}</p>

        <div className="tour-card-footer">
          <div className="tour-dots" aria-hidden="true">
            {TOUR_STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`tour-dot ${idx === stepIndex ? 'active' : ''}`}
                onClick={() => setStepIndex(idx)}
              />
            ))}
          </div>

          <div className="tour-btn-group">
            {stepIndex > 0 ? (
              <button
                type="button"
                className="tour-btn-secondary"
                onClick={() => setStepIndex((s) => s - 1)}
              >
                Back
              </button>
            ) : (
              <button
                type="button"
                className="tour-btn-ghost"
                onClick={onClose}
              >
                Skip
              </button>
            )}
            <button
              type="button"
              className="tour-btn-primary"
              onClick={() => {
                if (isLast) onClose();
                else setStepIndex((s) => s + 1);
              }}
            >
              {isLast ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TourPointer;
