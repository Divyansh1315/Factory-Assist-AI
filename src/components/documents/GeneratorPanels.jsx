import { useState } from 'react';

/**
 * Generator Output Panel — renders any generated workspace output
 * Dispatches to the correct sub-panel based on action type.
 */
export default function GeneratorPanel({ action, output, onClose, onExport }) {
  if (!output) return null;

  const panels = {
    training: TrainingNotesPanel,
    quiz: QuizPanel,
    toolbox_talk: ToolboxTalkPanel,
    risk_assessment: RiskAssessmentPanel,
    maintenance_plan: MaintenancePlanPanel,
    workflow: WorkflowPanel
  };

  const Panel = panels[action];
  if (!Panel) return null;

  return (
    <div className="generator-panel">
      <div className="generator-panel-toolbar">
        <button className="gen-toolbar-btn" onClick={() => onExport?.('copy', output)} title="Copy">📋 Copy</button>
        <button className="gen-toolbar-btn" onClick={() => onExport?.('print', output)} title="Print">🖨 Print</button>
        <button className="gen-toolbar-btn gen-toolbar-close" onClick={onClose} title="Close">✕</button>
      </div>
      <Panel output={output} />
    </div>
  );
}

// ─── Training Notes Panel ────────────────────────────────────────────────

function TrainingNotesPanel({ output }) {
  return (
    <div className="gen-content gen-training">
      <div className="gen-header">
        <span className="gen-header-icon">📚</span>
        <h4 className="gen-header-title">{output.title}</h4>
      </div>
      <p className="gen-source">Source: {output.document} • Generated: {output.generatedAt}</p>

      <Section title="🎯 Learning Objectives">
        <ul className="gen-list">{output.learningObjectives?.map((o, i) => <li key={i}>{o}</li>)}</ul>
      </Section>

      <Section title="📖 Overview">
        <p className="gen-text">{output.overview}</p>
      </Section>

      <Section title="💡 Key Concepts">
        <div className="gen-concepts">
          {output.keyConcepts?.map((c, i) => (
            <div key={i} className="gen-concept">
              <span className="gen-concept-term">{c.term}</span>
              <span className="gen-concept-def">{c.definition}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="📋 Important Steps">
        <ol className="gen-list gen-list--numbered">{output.importantSteps?.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </Section>

      <Section title="⚠️ Common Mistakes">
        <ul className="gen-list gen-list--warning">{output.commonMistakes?.map((m, i) => <li key={i}>{m}</li>)}</ul>
      </Section>

      <Section title="❓ Knowledge Check">
        {output.knowledgeCheck?.map((q, i) => (
          <div key={i} className="gen-question-card">
            <p className="gen-question-text">{q.q}</p>
            <p className="gen-question-hint">💡 Hint: {q.hint}</p>
          </div>
        ))}
      </Section>

      <Section title="📝 Summary">
        <p className="gen-text">{output.summary}</p>
      </Section>
    </div>
  );
}

// ─── Quiz Panel ──────────────────────────────────────────────────────────

function QuizPanel({ output }) {
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const handleAnswer = (qIdx, answer) => {
    if (submitted) return;
    setAnswers(prev => ({ ...prev, [qIdx]: answer }));
  };

  const handleSubmit = () => setSubmitted(true);

  const score = submitted ? output.questions.reduce((s, q, i) => {
    if (q.type === 'multiple_choice') return s + (answers[i] === q.correct ? 1 : 0);
    if (q.type === 'true_false') return s + (answers[i] === q.correct ? 1 : 0);
    return s;
  }, 0) : 0;

  return (
    <div className="gen-content gen-quiz">
      <div className="gen-header">
        <span className="gen-header-icon">❓</span>
        <h4 className="gen-header-title">{output.title}</h4>
      </div>
      <p className="gen-source">Section: {output.section} • Passing: {output.passingScore}/{output.totalQuestions}</p>

      {submitted && (
        <div className={`gen-quiz-score ${score >= output.passingScore ? 'gen-quiz-score--pass' : 'gen-quiz-score--fail'}`}>
          Score: {score}/{output.totalQuestions} — {score >= output.passingScore ? '✅ Passed' : '❌ Did not pass'}
        </div>
      )}

      <div className="gen-quiz-questions">
        {output.questions?.map((q, i) => (
          <div key={i} className={`gen-quiz-q ${submitted ? (isCorrect(q, answers[i]) ? 'gen-quiz-q--correct' : 'gen-quiz-q--wrong') : ''}`}>
            <p className="gen-quiz-q-text">{i + 1}. {q.question}</p>

            {q.type === 'multiple_choice' && (
              <div className="gen-quiz-options">
                {q.options.map((opt, oi) => (
                  <label key={oi} className={`gen-quiz-option ${answers[i] === oi ? 'selected' : ''} ${submitted && oi === q.correct ? 'correct' : ''}`}>
                    <input type="radio" name={`q${i}`} checked={answers[i] === oi} onChange={() => handleAnswer(i, oi)} disabled={submitted} />
                    {opt}
                  </label>
                ))}
              </div>
            )}

            {q.type === 'true_false' && (
              <div className="gen-quiz-options gen-quiz-tf">
                <label className={`gen-quiz-option ${answers[i] === true ? 'selected' : ''} ${submitted && q.correct === true ? 'correct' : ''}`}>
                  <input type="radio" name={`q${i}`} checked={answers[i] === true} onChange={() => handleAnswer(i, true)} disabled={submitted} /> True
                </label>
                <label className={`gen-quiz-option ${answers[i] === false ? 'selected' : ''} ${submitted && q.correct === false ? 'correct' : ''}`}>
                  <input type="radio" name={`q${i}`} checked={answers[i] === false} onChange={() => handleAnswer(i, false)} disabled={submitted} /> False
                </label>
              </div>
            )}

            {submitted && !isCorrect(q, answers[i]) && (
              <p className="gen-quiz-explanation">💡 {q.explanation}</p>
            )}
          </div>
        ))}
      </div>

      {!submitted && (
        <button className="gen-quiz-submit" onClick={handleSubmit} disabled={Object.keys(answers).length < output.totalQuestions}>
          Submit Answers ({Object.keys(answers).length}/{output.totalQuestions})
        </button>
      )}
    </div>
  );
}

function isCorrect(q, answer) {
  if (answer === undefined) return false;
  return answer === q.correct;
}

// ─── Toolbox Talk Panel ──────────────────────────────────────────────────

function ToolboxTalkPanel({ output }) {
  return (
    <div className="gen-content gen-toolbox">
      <div className="gen-header">
        <span className="gen-header-icon">🗣</span>
        <h4 className="gen-header-title">{output.title}</h4>
      </div>
      <div className="gen-toolbox-meta">
        <span>📅 {output.date}</span>
        <span>⏱ {output.duration}</span>
        <span>📄 {output.document}</span>
      </div>

      <Section title="☢️ Key Hazards">
        <ul className="gen-list gen-list--hazard">{output.keyHazards?.map((h, i) => <li key={i}>{h}</li>)}</ul>
      </Section>

      <Section title="🧤 Required PPE">
        <div className="gen-tags">{output.requiredPPE?.map((p, i) => <span key={i} className="gen-tag gen-tag--ppe">{p}</span>)}</div>
      </Section>

      <Section title="📌 Key Reminders">
        <ul className="gen-list">{output.keyReminders?.map((r, i) => <li key={i}>{r}</li>)}</ul>
      </Section>

      <Section title="💬 Discussion Points">
        <ul className="gen-list gen-list--discussion">{output.discussionPoints?.map((d, i) => <li key={i}>{d}</li>)}</ul>
      </Section>

      <div className="gen-toolbox-closing">
        <p>{output.closingMessage}</p>
      </div>
    </div>
  );
}

// ─── Risk Assessment Panel ───────────────────────────────────────────────

function RiskAssessmentPanel({ output }) {
  return (
    <div className="gen-content gen-risk">
      <div className="gen-header">
        <span className="gen-header-icon">⚠️</span>
        <h4 className="gen-header-title">{output.title}</h4>
      </div>
      <div className="gen-risk-meta">
        <span>Activity: {output.activity}</span>
        <span>Date: {output.date}</span>
        <span className={`gen-risk-overall gen-risk-overall--${output.overallRisk?.color}`}>
          Overall Risk: {output.overallRisk?.level}
        </span>
      </div>

      <div className="gen-risk-table-wrap">
        <table className="gen-risk-table">
          <thead>
            <tr>
              <th>Hazard</th>
              <th>Probability</th>
              <th>Severity</th>
              <th>Risk Level</th>
              <th>Controls</th>
            </tr>
          </thead>
          <tbody>
            {output.hazards?.map((h, i) => (
              <tr key={i} className={`gen-risk-row gen-risk-row--${h.riskLevel?.toLowerCase()}`}>
                <td>{h.hazard}</td>
                <td>{h.probability}</td>
                <td>{h.severity}</td>
                <td><span className={`gen-risk-badge gen-risk-badge--${h.riskLevel?.toLowerCase()}`}>{h.riskLevel}</span></td>
                <td>{h.controls}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Section title="📋 Recommendations">
        <ul className="gen-list">{output.recommendations?.map((r, i) => <li key={i}>{r}</li>)}</ul>
      </Section>

      <p className="gen-disclaimer">⚠️ {output.disclaimer}</p>
    </div>
  );
}

// ─── Maintenance Plan Panel ──────────────────────────────────────────────

function MaintenancePlanPanel({ output }) {
  return (
    <div className="gen-content gen-maint-plan">
      <div className="gen-header">
        <span className="gen-header-icon">📅</span>
        <h4 className="gen-header-title">{output.title}</h4>
      </div>
      <div className="gen-maint-meta">
        <span>🏭 {output.machine}</span>
        <span>🔄 {output.frequency}</span>
        <span>⏱ {output.estimatedTotalTime}</span>
        <span>🎯 Priority: {output.priority}</span>
      </div>

      <div className="gen-maint-table-wrap">
        <table className="gen-maint-table">
          <thead>
            <tr><th>Task</th><th>Frequency</th><th>Duration</th><th>Priority</th></tr>
          </thead>
          <tbody>
            {output.tasks?.map((t, i) => (
              <tr key={i}>
                <td>{t.task}</td>
                <td>{t.frequency}</td>
                <td>{t.duration}</td>
                <td><span className={`gen-priority gen-priority--${t.priority?.toLowerCase()}`}>{t.priority}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="gen-maint-resources">
        <div className="gen-maint-resource-col">
          <h5>🛠 Required Tools</h5>
          <ul>{output.requiredTools?.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>
        <div className="gen-maint-resource-col">
          <h5>🔩 Required Parts</h5>
          <ul>{output.requiredParts?.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>
        <div className="gen-maint-resource-col">
          <h5>🧤 Safety</h5>
          <ul>{output.safetyRequirements?.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}

// ─── Workflow Panel ───────────────────────────────────────────────────────

function WorkflowPanel({ output }) {
  return (
    <div className="gen-content gen-workflow">
      <div className="gen-header">
        <span className="gen-header-icon">🔄</span>
        <h4 className="gen-header-title">{output.title}</h4>
      </div>
      <p className="gen-source">{output.totalSteps} steps • Est. {output.estimatedTime}</p>

      <div className="gen-workflow-steps">
        {output.steps?.map((step, i) => (
          <div key={i} className={`gen-workflow-step gen-workflow-step--${step.type} ${step.critical ? 'gen-workflow-step--critical' : ''}`}>
            <div className="gen-workflow-step-number">{step.step}</div>
            <div className="gen-workflow-step-content">
              <span className="gen-workflow-step-text">{step.action}</span>
              <div className="gen-workflow-step-badges">
                <span className={`gen-workflow-type gen-workflow-type--${step.type}`}>{step.type}</span>
                {step.critical && <span className="gen-workflow-critical">Critical</span>}
              </div>
            </div>
            {i < output.steps.length - 1 && <div className="gen-workflow-connector" />}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Shared Section Component ────────────────────────────────────────────

function Section({ title, children }) {
  return (
    <div className="gen-section">
      <h5 className="gen-section-title">{title}</h5>
      {children}
    </div>
  );
}
