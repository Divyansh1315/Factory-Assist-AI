# Design Document: FactoryAssist AI

## Overview

FactoryAssist AI is a full-stack web application providing AI-powered maintenance intelligence for Uno Minda Limited's factory operations. The system consists of a React SPA frontend communicating with a Node.js/Express backend that parses factory data files (Excel, DOCX), computes analytics, and orchestrates AI-generated responses via AWS Bedrock (or mock responses for the prototype).

The architecture prioritizes rapid prototyping for a hackathon timeline while maintaining clean separation of concerns. Data is ingested at server startup and held in memory — no database is required. The frontend uses client-side routing (React Router) to provide a multi-view SPA experience.

### Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| In-memory data store | Hackathon timeline — no DB setup needed, data fits in memory |
| Express.js backend | Lightweight, familiar, fast to scaffold |
| React Router for SPA | Client-side navigation without page reloads |
| xlsx + mammoth libraries | Standard Node.js libraries for parsing Excel and DOCX |
| AWS Bedrock (mockable) | AI inference with easy mock fallback for offline dev |
| Simple keyword-based search for prototype | Full vector search is out of scope for hackathon |
| PDF generation via pdfkit or jspdf | Lightweight PDF creation for reports |

## Architecture

```mermaid
graph TB
    subgraph Frontend["React SPA (Vite)"]
        Router[React Router]
        Dashboard[Dashboard View]
        Chat[AI Chat View]
        DocSearch[Document Search View]
        Reports[Reports View]
        Recommendations[Recommendations View]
        NavBar[Navigation Bar]
    end

    subgraph Backend["Node.js / Express Server"]
        API[REST API Layer]
        DataService[Data Service]
        ChatEngine[Chat Engine]
        DocAssistant[Document Assistant]
        ReportGen[Report Generator]
        RecommEngine[Recommendation Engine]
        Ingestion[Data Ingestion Service]
    end

    subgraph DataSources["Data Files"]
        MachinesXLSX[machines.xlsx]
        LogsXLSX[maintenance_logs.xlsx]
        SOPDocs[SOP DOCX Files]
    end

    subgraph External["External Services"]
        Bedrock[AWS Bedrock / Mock AI]
    end

    Frontend -->|HTTP/JSON| API
    API --> DataService
    API --> ChatEngine
    API --> DocAssistant
    API --> ReportGen
    API --> RecommEngine
    Ingestion --> MachinesXLSX
    Ingestion --> LogsXLSX
    Ingestion --> SOPDocs
    ChatEngine --> Bedrock
    DataService --> Ingestion
    DocAssistant --> Ingestion
    RecommEngine --> Ingestion
    ReportGen --> Ingestion
```

### Request Flow

```mermaid
sequenceDiagram
    participant User
    participant React as React SPA
    participant API as Express API
    participant Data as Data Service
    participant AI as AWS Bedrock/Mock

    User->>React: Navigates to Dashboard
    React->>API: GET /api/machines
    API->>Data: getMachines()
    Data-->>API: Machine array
    API-->>React: JSON response
    React-->>User: Renders dashboard

    User->>React: Asks question in chat
    React->>API: POST /api/chat
    API->>Data: getContext(machineId)
    API->>AI: Generate response with context
    AI-->>API: AI response + citations
    API-->>React: JSON response
    React-->>User: Displays answer with citations
```

## Components and Interfaces

### Backend Components

#### 1. Data Ingestion Service (`server/services/ingestion.js`)

Responsible for parsing all data files at server startup.

```javascript
// Public interface
export function loadAllData(dataDir) → { machines, logs, documents }
export function parseExcel(filePath) → Array<Object>
export function parseDocx(filePath) → Array<{ heading, content, fileName }>
export function addDocument(filePath) → Array<Section>
```

#### 2. Data Service (`server/services/dataService.js`)

Provides query access to in-memory data.

