# Implementation Plan: FactoryAssist AI

## Overview

Build the FactoryAssist AI prototype bottom-up: data ingestion first, then backend services and API endpoints, then frontend views. This order ensures each layer has working dependencies before it's wired up. The approach prioritizes getting a working end-to-end demo as fast as possible for the hackathon deadline.

## Tasks

- [ ] 1. Set up backend project structure and install dependencies
  - [ ] 1.1 Create Express server scaffold with project structure
    - Create `server/` directory with `index.js` entry point
    - Install backend dependencies: `express`, `cors`, `xlsx`, `mammoth`, `uuid`, `pdfkit`
    - Configure Express with JSON body parsing, CORS middleware, and static file serving
    - Add `"server"` script to package.json: `node server/index.js`
    - Create directory stubs: `server/services/`, `server/routes/`
    - _Requirements: 6.1, 6.7, 8.1_

  - [ ] 1.2 Create shared data models and constants
    - Create `server/models.js` with JSDoc type definitions for Machine, MaintenanceLog, DocumentSection, ChatResponse, Report, MachineRisk
    - Define error code constants and error response helper function
    - _Requirements: 6.6, 6.8, 6.9_

- [ ] 2. Implement Data Ingestion Service
  - [ ] 2.1 Implement Excel file parsing
    - Create `server/services/ingestion.js`
    - Implement `parseExcel(filePath)` that reads .xlsx files using the `xlsx` library, uses first row as headers, returns array of objects
    - Handle missing/corrupted file gracefully with error logging
    - _Requirements: 7.1, 7.3, 7.5_

  - [ ] 2.2 Implement DOCX file parsing
    - Implement `parseDocx(filePath)` using `mammoth` to extract raw text
    - Segment text by headings into DocumentSection objects with heading, content, fileName, and sectionIndex
    - Handle parse errors without crashing
    - _Requirements: 7.2, 7.4, 7.5, 3.5, 3.6_

  - [ ] 2.3 Implement loadAllData orchestrator
    - Implement `loadAllData(dataDir)` that parses machines.xlsx, maintenance_logs.xlsx, and all DOCX files from "Uploaded Docs" subdirectory
    - Return structured `{ machines, logs, documents }` object
    - Implement `addDocument(filePath)` for runtime document uploads
    - _Requirements: 6.4, 6.5, 7.6_

  - [ ]* 2.4 Write property tests for ingestion service
    - **Property 15: Excel Parsing Preserves Structure**
    - **Property 16: Parsed Documents Conform to Schema**
    - **Validates: Requirements 7.1, 7.3, 7.6**

- [ ] 3. Implement Data Service
  - [ ] 3.1 Implement machine and log query functions
    - Create `server/services/dataService.js`
    - Implement `getMachines()`, `getMachineById(id)`, `getMaintenanceLogs(filters)`, `getRecentLogs(machineId, limit=10)`
    - Implement filtering by machineId and date range (inclusive, ISO 8601)
    - _Requirements: 6.1, 6.2, 1.4, 1.5_

  - [ ] 3.2 Implement KPI computation
    - Implement `computeKPIs()` returning total machine count, operational count, under-maintenance/faulted count, average MTTR (1 decimal), average MTBF (1 decimal), total maintenance events
    - Handle empty logs gracefully (return zeros)
    - _Requirements: 1.1, 1.2, 1.7_

  - [ ]* 3.3 Write property tests for data service
    - **Property 1: Machine Status Counts are Consistent**
    - **Property 2: KPI Computation Correctness**
    - **Property 3: Recent Logs are Sorted and Bounded**
    - **Property 6: Maintenance Log Filtering**
    - **Validates: Requirements 1.1, 1.2, 1.5, 6.2**

- [ ] 4. Implement Recommendation Engine
  - [ ] 4.1 Implement risk score calculation
    - Create `server/services/recommendationEngine.js`
    - Implement `calculateRiskScore(machine, machineLogs, allLogs)` using weighted formula: 40% failure frequency, 35% maintenance overdue, 25% MTBF deviation
    - Clamp score to [0, 100], exclude machines with < 2 log entries
    - _Requirements: 5.2, 5.6_

  - [ ] 4.2 Implement ranked recommendations with preventive actions
    - Implement `computeRiskScores(machines, logs)` returning ranked list sorted by risk score descending
    - Implement `getRecommendation(machine, riskFactors, documents)` matching fault type to SOP or most recent resolution
    - Implement `getRankedMachines()` as public entry point
    - _Requirements: 5.1, 5.3, 5.4, 5.5, 5.7_

  - [ ]* 4.3 Write property tests for recommendation engine
    - **Property 12: Risk Score Bounds and Threshold**
    - **Property 13: Risk Ranking is Sorted Descending**
    - **Property 14: Recommendation Includes All Risk Factors**
    - **Validates: Requirements 5.1, 5.2, 5.3, 5.5**

