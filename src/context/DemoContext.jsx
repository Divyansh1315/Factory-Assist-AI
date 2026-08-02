import { createContext, useContext, useState, useCallback, useRef } from 'react';

/**
 * Demo Mode Context — Product Readiness
 * 
 * Provides guided walkthrough capability for hackathon presentations.
 * Features:
 * - Demo mode toggle (presentation-optimized UI)
 * - Scenario scripting (pre-built demo flows)
 * - Step-by-step guided tour
 * - Timing control for live demos
 * - Auto-navigation between pages
 */

const DemoContext = createContext(null);

// Demo scenarios with steps
const DEMO_SCENARIOS = {
  full_demo: {
    id: 'full_demo',
    title: 'Full Platform Demo',
    duration: '5-7 min',
    description: 'Complete walkthrough of all FactoryAssist AI capabilities',
    steps: [
      { id: 'intro', page: '/', title: 'Executive Dashboard', narration: 'FactoryAssist AI provides real-time visibility into plant operations with 25 machines, 500+ maintenance records, and 3 SOPs indexed.', duration: 30 },
      { id: 'chat_emergency', page: '/chat', title: 'AI Copilot — Emergency Query', narration: 'Ask: "What is the emergency stop procedure for CNC?" — The AI synthesizes structured answers from SOPs with safety warnings, citations, and follow-up suggestions.', query: 'What is the emergency stop procedure for CNC?', duration: 45 },
      { id: 'chat_maintenance', page: '/chat', title: 'AI Copilot — Maintenance History', narration: 'Ask: "Show maintenance history for Hydraulic Press" — The AI provides data-driven analysis from 500+ maintenance records.', query: 'Show maintenance history for Hydraulic Press', duration: 40 },
      { id: 'docs_search', page: '/documents', title: 'Knowledge Portal — AI Search', narration: 'Search: "Preventive maintenance schedule" — Enterprise search with AI summary, confidence badges, facets, and machine context.', query: 'Preventive maintenance schedule', duration: 45 },
      { id: 'docs_actions', page: '/documents', title: 'Knowledge Workspace — AI Actions', narration: 'Generate a checklist, training notes, or risk assessment directly from any SOP section. All outputs are exportable.', duration: 40 },
      { id: 'reports', page: '/reports', title: 'AI Report Generator', narration: 'Generate professional maintenance reports with one click — executive summaries, failure analysis, and recommendations.', duration: 35 },
      { id: 'recommendations', page: '/recommendations', title: 'Smart Recommendations', narration: 'AI-powered maintenance recommendations based on failure patterns, machine health, and historical data.', duration: 30 },
      { id: 'closing', page: '/', title: 'Platform Summary', narration: 'FactoryAssist AI: Enterprise RAG pipeline, hybrid search, 9-phase answer intelligence, knowledge workspace, and cross-module AI copilot — all powered by Amazon Bedrock.', duration: 20 }
    ]
  },
  emergency_response: {
    id: 'emergency_response',
    title: 'Emergency Response Scenario',
    duration: '2 min',
    description: 'Demonstrate AI-assisted emergency stop procedure lookup',
    steps: [
      { id: 'ask', page: '/chat', title: 'Emergency Query', narration: 'Operator asks: "Emergency stop procedure for CNC Machine"', query: 'What is the emergency stop procedure for CNC?', duration: 30 },
      { id: 'docs', page: '/documents', title: 'SOP Verification', narration: 'Verify in Knowledge Portal — full SOP with safety card, checklist generation', query: 'Emergency stop procedure CNC', duration: 40 },
      { id: 'checklist', page: '/documents', title: 'Generate Checklist', narration: 'Convert to actionable checklist for floor use', duration: 30 }
    ]
  },
  knowledge_discovery: {
    id: 'knowledge_discovery',
    title: 'Knowledge Discovery',
    duration: '2 min',
    description: 'Show how AI transforms document search into knowledge understanding',
    steps: [
      { id: 'search', page: '/documents', title: 'Natural Language Search', narration: 'Search with natural language — AI understands intent, filters by machine, shows confidence', query: 'How to maintain the CNC machine coolant system?', duration: 40 },
      { id: 'viewer', page: '/documents', title: 'Interactive Document Viewer', narration: 'Table of contents, AI explanation, safety cards, keyword highlighting, bookmarks', duration: 40 },
      { id: 'generate', page: '/documents', title: 'Transform Knowledge', narration: 'Generate training notes, quizzes, risk assessments — AI transforms SOPs into operational tools', duration: 40 }
    ]
  },
  failure_analysis: {
    id: 'failure_analysis',
    title: 'Failure Analysis',
    duration: '2 min',
    description: 'AI-driven failure pattern analysis and recommendations',
    steps: [
      { id: 'ask', page: '/chat', title: 'Failure Query', narration: 'Ask: "What are the common failures on Hydraulic Press?"', query: 'What are the common failures on Hydraulic Press?', duration: 40 },
      { id: 'dashboard', page: '/', title: 'Dashboard Context', narration: 'Dashboard shows real-time machine health, failure trends, and KPIs', duration: 30 },
      { id: 'recs', page: '/recommendations', title: 'AI Recommendations', narration: 'AI generates preventive recommendations to reduce future failures', duration: 30 }
    ]
  }
};

