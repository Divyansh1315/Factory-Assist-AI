import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AIContextProvider } from './context/AIContextEngine';
import { DemoProvider } from './context/DemoContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './components/shared/ToastNotification';
import ProtectedRoute from './components/ProtectedRoute';
import NavBar from './components/NavBar';
import CommandPalette from './components/copilot/CommandPalette';
import MachineDigitalTwin from './components/copilot/MachineDigitalTwin';
import NotificationCenter from './components/copilot/NotificationCenter';
import ProactiveSuggestions from './components/copilot/ProactiveSuggestions';
import ExecutiveBriefing from './components/copilot/ExecutiveBriefing';
import DemoBar from './components/copilot/DemoBar';
import ExplainWithAI from './components/copilot/ExplainWithAI';
import DashboardPage from './pages/DashboardPage';
import ChatPage from './pages/ChatPage';
import DocumentsPage from './pages/DocumentsPage';
import ReportsPage from './pages/ReportsPage';
import RecommendationsPage from './pages/RecommendationsPage';
import OperationsPage from './pages/OperationsPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import './styles/theme.css';
import './App.css';
import './styles/chat.css';
import './styles/documents.css';
import './styles/reports.css';
import './styles/recommendations.css';
import './styles/dashboard.css';
import './styles/operations.css';
import './styles/global-polish.css';

function AppLayout({ children }) {
  const [showBriefing, setShowBriefing] = useState(false);
  const navigate = useNavigate();

  // Listen for 'ai-briefing' CustomEvent dispatched by CommandPalette
  useEffect(() => {
    const handleBriefingEvent = () => setShowBriefing(true);
    window.addEventListener('ai-briefing', handleBriefingEvent);
    return () => window.removeEventListener('ai-briefing', handleBriefingEvent);
  }, []);

  const handleCommandNav = (path, data) => {
    if (path) navigate(path);
  };

  const handleDigitalTwinAction = (action, machine) => {
    const name = machine?.Machine_Name || machine?.name || '';
    switch (action) {
      case 'sop': navigate('/documents'); break;
      case 'history': navigate('/chat'); break;
      case 'report': navigate('/reports'); break;
      case 'ask': navigate('/chat'); break;
    }
  };

  const handleSuggestionAction = (suggestion) => {
    if (suggestion.page) navigate(suggestion.page);
    if (suggestion.action === 'briefing') setShowBriefing(true);
  };

  return (
    <div className="app-layout">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <NavBar />
      <main className="main-content" id="main-content">
        {/* Copilot Bar */}
        <div className="copilot-bar">
          <MachineDigitalTwin onAction={handleDigitalTwinAction} />
          <ProactiveSuggestions onAction={handleSuggestionAction} />
        </div>
        {children}
      </main>

      {/* Global overlays */}
      <CommandPalette onNavigate={handleCommandNav} />
      <DemoBar />
      <ExplainWithAI />
      {showBriefing && <ExecutiveBriefing onClose={() => setShowBriefing(false)} />}
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
    <BrowserRouter>
      <AuthProvider>
        <AIContextProvider>
          <DemoProvider>
            <ToastProvider>
              <Routes>
                {/* Public auth routes — no sidebar */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                {/* Protected routes — with sidebar + copilot */}
                <Route path="/" element={<ProtectedRoute><AppLayout><DashboardPage /></AppLayout></ProtectedRoute>} />
                <Route path="/operations" element={<ProtectedRoute><AppLayout><OperationsPage /></AppLayout></ProtectedRoute>} />
                <Route path="/chat" element={<ProtectedRoute><AppLayout><ChatPage /></AppLayout></ProtectedRoute>} />
                <Route path="/documents" element={<ProtectedRoute><AppLayout><DocumentsPage /></AppLayout></ProtectedRoute>} />
                <Route path="/reports" element={<ProtectedRoute><AppLayout><ReportsPage /></AppLayout></ProtectedRoute>} />
                <Route path="/recommendations" element={<ProtectedRoute><AppLayout><RecommendationsPage /></AppLayout></ProtectedRoute>} />
              </Routes>
            </ToastProvider>
          </DemoProvider>
        </AIContextProvider>
      </AuthProvider>
    </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
