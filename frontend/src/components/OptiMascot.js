import React, { useState, useEffect } from 'react';

/**
 * Opti — Cozy Matcha Parcel Buddy (collapsible, flat-pastel SVG helper)
 * Supports regular tab tips plus an interactive 4-step chart explainer on Recovery Frontier.
 */
function OptiMascot({
  activeTab,
  simLoading,
  onStartTour,
  frontierGuideStep = null,
  setFrontierGuideStep,
  frontierContext = null
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [expression, setExpression] = useState('normal');
  const [tipIndex, setTipIndex] = useState(0);
  const [isBouncing, setIsBouncing] = useState(false);

  const isExplainingFrontier =
    activeTab === 'rsrf' &&
    frontierGuideStep !== null &&
    frontierGuideStep >= 0 &&
    frontierGuideStep < 4;

  useEffect(() => {
    if (simLoading) {
      setExpression('thinking');
    } else {
      setExpression('happy');
      const timer = setTimeout(() => setExpression('normal'), 2000);
      return () => clearTimeout(timer);
    }
  }, [simLoading]);

  useEffect(() => {
    if (isExplainingFrontier) {
      setIsBouncing(true);
      setExpression('happy');
      const timer = setTimeout(() => setIsBouncing(false), 400);
      return () => clearTimeout(timer);
    }
  }, [isExplainingFrontier, frontierGuideStep]);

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
      "Click Explain Chart above the graph for a 4-step walkthrough of what each dot means."
    ],
    reports: [
      "Review simulation summaries and export demand forecasts to CSV from the Forecast view."
    ]
  };

  const getFrontierSteps = () => {
    const ctx = frontierContext;
    const scenario = ctx?.scenarioName || 'this delay scenario';
    const minPct = ctx?.minServicePct ?? 95;
    const basePct = ctx?.baselineFillPct ?? '--';
    const restPct = ctx?.restoredFillPct ?? '--';
    const recLabel = ctx?.recoveryLabel || 'the recommended split';
    const deltaStr =
      ctx?.deltaC !== null && ctx?.deltaC !== undefined
        ? `+$${Number(ctx.deltaC).toLocaleString()}`
        : '$0';

    let step3Msg =
      'Compare your honey baseline dot against the green recommended dot to see how shifting orders restores service.';
    if (ctx) {
      if (ctx.status === 'INFEASIBLE') {
        step3Msg = `Under ${scenario}, your usual 90/10 split drops to ${basePct}%. Even 100% Express reaches ${restPct}%, below your ${minPct}% target.`;
      } else if (ctx.status === 'RECOVERED') {
        step3Msg = `Under ${scenario}, your usual split drops to ${basePct}%. Shifting to ${recLabel} restores ${restPct}% service for ${deltaStr} extra.`;
      } else {
        step3Msg = `Under ${scenario}, your usual 90/10 split already holds at ${basePct}%—no extra express shift is needed!`;
      }
    }

    const step4Msg =
      ctx && ctx.isFeasible === false
        ? `No split reaches ${minPct}% under this delay. Pick the green dot for maximum protection, or raise your reorder point in Inventory.`
        : `Anything inside the green Target Met zone meets your ${minPct}% goal. Pick the green dot for lowest cost, or a teal dot to its right for extra safety.`;

    return [
      {
        dotColor: '#a9a295',
        badge: 'Dominated',
        title: 'Skip These Gray Dots',
        text: 'Gray dots are less efficient splits—they cost more money or deliver lower service than dots on the curve, so you can ignore them.'
      },
      {
        dotColor: '#4a7c8c',
        badge: 'Frontier Curve',
        title: 'The Smart Trade-off Line',
        text: 'Every dot on this teal line is a best-value option. Moving right gives happier customers; moving down lowers your cost.'
      },
      {
        dotColor: '#d99b26',
        badge: 'Recovery Shift',
        title: 'Your Recovery Move',
        text: step3Msg
      },
      {
        dotColor: '#4b7f52',
        badge: 'What to Choose',
        title: 'Picking the Right Split',
        text: step4Msg
      }
    ];
  };

  const frontierSteps = getFrontierSteps();
  const activeFrontierStep = isExplainingFrontier ? frontierSteps[frontierGuideStep] : null;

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
    if (isExplainingFrontier && setFrontierGuideStep) {
      setFrontierGuideStep(null);
      setIsOpen(false);
      return;
    }
    if (!isOpen) {
      triggerHappyReaction();
    }
    setIsOpen(!isOpen);
  };

  const bubbleVisible = isOpen || isExplainingFrontier;

  return (
    <div className={`opti-assistant-container ${bubbleVisible ? 'open' : 'minimized'}`}>
      {bubbleVisible && (
        <div className="opti-speech-bubble" onClick={(e) => e.stopPropagation()}>
          {isExplainingFrontier && activeFrontierStep ? (
            <>
              <div className="opti-bubble-header">
                <div className="opti-header-title">
                  <span
                    style={{
                      width: '9px',
                      height: '9px',
                      borderRadius: '50%',
                      backgroundColor: activeFrontierStep.dotColor,
                      display: 'inline-block',
                      flexShrink: 0
                    }}
                  />
                  <strong>{activeFrontierStep.title}</strong>
                  <span className="opti-role-badge">
                    {frontierGuideStep + 1}/4
                  </span>
                </div>
                <button
                  className="opti-close-btn"
                  onClick={() => {
                    if (setFrontierGuideStep) setFrontierGuideStep(null);
                    setIsOpen(false);
                  }}
                  title="Close chart explainer"
                >
                  ×
                </button>
              </div>

              <div className="opti-bubble-body">
                <p className="opti-message-text">{activeFrontierStep.text}</p>
              </div>

              <div className="opti-bubble-footer" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {frontierGuideStep > 0 && (
                    <button
                      className="opti-action-btn secondary"
                      onClick={() => setFrontierGuideStep(frontierGuideStep - 1)}
                    >
                      Back
                    </button>
                  )}
                  <button
                    className="opti-action-btn"
                    onClick={() => {
                      if (frontierGuideStep < 3) {
                        setFrontierGuideStep(frontierGuideStep + 1);
                      } else {
                        setFrontierGuideStep(null);
                        setIsOpen(false);
                      }
                    }}
                  >
                    {frontierGuideStep < 3 ? 'Next' : 'Got it!'}
                  </button>
                </div>
                <span style={{ fontSize: '10px', color: '#8b9487', fontWeight: 700 }}>
                  {activeFrontierStep.badge}
                </span>
              </div>
            </>
          ) : (
            <>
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

              <div className="opti-bubble-footer" style={{ flexWrap: 'wrap' }}>
                {activeTab === 'rsrf' && setFrontierGuideStep && frontierContext && (
                  <button
                    className="opti-action-btn"
                    onClick={() => setFrontierGuideStep(0)}
                  >
                    Explain Chart
                  </button>
                )}
                <button
                  className={activeTab === 'rsrf' && frontierContext ? 'opti-action-btn secondary' : 'opti-action-btn'}
                  onClick={handleNextTip}
                >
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
            </>
          )}

          <div className="opti-speech-arrow"></div>
        </div>
      )}

      {/* Cute Matcha Parcel Pill */}
      <div
        className={`opti-character-wrapper ${isBouncing ? 'bounce' : ''}`}
        onClick={toggleOpen}
        title={bubbleVisible ? 'Minimize guide' : 'Open quick guide'}
      >
        <svg width="26" height="26" viewBox="0 0 36 36" fill="none">
          <path d="M18 9C18 5.5 14 3.5 11.5 4.5C11.5 7 14 9 18 9Z" fill="#7FB086" stroke="#4B7F52" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18 9C18 5.5 22 3.5 24.5 4.5C24.5 7 22 9 18 9Z" fill="#A9D5AF" stroke="#4B7F52" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="6" y="10" width="24" height="20" rx="6.5" fill="#F6E2B3" stroke="#4B7F52" strokeWidth="1.8" />
          <path d="M15 10V15H21V10" fill="#FFFDF8" stroke="#4B7F52" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="11.5" cy="22" r="1.6" fill="#F0A699" />
          <circle cx="24.5" cy="22" r="1.6" fill="#F0A699" />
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
        <span className="opti-pill-label">
          {simLoading ? 'Simulating...' : isExplainingFrontier ? `Chart Step ${frontierGuideStep + 1}/4` : 'Quick Guide'}
        </span>
      </div>
    </div>
  );
}

export default OptiMascot;