export function DemoProvider({ children }) {
  const [demoMode, setDemoMode] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);
  const [activeScenario, setActiveScenario] = useState(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const timerRef = useRef(null);

  // Start demo mode
  const startDemo = useCallback((scenarioId = 'full_demo') => {
    const scenario = DEMO_SCENARIOS[scenarioId];
    if (!scenario) return;
    setDemoMode(true);
    setActiveScenario(scenario);
    setCurrentStepIndex(0);
    setIsPlaying(false);
  }, []);

  // Stop demo
  const stopDemo = useCallback(() => {
    setDemoMode(false);
    setActiveScenario(null);
    setCurrentStepIndex(0);
    setIsPlaying(false);
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  // Navigate steps
  const nextStep = useCallback(() => {
    if (!activeScenario) return;
    if (currentStepIndex < activeScenario.steps.length - 1) {
      setCurrentStepIndex(prev => prev + 1);
    } else {
      setIsPlaying(false);
    }
  }, [activeScenario, currentStepIndex]);

  const prevStep = useCallback(() => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(prev => prev - 1);
    }
  }, [currentStepIndex]);

  const goToStep = useCallback((index) => {
    setCurrentStepIndex(index);
  }, []);

  // Auto-play
  const togglePlay = useCallback(() => {
    setIsPlaying(prev => !prev);
  }, []);

  // Toggle presentation mode
  const togglePresentation = useCallback(() => {
    setPresentationMode(prev => !prev);
  }, []);

  // Current step
  const currentStep = activeScenario?.steps[currentStepIndex] || null;
  const totalSteps = activeScenario?.steps.length || 0;
  const progress = totalSteps > 0 ? Math.round(((currentStepIndex + 1) / totalSteps) * 100) : 0;

  const value = {
    // State
    demoMode,
    presentationMode,
    activeScenario,
    currentStep,
    currentStepIndex,
    totalSteps,
    progress,
    isPlaying,
    scenarios: DEMO_SCENARIOS,

    // Actions
    startDemo,
    stopDemo,
    nextStep,
    prevStep,
    goToStep,
    togglePlay,
    togglePresentation,
    setDemoMode,
    setPresentationMode
  };

  return (
    <DemoContext.Provider value={value}>
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  const context = useContext(DemoContext);
  if (!context) {
    return {
      demoMode: false, presentationMode: false, activeScenario: null,
      currentStep: null, currentStepIndex: 0, totalSteps: 0, progress: 0,
      isPlaying: false, scenarios: DEMO_SCENARIOS,
      startDemo: () => {}, stopDemo: () => {}, nextStep: () => {},
      prevStep: () => {}, goToStep: () => {}, togglePlay: () => {},
      togglePresentation: () => {}, setDemoMode: () => {}, setPresentationMode: () => {}
    };
  }
  return context;
}

export { DEMO_SCENARIOS };
