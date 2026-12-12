import React, { useState, useEffect } from 'react';

/**
 * Opti — Cozy Matcha Parcel Buddy (collapsible, flat-pastel SVG helper)
 * Starts minimized as a quiet corner pill; opens on click or while simulating.
 */
function OptiMascot({ activeTab, simLoading, onStartTour }) {
  const [isOpen, setIsOpen] = useState(false);
  const [expression, setExpression] = useState('normal');
  const [tipIndex, setTipIndex] = useState(0);
  const [isBouncing, setIsBouncing] = useState(false);

  useEffect(() => {
    if (simLoading) {
      setExpression('thinking');
    } else {
      setExpression('happy');
      const timer = setTimeout(() => setExpression('normal'), 2000);
      return () => clearTimeout(timer);
    }
  }, [simLoading]);

  const tabInsights = {
    dashboard: [
      "Welcome to DualSourceIQ. Review stock status cards or jump straight into a sourcing simulation.",
      "Keep an eye on items below their reorder point to prevent unexpected backorders."
    ],
    inventory: [
      "Click Edit on any SKU to adjust reorder points, safety stock, holding costs, or backorder penalties.",
      "Healthy items stay comfortably above their reorder level; At Risk items are at or below safety stock."
    ],
    simulation: simLoading ? [
      "Running 500 Monte Carlo scenarios and computing 95% CVaR tail risk..."
    ] : [
      "Run 500 stochastic trials across lead-time uncertainty and forecast error variance.",
      "Check 95% CVaR to see your worst 5% cost exposure alongside expected fill rate.",
      "Adjust Risk Preference (0 to 1) to balance low unit cost against stockout protection."
    ],
    whatif: [
      "Compare 100% Regular, 50/50 Balanced, 100% Express, and the recommended split side-by-side.",
      "Use the preset pills to stress-test demand spikes and supplier delays in one click."
    ],
    forecast: [
      "Inspect projected demand versus historical actuals across your selected time horizon.",
      "Click Stress-Test in What-If to carry the projected demand change into your sourcing comparison."
    ],
    rsrf: [
      "Each point on the curve represents a non-dominated Pareto trade-off between cost and fill rate.",
      "Switch between Normal, Moderate (+3d), and Severe (+7d) delays to see recovery cost ΔC."
    ],
    reports: [
      "Review simulation summaries and export demand forecasts to CSV from the Forecast view."
    ]
  };

  const currentTips = tabInsights[activeTab] || tabInsights.dashboard;
  const activeMessage = currentTips[tipIndex % currentTips.length];

  useEffect(() => {
    setTipIndex(0);
  }, [activeTab]);

  const handleNextTip = (e) => {
    e.stopPropagation();
    setTipIndex((prev) => (prev + 1) % currentTips.length);
    triggerHappyReaction();
  };

  const triggerHappyReaction = () => {
    setIsBouncing(true);
    setExpression('happy');
    setTimeout(() => setIsBouncing(false), 450);
    setTimeout(() => setExpression('normal'), 1800);
  };

  const toggleOpen = () => {
    if (!isOpen) {
      triggerHappyReaction();
    }
    setIsOpen(!isOpen);
  };

  return (
    <div className={`opti-assistant-container ${isOpen ? 'open' : 'minimized'}`}>
      {isOpen && (
        <div className="opti-speech-bubble" onClick={(e) => e.stopPropagation()}>
          <div className="opti-bubble-header">
            <div className="opti-header-title">
              <strong>Parcel Guide</strong>
              <span className="opti-role-badge">Tips</span>
            </div>
            <button
              className="opti-close-btn"
              onClick={() => setIsOpen(false)}
              title="Minimize guide"
            >
              ×
            </button>
          </div>

          <div className="opti-bubble-body">
            <p className="opti-message-text">{activeMessage}</p>
          </div>

          <div className="opti-bubble-footer">
            <button className="opti-action-btn" onClick={handleNextTip}>
              Next Tip
            </button>
            {onStartTour && (
              <button
                className="opti-action-btn secondary"
                onClick={() => {
                  setIsOpen(false);
                  onStartTour();
                }}
              >
                Take Tour
              </button>
            )}
            <button className="opti-action-btn secondary" onClick={() => setIsOpen(false)}>
              Close
            </button>
          </div>

          <div className="opti-speech-arrow"></div>
        </div>
      )}

      {/* Cute Matcha Parcel Pill */}
      <div
        className={`opti-character-wrapper ${isBouncing ? 'bounce' : ''}`}
        onClick={toggleOpen}
        title={isOpen ? 'Minimize guide' : 'Open quick guide'}
      >
        <svg width="26" height="26" viewBox="0 0 36 36" fill="none">
          {/* Little sprout leaf */}
          <path d="M18 9C18 5.5 14 3.5 11.5 4.5C11.5 7 14 9 18 9Z" fill="#7FB086" stroke="#4B7F52" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18 9C18 5.5 22 3.5 24.5 4.5C24.5 7 22 9 18 9Z" fill="#A9D5AF" stroke="#4B7F52" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Rounded cream parcel body */}
          <rect x="6" y="10" width="24" height="20" rx="6.5" fill="#F6E2B3" stroke="#4B7F52" strokeWidth="1.8" />
          {/* Tape accent */}
          <path d="M15 10V15H21V10" fill="#FFFDF8" stroke="#4B7F52" strokeWidth="1.4" strokeLinejoin="round" />
          {/* Cheeks */}
          <circle cx="11.5" cy="22" r="1.6" fill="#F0A699" />
          <circle cx="24.5" cy="22" r="1.6" fill="#F0A699" />
          {/* Eyes & Expression */}
          {expression === 'happy' ? (
            <>
              <path d="M12 19.5C12.7 18.2 14.3 18.2 15 19.5" stroke="#2D352C" strokeWidth="1.7" strokeLinecap="round" />
              <path d="M21 19.5C21.7 18.2 23.3 18.2 24 19.5" stroke="#2D352C" strokeWidth="1.7" strokeLinecap="round" />
            </>
          ) : expression === 'thinking' ? (
            <>
              <circle cx="13.5" cy="19.5" r="1.3" fill="#2D352C" />
              <circle cx="22.5" cy="19.5" r="1.3" fill="#2D352C" />
            </>
          ) : (
            <>
              <circle cx="13.5" cy="19.5" r="1.4" fill="#2D352C" />
              <circle cx="22.5" cy="19.5" r="1.4" fill="#2D352C" />
            </>
          )}
          <path d="M15.8 23.2C16.8 24.5 19.2 24.5 20.2 23.2" stroke="#2D352C" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <span className="opti-pill-label">{simLoading ? 'Simulating...' : 'Quick Guide'}</span>
      </div>
    </div>
  );
}

export default OptiMascot;