```javascript
export function getMachines() → Array<Machine>
export function getMachineById(id) → Machine | null
export function getMaintenanceLogs(filters) → Array<MaintenanceLog>
export function getRecentLogs(machineId, limit) → Array<MaintenanceLog>
export function computeKPIs() → KPIData
```

#### 3. Chat Engine (`server/services/chatEngine.js`)

Manages conversation context and AI interaction.

```javascript
export function processQuery(query, sessionId) → ChatResponse
export function getConversationContext(sessionId) → Array<Exchange>
export function clearSession(sessionId) → void
```

#### 4. Document Assistant (`server/services/documentAssistant.js`)

Searches parsed document sections by relevance.

```javascript
export function searchDocuments(query, topK = 3) → Array<SearchResult>
export function getRelevanceScore(query, section) → number
```

#### 5. Recommendation Engine (`server/services/recommendationEngine.js`)

Computes risk scores and generates maintenance recommendations.

```javascript
export function computeRiskScores(machines, logs) → Array<MachineRisk>
export function calculateRiskScore(machine, machineLogs, allLogs) → number
export function getRecommendation(machine, riskFactors, documents) → Recommendation
export function getRankedMachines() → Array<MachineRisk>
```

#### 6. Report Generator (`server/services/reportGenerator.js`)

Generates maintenance reports for date ranges.

```javascript
export function generateReport(startDate, endDate) → Report
export function identifyRecurringFailures(logs) → Array<RecurringFailure>
export function generatePDF(report) → Buffer
```

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/machines` | List all machines |
| GET | `/api/machines/:id` | Get machine details |
| GET | `/api/machines/:id/logs` | Get maintenance logs for machine |
| GET | `/api/logs` | Get all logs (supports `?machineId=&startDate=&endDate=`) |
| GET | `/api/kpis` | Get computed KPI values |
| POST | `/api/chat` | Submit chat query `{ query, sessionId }` |
| POST | `/api/documents/search` | Search documents `{ query }` |
| POST | `/api/reports/generate` | Generate report `{ startDate, endDate }` |
| GET | `/api/reports/:id/pdf` | Download report as PDF |
| GET | `/api/recommendations` | Get ranked risk recommendations |

### Frontend Components

```mermaid
graph TD
    App[App.jsx]
    App --> NavBar[NavBar]
    App --> RouterOutlet[Router Outlet]
    
    RouterOutlet --> DashboardPage[DashboardPage]
    RouterOutlet --> ChatPage[ChatPage]
    RouterOutlet --> DocumentsPage[DocumentsPage]
    RouterOutlet --> ReportsPage[ReportsPage]
    RouterOutlet --> RecommendationsPage[RecommendationsPage]
    
    DashboardPage --> KPICards[KPICards]
    DashboardPage --> MachineList[MachineList]
    DashboardPage --> MachineDetail[MachineDetail]
    
    ChatPage --> ChatInput[ChatInput]
    ChatPage --> ChatMessages[ChatMessages]
    ChatPage --> Citation[Citation]
    
    DocumentsPage --> SearchBar[SearchBar]
    DocumentsPage --> SearchResults[SearchResults]
    
    ReportsPage --> DateRangePicker[DateRangePicker]
    ReportsPage --> ReportView[ReportView]
    
    RecommendationsPage --> RiskList[RiskList]
    RecommendationsPage --> RiskCard[RiskCard]