- [ ] 5. Implement Document Assistant and Chat Engine
  - [ ] 5.1 Implement document search with relevance scoring
    - Create `server/services/documentAssistant.js`
    - Implement `searchDocuments(query, topK=3)` using keyword-based relevance scoring
    - Implement `getRelevanceScore(query, section)` with term frequency matching
    - Return results sorted by score descending, capped at topK, with citation fields (fileName, heading, sectionIndex)
    - _Requirements: 3.1, 3.2, 3.3_

  - [ ] 5.2 Implement chat engine with session context
    - Create `server/services/chatEngine.js`
    - Implement `processQuery(query, sessionId)` that builds context from machine data + documents, calls AI (or mock), returns answer with citations
    - Implement session context storage bounded at 20 exchanges (FIFO eviction)
    - Implement mock AI fallback that generates responses from keyword matching when Bedrock is unavailable
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.8_

  - [ ]* 5.3 Write property tests for document assistant and chat engine
    - **Property 4: Input Validation Rejects Invalid Queries**
    - **Property 5: Conversation Context is Bounded**
    - **Property 7: Document Search Results are Ordered and Bounded**
    - **Property 8: Search Results Contain Required Citation Fields**
    - **Validates: Requirements 2.6, 2.7, 3.1, 3.2, 3.4, 6.9**

- [ ] 6. Implement Report Generator
  - [ ] 6.1 Implement report generation logic
    - Create `server/services/reportGenerator.js`
    - Implement `generateReport(startDate, endDate)` producing summary, by-machine breakdown, recurring failures, and recommendations
    - Implement `identifyRecurringFailures(logs)` detecting same (machineId, faultType) pairs with count > 1
    - Handle empty date ranges and no-data scenarios
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [ ] 6.2 Implement PDF export
    - Implement `generatePDF(report)` using pdfkit to create downloadable PDF buffer
    - Structure PDF with summary section, machine details table, and recommendations list
    - _Requirements: 4.6_

  - [ ]* 6.3 Write property tests for report generator
    - **Property 9: Report Aggregates Match Source Data**
    - **Property 10: Recurring Failure Identification**
    - **Property 11: Date Range Validation**
    - **Validates: Requirements 4.2, 4.3, 4.7**

- [ ] 7. Implement input validation utilities
  - [ ] 7.1 Create shared validation module
    - Create `server/utils/validation.js`
    - Implement `validateQuery(query)` — reject empty, whitespace-only, or >500 chars
    - Implement `validateDateRange(startDate, endDate)` — reject if start > end or range > 365 days
    - Return structured validation result: `{ valid, error }`
    - _Requirements: 2.7, 3.4, 4.7, 6.9_

- [ ] 8. Checkpoint - Backend services complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Wire up API routes
  - [ ] 9.1 Implement machine and log routes
    - Create `server/routes/machines.js` and `server/routes/logs.js`
    - Wire GET `/api/machines`, GET `/api/machines/:id`, GET `/api/machines/:id/logs`, GET `/api/logs` with query param filtering
    - GET `/api/kpis` returning computed KPIs
    - Return 404 for unknown machine IDs
    - _Requirements: 6.1, 6.2, 1.1, 1.2, 1.4, 1.5_

  - [ ] 9.2 Implement chat, documents, reports, and recommendations routes
    - Create `server/routes/chat.js`, `server/routes/documents.js`, `server/routes/reports.js`, `server/routes/recommendations.js`
    - POST `/api/chat` with query validation, session management
    - POST `/api/documents/search` with query validation
    - POST `/api/reports/generate` with date range validation
    - GET `/api/reports/:id/pdf` serving PDF buffer
    - GET `/api/recommendations` returning ranked risk list
    - _Requirements: 6.3, 6.8, 6.9, 3.1, 4.1, 4.6, 5.1_

  - [ ] 9.3 Register all routes in Express app and add error handling middleware
    - Import and mount all route modules in `server/index.js`
    - Add global error handling middleware returning consistent error JSON
    - Initialize data ingestion at server startup, log results
    - _Requirements: 6.4, 6.5, 6.6_

