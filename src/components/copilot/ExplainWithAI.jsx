import { useState } from 'react';
import { useAIContext } from '../../context/AIContextEngine';

/**
 * 'Explain with AI' — Global floating button
 * Available on every page. Provides contextual explanation of:
 * - Current page purpose and available actions
 * - Current machine context
 * - Current document context
 * - Suggested workflows
 */
export default function ExplainWithAI() {
  const [open, setOpen] = useState(false);
  const { currentPage, currentMachine, currentDocument } = useAIContext();

  const explanation = getPageExplanation(currentPage, currentMachine, currentDocument);

  return (
    <>
      {/* Floating button */}
      <button
        className="explain-ai-fab"
        onClick={() => setOpen(!open)}
        aria-label="Explain this page with AI"
        title="What can I do here?"
      >
        {open ? '✕' : '🤖'}
      </button>

      {/* Explanation panel */}
      {open && (
        <div className="explain-ai-panel" role="complementary" aria-label="AI page explanation">
          <div className="explain-ai-header">
            <span className="explain-ai-icon">🤖</span>
            <h4 className="explain-ai-title">What can I do here?</h4>
          </div>

          <div className="explain-ai-body">
            <p className="explain-ai-purpose">{explanation.purpose}</p>

            <div className="explain-ai-section">
              <h5>Available Actions</h5>
              <ul className="explain-ai-actions">
                {explanation.actions.map((action, i) => (
                  <li key={i}><span className="explain-ai-action-icon">{action.icon}</span>{action.text}</li>
                ))}
              </ul>
            </div>

            {explanation.tips.length > 0 && (
              <div className="explain-ai-section">
                <h5>Pro Tips</h5>
                <ul className="explain-ai-tips">
                  {explanation.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            {explanation.shortcut && (
              <div className="explain-ai-shortcut">
                <kbd>{explanation.shortcut.keys}</kbd> {explanation.shortcut.description}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function getPageExplanation(page, machine, document) {
  const explanations = {
    dashboard: {
      purpose: 'This is your executive command center. Monitor real-time plant health, machine status, failure trends, and KPIs at a glance.',
      actions: [
        { icon: '📊', text: 'View machine health scores and status' },
        { icon: '📈', text: 'Analyze failure trends and patterns' },
        { icon: '💡', text: 'Review AI-generated recommendations' },
        { icon: '📋', text: 'Generate executive briefing (Ctrl+K → Briefing)' }
      ],
      tips: ['Click any KPI to drill into details', 'Use Ctrl+K to quickly navigate anywhere'],
      shortcut: { keys: 'Ctrl+K', description: 'Open command palette' }
    },
    chat: {
      purpose: 'Your AI maintenance copilot. Ask questions in natural language — the AI searches SOPs, maintenance records, and machine data to provide grounded, structured answers.',
      actions: [
        { icon: '💬', text: 'Ask about procedures, maintenance, or machine status' },
        { icon: '🔍', text: 'Search across all knowledge sources automatically' },
        { icon: '📋', text: 'Get structured answers with citations' },
        { icon: '💡', text: 'Follow AI-suggested follow-up questions' }
      ],
      tips: ['Try: "Emergency stop procedure for CNC"', 'Try: "Common failures on Hydraulic Press"', 'The AI never invents information — everything is grounded in your SOPs'],
      shortcut: { keys: 'Ctrl+K', description: 'Open command palette' }
    },
    documents: {
      purpose: 'Enterprise AI Knowledge Portal. Search, understand, and transform maintenance documentation into actionable outputs like checklists, training notes, and risk assessments.',
      actions: [
        { icon: '🔍', text: 'Search SOPs with natural language' },
        { icon: '📚', text: 'Generate training notes from any section' },
        { icon: '✅', text: 'Convert procedures to interactive checklists' },
        { icon: '⚠️', text: 'Generate risk assessments' },
        { icon: '❓', text: 'Create knowledge quizzes' },
        { icon: '📅', text: 'Build maintenance plans' }
      ],
      tips: ['Use filters to narrow results by machine or section type', 'Bookmark important sections for quick access', 'Generated outputs auto-save to your workspace'],
      shortcut: { keys: 'Ctrl+K', description: 'Open command palette' }
    },
    reports: {
      purpose: 'AI-powered report generator. Create professional maintenance reports with executive summaries, failure analysis, and recommendations — all in one click.',
      actions: [
        { icon: '📊', text: 'Generate weekly/monthly maintenance reports' },
        { icon: '📈', text: 'Failure analysis with trends and patterns' },
        { icon: '💡', text: 'AI-generated recommendations included' },
        { icon: '📥', text: 'Export as PDF or print' }
      ],
      tips: ['Reports include data from all 500+ maintenance records', 'Select a specific machine for focused reports'],
      shortcut: null
    },
    recommendations: {
      purpose: 'Smart AI recommendations for preventive maintenance, risk reduction, and operational improvements — based on failure patterns and machine health data.',
      actions: [
        { icon: '💡', text: 'View prioritized maintenance recommendations' },
        { icon: '⚠️', text: 'Identify high-risk machines' },
        { icon: '📅', text: 'Schedule preventive actions' },
        { icon: '📊', text: 'Track recommendation implementation' }
      ],
      tips: ['Recommendations are ranked by impact and urgency', 'Each recommendation links to relevant SOPs'],
      shortcut: null
    }
  };

  const base = explanations[page] || explanations.dashboard;

  // Add machine context if active
  if (machine) {
    base.tips.unshift(`Currently viewing: ${machine.Machine_Name || machine.name} — all actions are context-aware`);
  }

  return base;
}