```

#### Component Responsibilities

| Component | Responsibility |
|-----------|---------------|
| `App.jsx` | Root component with Router and NavBar |
| `NavBar` | Persistent navigation with active state highlighting |
| `DashboardPage` | Fetches machines + KPIs, manages selected machine state |
| `KPICards` | Displays MTTR, MTBF, total events |
| `MachineList` | Scrollable list of machines with status indicators |
| `MachineDetail` | Shows 10 most recent logs for selected machine |
| `ChatPage` | Manages chat session, sends queries, displays responses |
| `ChatInput` | Text input with validation (1-500 chars) |
| `ChatMessages` | Renders conversation history with citations |
| `DocumentsPage` | Search interface for SOP documents |
| `SearchResults` | Displays top 3 results with document/section citations |
| `ReportsPage` | Date range selection and report display/download |
| `ReportView` | Renders report sections (summary, details, recommendations) |
| `RecommendationsPage` | Displays risk-ranked machine list |
| `RiskCard` | Individual machine risk with score, factors, and action |

## Data Models

### Machine

```javascript
{
  id: string,             // Unique machine identifier (from Excel)
  name: string,           // Machine name (max 100 chars)
  type: string,           // Machine type (e.g., "Hydraulic Press")
  location: string,       // Factory location
  status: string,         // "Operational" | "Under Maintenance" | "Faulted"
  installDate: string,    // ISO date string
  lastMaintenance: string // ISO date string
}
```

### MaintenanceLog

```javascript
{
  id: string,              // Unique log identifier
  machineId: string,       // Reference to machine
  date: string,            // ISO date string of maintenance
  type: string,            // "Preventive" | "Corrective" | "Emergency"
  faultType: string,       // Description of fault (e.g., "Hydraulic Leak")
  duration: number,        // Duration in hours
  technician: string,      // Name of performing technician
  description: string,     // Free text description
  resolution: string       // What was done to resolve
}
```

### DocumentSection

```javascript
{
  id: string,              // Generated unique ID
  fileName: string,        // Source file name (e.g., "SOP-001_Hydraulic_Press_Maintenance.docx")
  heading: string,         // Section heading from document
  content: string,         // Full text content of section
  sectionIndex: number     // Section order within document
}
```

### ChatResponse

```javascript
{
  answer: string,          // AI-generated answer text
  citations: [
    {
      source: string,      // File name or data table name
      excerpt: string,     // Relevant text excerpt
      section: string      // Section/heading reference (if applicable)
    }
  ],
  sessionId: string        // Session identifier for context tracking
}
```

### Report

```javascript
{
  id: string,              // Generated report ID
  startDate: string,       // ISO date
  endDate: string,         // ISO date
  generatedAt: string,     // ISO datetime
  summary: {
    totalEvents: number,
    averageRepairTime: number, // hours, 1 decimal
    machineCount: number
  },
  byMachine: [
    {
      machineId: string,
      machineName: string,
      eventCount: number,
      avgDuration: number,
      faultTypes: string[]
    }
  ],
  recurringFailures: [
    {
      machineId: string,
      machineName: string,
      faultType: string,
      occurrences: number,
      lastOccurrence: string
    }
  ],
  recommendations: string[] // Derived from recurring failures
}
```

### MachineRisk

```javascript
{
  machineId: string,
  machineName: string,
  riskScore: number,         // 0-100
  isHighRisk: boolean,       // score > 70
  factors: {
    failureCount90d: number, // Failures in last 90 days
    daysSinceLastMaint: number,
    mtbfDeviationPct: number // % deviation from average MTBF
  },
  recommendation: {
    action: string,          // Suggested preventive action
    source: string,          // "SOP" or "Recent Resolution"
    reference: string        // SOP name or log entry reference
  } | null                   // null if insufficient data
}
```

### Risk Score Algorithm

The risk score is computed as a weighted combination of three factors, clamped to [0, 100]:

```
riskScore = clamp(
  (failureFrequencyScore * 0.4) +
  (maintenanceOverdueScore * 0.35) +
  (mtbfDeviationScore * 0.25),
  0, 100
)
```

Where:
- **failureFrequencyScore** = `min(failureCount90d / 5, 1) * 100` — normalized: 5+ failures = max score
- **maintenanceOverdueScore** = `min(daysSinceLastMaint / 90, 1) * 100` — normalized: 90+ days = max score
- **mtbfDeviationScore** = `min(abs(mtbfDeviationPct) / 50, 1) * 100` — normalized: 50%+ deviation = max score

Machines with fewer than 2 maintenance log entries are excluded from scoring and marked as "insufficient data."

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Machine Status Counts are Consistent

*For any* array of machines, the sum of operational count + under-maintenance count + faulted count SHALL equal the total machine count.

**Validates: Requirements 1.1**

### Property 2: KPI Computation Correctness

*For any* non-empty array of maintenance logs, the computed average MTTR SHALL equal the sum of all durations divided by the number of entries (rounded to one decimal), and total events SHALL equal the array length.

**Validates: Requirements 1.2**

### Property 3: Recent Logs are Sorted and Bounded

*For any* machine ID and any set of maintenance logs, the returned recent log entries SHALL be sorted by date in descending order and contain at most 10 entries, all belonging to the specified machine.

**Validates: Requirements 1.5**

### Property 4: Input Validation Rejects Invalid Queries

*For any* string that is empty, composed entirely of whitespace, or exceeds 500 characters, the validation function SHALL reject it. *For any* string of 1-500 characters containing at least one non-whitespace character, the validation function SHALL accept it.

**Validates: Requirements 2.7, 3.4, 6.9**

### Property 5: Conversation Context is Bounded

*For any* sequence of chat exchanges added to a session, the stored context SHALL never exceed 20 entries. When more than 20 exchanges exist, only the 20 most recent SHALL be retained.

**Validates: Requirements 2.6**

### Property 6: Maintenance Log Filtering

*For any* set of maintenance logs and a filter specifying a machine ID and/or date range, all returned logs SHALL match the machine ID (if specified) AND have dates within the inclusive date range (if specified).

**Validates: Requirements 6.2, 2.3**

### Property 7: Document Search Results are Ordered and Bounded

*For any* search query against a set of document sections, the returned results SHALL be ordered by relevance score in descending order, and the result count SHALL not exceed 3.

**Validates: Requirements 3.1**

### Property 8: Search Results Contain Required Citation Fields

*For any* search result returned by the Document Assistant, the result SHALL include a non-empty document name, a non-empty section heading, and a section index number.

**Validates: Requirements 3.2**

### Property 9: Report Aggregates Match Source Data

*For any* non-empty set of maintenance logs within a date range, the report's total events SHALL equal the number of matching logs, and the average repair time SHALL equal the mean duration of those logs.

**Validates: Requirements 4.2**

### Property 10: Recurring Failure Identification

*For any* set of maintenance logs, a failure is identified as recurring if and only if the same (machineId, faultType) pair appears more than once in the set. The recurring failures list SHALL contain exactly those pairs with count > 1.

**Validates: Requirements 4.3**

### Property 11: Date Range Validation

*For any* pair of dates, if the start date is after the end date, OR the difference between them exceeds 365 days, the validation SHALL reject the request. Otherwise, it SHALL accept.

**Validates: Requirements 4.7**

### Property 12: Risk Score Bounds and Threshold

*For any* machine with 2 or more maintenance log entries, the computed risk score SHALL be a number in the range [0, 100]. A machine SHALL be flagged as high-risk if and only if its score exceeds 70.

**Validates: Requirements 5.2, 5.3**

### Property 13: Risk Ranking is Sorted Descending

*For any* set of machines with computed risk scores, the ranked output list SHALL be sorted by risk score in descending order (highest risk first).

**Validates: Requirements 5.1**

### Property 14: Recommendation Includes All Risk Factors

*For any* machine recommendation where sufficient data exists (2+ log entries), the recommendation SHALL include the failure count in the last 90 days, days since last maintenance, and MTBF deviation percentage.

**Validates: Requirements 5.5**

### Property 15: Excel Parsing Preserves Structure

*For any* tabular data where the first row contains N column headers and subsequent rows contain N values each, parsing SHALL produce an array of objects where each object has exactly N keys matching the header values.

**Validates: Requirements 7.1, 7.3**

### Property 16: Parsed Documents Conform to Schema

*For any* successfully parsed document (Excel or DOCX), the output SHALL conform to the unified schema containing at minimum: an `id` field, a `fileName` field, and a content field, ensuring all system components can query via the same interface.

**Validates: Requirements 7.6**

## Error Handling

### Backend Error Strategy

| Scenario | HTTP Status | Response Body | Recovery |
|----------|-------------|---------------|----------|
| Missing data file at startup | 503 | `{ error: "Data file not found: {path}" }` | Log error, serve partial data |
| Corrupted Excel file | 503 | `{ error: "Failed to parse: {path}" }` | Log error, continue with other files |
| AI service unavailable | 503 | `{ error: "AI service unavailable" }` | Return error, frontend shows fallback |
| AI timeout (>30s) | 504 | `{ error: "AI request timed out" }` | Abort request, return timeout error |
| Invalid query (empty/>500 chars) | 400 | `{ error: "Query must be 1-500 characters" }` | Immediate rejection |
| Invalid date range | 400 | `{ error: "Invalid date range: {reason}" }` | Immediate rejection |
| Machine not found | 404 | `{ error: "Machine not found: {id}" }` | Return 404 |
| Internal server error | 500 | `{ error: "Internal server error" }` | Log stack trace, return generic error |

### Frontend Error Strategy

- **API unreachable**: Show error banner, retry up to 3 times with 5-second intervals
- **Loading states**: Show spinner/skeleton while fetching
- **Empty states**: Show informative messages when no data available
- **Input validation**: Client-side validation before submission with inline error messages
- **Session management**: Chat context stored in component state; lost on page refresh (acceptable for prototype)

### Error Response Format

All API errors follow a consistent JSON structure:

```javascript
{
  error: string,      // Human-readable error message
  code: string,       // Machine-readable error code (e.g., "VALIDATION_ERROR")
  details: object     // Optional additional context
}
```

## Testing Strategy

### Unit Tests

- **Data computation functions**: KPI calculation, risk scoring, recurring failure identification
- **Validation functions**: Input validation, date range validation
- **Data transformation**: Excel row-to-object mapping, DOCX section extraction
- **Report generation logic**: Aggregation, grouping, formatting

### Property-Based Tests

PBT is applicable to this feature because the core backend logic involves pure functions with clear input/output behavior — data filtering, scoring algorithms, aggregation, and validation.

**Library**: [fast-check](https://github.com/dubzzz/fast-check) (JavaScript property-based testing library)

**Configuration**:
- Minimum 100 iterations per property test
- Each test tagged with: `Feature: factory-assist-ai, Property {number}: {property_text}`

**Properties to implement**:
1. Machine status count consistency (Property 1)
2. KPI computation (Property 2)
3. Recent logs sorting and bounding (Property 3)
4. Input validation (Property 4)
5. Conversation context bounding (Property 5)
6. Maintenance log filtering (Property 6)
7. Document search ordering and bounding (Property 7)
8. Search result citation fields (Property 8)
9. Report aggregate correctness (Property 9)
10. Recurring failure identification (Property 10)
11. Date range validation (Property 11)
12. Risk score bounds and threshold (Property 12)
13. Risk ranking sort order (Property 13)
14. Recommendation risk factors (Property 14)
15. Excel parsing structure preservation (Property 15)
16. Parsed document schema conformance (Property 16)

### Integration Tests

- API endpoint smoke tests (all routes return expected status codes)
- Data file parsing with real xlsx/docx files
- Full request flow: frontend → API → data service → response
- AI service mock integration

### Manual Testing

- Visual inspection of dashboard layout and responsiveness
- Chat conversation flow and context continuity
- PDF report download and formatting
- Navigation and active state highlighting