- [ ] 10. Checkpoint - Backend API fully functional
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 11. Set up frontend routing and layout
  - [ ] 11.1 Install frontend dependencies and configure React Router
    - Install `react-router-dom`
    - Update `src/App.jsx` with BrowserRouter, Route definitions for all 5 views
    - Create route paths: `/` (Dashboard), `/chat`, `/documents`, `/reports`, `/recommendations`
    - _Requirements: 8.2_

  - [ ] 11.2 Implement NavBar component with active state
    - Create `src/components/NavBar.jsx`
    - Render persistent navigation links: Dashboard, AI Chat, Document Search, Reports, Recommendations
    - Highlight active route using `useLocation`
    - Include FactoryAssist AI branding and Uno Minda identity in header
    - _Requirements: 8.1, 8.4, 8.7_

  - [ ] 11.3 Create shared UI utilities
    - Create `src/components/LoadingSpinner.jsx` for loading states
    - Create `src/components/ErrorBanner.jsx` for API error display with retry logic (3 retries, 5s interval)
    - Create `src/hooks/useApi.js` custom hook for fetch with loading/error state management
    - _Requirements: 8.5, 1.6_

- [ ] 12. Implement Dashboard view
  - [ ] 12.1 Build DashboardPage with KPI cards and machine list
    - Create `src/pages/DashboardPage.jsx`
    - Fetch `/api/machines` and `/api/kpis` on mount
    - Create `src/components/KPICards.jsx` showing MTTR, MTBF, total events, machine counts
    - Create `src/components/MachineList.jsx` with scrollable list showing name, type, location, status
    - Handle empty state and error states
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.7_

  - [ ] 12.2 Build MachineDetail component
    - Create `src/components/MachineDetail.jsx`
    - On machine selection, fetch `/api/machines/:id/logs`
    - Display 10 most recent maintenance entries with date, type, duration
    - Handle no-history state with informative message
    - _Requirements: 1.5, 1.8_

- [ ] 13. Implement AI Chat view
  - [ ] 13.1 Build ChatPage with input, messages, and citations
    - Create `src/pages/ChatPage.jsx`
    - Create `src/components/ChatInput.jsx` with validation (1-500 chars, reject empty/whitespace)
    - Create `src/components/ChatMessages.jsx` rendering conversation with citations
    - Manage session state (sessionId, message history) in component
    - Show fallback message when AI unavailable, preserve user's query for resubmission
    - _Requirements: 2.1, 2.2, 2.5, 2.6, 2.7_

- [ ] 14. Implement Document Search view
  - [ ] 14.1 Build DocumentsPage with search and results
    - Create `src/pages/DocumentsPage.jsx`
    - Create `src/components/SearchBar.jsx` with query validation
    - Create `src/components/SearchResults.jsx` showing top 3 results with document name, section heading, section number
    - Handle no-results and empty-query states
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [ ] 15. Implement Reports view
  - [ ] 15.1 Build ReportsPage with date picker and report display
    - Create `src/pages/ReportsPage.jsx`
    - Create `src/components/DateRangePicker.jsx` with start/end date inputs and validation
    - Create `src/components/ReportView.jsx` rendering summary, by-machine details table, and recommendations
    - Add PDF download button linking to `/api/reports/:id/pdf`
    - Handle invalid date range and no-data states
    - _Requirements: 4.1, 4.2, 4.4, 4.5, 4.6, 4.7_

- [ ] 16. Implement Recommendations view
  - [ ] 16.1 Build RecommendationsPage with risk-ranked list
    - Create `src/pages/RecommendationsPage.jsx`
    - Fetch `/api/recommendations` and render ranked list
    - Create `src/components/RiskCard.jsx` showing risk score, visual indicator for high-risk (>70), contributing factors, and recommended action
    - Handle insufficient-data machines and no-high-risk state
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

- [ ] 17. Add global styles and responsive layout
  - [ ] 17.1 Implement consistent visual styling
    - Update `src/App.css` and `src/index.css` with cohesive design system (colors, typography, spacing)
    - Ensure responsive layout works at minimum 1024px viewport width
    - Style all components consistently: cards, tables, buttons, inputs, badges
    - _Requirements: 8.3, 8.6_

- [ ] 18. Final checkpoint - Full integration verification
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document using fast-check
- Unit tests validate specific examples and edge cases
- Backend is built first so frontend can be developed against working API endpoints
- Mock AI layer allows full demo flow without AWS Bedrock credentials
- Data files are in `data copy/` directory — ingestion paths should reference this

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.2", "7.1"] },
    { "id": 2, "tasks": ["2.3"] },
    { "id": 3, "tasks": ["2.4", "3.1", "3.2"] },
    { "id": 4, "tasks": ["3.3", "4.1", "5.1", "5.2"] },
    { "id": 5, "tasks": ["4.2", "4.3", "5.3", "6.1"] },
    { "id": 6, "tasks": ["6.2", "6.3"] },
    { "id": 7, "tasks": ["9.1", "9.2"] },
    { "id": 8, "tasks": ["9.3"] },
    { "id": 9, "tasks": ["11.1", "11.2", "11.3"] },
    { "id": 10, "tasks": ["12.1", "13.1", "14.1", "15.1", "16.1"] },
    { "id": 11, "tasks": ["12.2", "17.1"] }
  ]
}
```
