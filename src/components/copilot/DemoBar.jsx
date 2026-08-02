import { useDemo } from '../../context/DemoContext';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';

/**
 * Demo Presentation Bar — fixed bottom toolbar during demo mode
 * Shows: scenario title, current step, narration, navigation, progress
 * Also handles auto-navigation to the correct page per step.
 */
export default function DemoBar() {
  const {
    demoMode, activeScenario, currentStep, currentStepIndex,
    totalSteps, progress, nextStep, prevStep, stopDemo
  } = useDemo();
  const navigate = useNavigate();

  // Auto-navigate when step changes
  useEffect(() => {
    if (demoMode && currentStep?.page) {
      navigate(currentStep.page);
    }
  }, [demoMode, currentStep?.id]);

  if (!demoMode || !activeScenario) return null;

  return (
    <div className="demo-bar" role="region" aria-label="Demo controls">
      {/* Progress */}
      <div className="demo-bar-progress">
        <div className="demo-bar-progress-fill" style={{ width: `${progress}%` }} />
      </div>

      <div className="demo-bar-content">
        {/* Left: scenario info */}
        <div className="demo-bar-left">
          <span className="demo-bar-badge">DEMO</span>
          <span className="demo-bar-scenario">{activeScenario.title}</span>
          <span className="demo-bar-step-count">{currentStepIndex + 1}/{totalSteps}</span>
        </div>

        {/* Center: narration */}
        <div className="demo-bar-center">
          <span className="demo-bar-step-title">{currentStep?.title}</span>
          <span className="demo-bar-narration">{currentStep?.narration}</span>
        </div>

        {/* Right: controls */}
        <div className="demo-bar-right">
          <button className="demo-bar-btn" onClick={prevStep} disabled={currentStepIndex === 0} aria-label="Previous step">
            ← Prev
          </button>
          <button className="demo-bar-btn demo-bar-btn--primary" onClick={nextStep} disabled={currentStepIndex >= totalSteps - 1} aria-label="Next step">
            Next →
          </button>
          <button className="demo-bar-btn demo-bar-btn--danger" onClick={stopDemo} aria-label="End demo">
            End
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Demo Scenario Selector — modal to pick and start a scenario
 */
export function ScenarioSelector({ onClose }) {
  const { scenarios, startDemo } = useDemo();

  const handleSelect = (scenarioId) => {
    startDemo(scenarioId);
    onClose?.();
  };

  return (
    <div className="scenario-selector-overlay" onClick={onClose}>
      <div className="scenario-selector" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Select demo scenario">
        <div className="scenario-selector-header">
          <h3>🎬 Select Demo Scenario</h3>
          <button className="scenario-selector-close" onClick={onClose}>✕</button>
        </div>
        <div className="scenario-selector-list">
          {Object.values(scenarios).map(scenario => (
            <button
              key={scenario.id}
              className="scenario-card"
              onClick={() => handleSelect(scenario.id)}
            >
              <div className="scenario-card-top">
                <h4 className="scenario-card-title">{scenario.title}</h4>
                <span className="scenario-card-duration">⏱ {scenario.duration}</span>
              </div>
              <p className="scenario-card-desc">{scenario.description}</p>
              <span className="scenario-card-steps">{scenario.steps.length} steps</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
