# Requirements Document

## Introduction

FactoryAssist AI is a Smart Manufacturing Maintenance system for Uno Minda Limited, built as an AWS AI Hackathon prototype. The system provides a unified AI-powered platform that enables maintenance engineers, production engineers, plant managers, and reliability teams to access actionable insights from maintenance data, SOPs, and OEM manuals through a natural language interface, automated reporting, and predictive analytics dashboard.

## Glossary

- **Dashboard**: The executive-level web interface displaying real-time KPIs and machine health status
- **Chat_Engine**: The AI-powered natural language interface that answers maintenance-related questions
- **Document_Assistant**: The RAG-based retrieval system that searches uploaded SOPs and manuals with citations
- **Report_Generator**: The automated system that produces weekly maintenance summary reports
- **Recommendation_Engine**: The analytics system that provides proactive maintenance suggestions
- **Backend_API**: The Node.js server that orchestrates data access, AI inference, and client communication
- **Data_Ingestion_Service**: The module responsible for parsing and indexing Excel and DOCX files
- **Machine**: A piece of factory equipment tracked in the machines inventory
- **Maintenance_Log**: A historical record of maintenance activity performed on a machine
- **SOP**: Standard Operating Procedure document describing maintenance steps for a specific machine
- **MTTR**: Mean Time To Repair — average time taken to fix a failed machine
- **MTBF**: Mean Time Between Failures — average time between consecutive failures
- **KPI**: Key Performance Indicator — a measurable value demonstrating operational effectiveness
- **RAG**: Retrieval-Augmented Generation — an AI technique combining document retrieval with generative responses

## Requirements

### Requirement 1: Executive Dashboard — Machine Health Overview

**User Story:** As a Plant Manager, I want to see a real-time overview of all machine health statuses and key maintenance KPIs, so that I can make informed decisions about factory operations at a glance.

#### Acceptance Criteria

1. WHEN the Dashboard is loaded, THE Dashboard SHALL display the total count of machines, count of machines with status "Operational", and count of machines with status "Under Maintenance" or "Faulted", where all counts are non-negative integers derived from the machines data source.
2. WHEN the Dashboard is loaded, THE Dashboard SHALL display KPI cards showing average MTTR in hours (rounded to one decimal place), average MTBF in hours (rounded to one decimal place), and total maintenance events as an integer count, all computed from the maintenance log data.
3. WHEN a machine status changes in the data source, THE Dashboard SHALL reflect the updated status within the same user session upon page refresh without requiring a new login or cache clearance.
4. THE Dashboard SHALL display a machine list showing each machine's name (up to 100 characters), type, location, and current status, with a maximum of 500 machines rendered in a scrollable view.
5. WHEN a user selects a machine from the list, THE Dashboard SHALL display the 10 most recent maintenance history entries for that machine, each showing the maintenance date, type of maintenance performed, and duration in hours.
6. IF the Backend_API is unreachable, THEN THE Dashboard SHALL display an error message indicating the data cannot be loaded and SHALL retry the connection automatically up to 3 times with a 5-second interval between attempts before showing the final error state.
7. IF the maintenance log data source contains no records, THEN THE Dashboard SHALL display the KPI cards with values of zero and show a message indicating no maintenance history is available.
8. IF a user selects a machine that has no maintenance history entries, THEN THE Dashboard SHALL display a message indicating no maintenance records exist for the selected machine.

### Requirement 2: AI Maintenance Chat — Natural Language Knowledge Assistant

**User Story:** As a Maintenance Engineer, I want to ask maintenance-related questions in natural language, so that I can quickly find answers without manually searching through logs and documents.

#### Acceptance Criteria

1. WHEN the user submits a natural language question of up to 500 characters, THE Chat_Engine SHALL return a relevant answer derived from maintenance logs, machine data, and uploaded SOPs within 30 seconds.
2. WHEN the Chat_Engine generates a response, THE Chat_Engine SHALL include a citation indicating the source document name or data table name from which the answer was derived.
3. WHEN the user asks about a specific machine's maintenance history by providing a machine identifier present in the knowledge base, THE Chat_Engine SHALL retrieve and summarize relevant maintenance log entries for that machine, ordered by most recent first.
4. WHEN the user asks a question with no relevant information in the knowledge base, THE Chat_Engine SHALL respond with a message indicating that no matching information was found and suggesting the user rephrase the question or contact a supervisor.
5. IF the AI service is unavailable, THEN THE Chat_Engine SHALL display a fallback message informing the user that the service is temporarily unavailable and retain the user's submitted question so it can be resubmitted without retyping.
6. THE Chat_Engine SHALL preserve conversation context for up to 20 prior exchanges within a single session so that follow-up questions can reference prior exchanges.
7. IF the user submits an empty question or a question exceeding 500 characters, THEN THE Chat_Engine SHALL display a validation message indicating the allowed input length and prevent submission.
8. WHEN the user asks about a machine identifier that does not exist in the knowledge base, THE Chat_Engine SHALL respond with a message indicating that the specified machine was not found in available records.

### Requirement 3: Document Assistant — SOP Search with Citations

**User Story:** As a Maintenance Engineer, I want to search uploaded SOPs and manuals using natural language queries, so that I can quickly find the correct procedure without reading entire documents.

#### Acceptance Criteria

1. WHEN the user submits a search query of 1 to 500 characters, THE Document_Assistant SHALL return the top 3 most relevant sections from uploaded SOP and manual documents within 5 seconds.
2. WHEN the Document_Assistant returns results, THE Document_Assistant SHALL include the document name, section heading, and page or section number as a citation for each result.
3. IF no documents match the user query with a relevance score above the retrieval threshold, THEN THE Document_Assistant SHALL display a message indicating that no matching documents were found and suggest refining the query.
4. IF the user submits an empty or whitespace-only search query, THEN THE Document_Assistant SHALL display a message indicating that a valid search query is required without performing a search.
5. THE Data_Ingestion_Service SHALL parse DOCX files and extract text content for indexing, preserving section headings as metadata for citation references.
6. THE Data_Ingestion_Service SHALL support the three provided SOP documents (Hydraulic Press, CNC Machine, Conveyor Belt).
7. WHEN a new document is uploaded, THE Data_Ingestion_Service SHALL index the document content and make it searchable within the same session within 10 seconds for documents up to 50 pages.
8. IF a document upload fails due to an unsupported format or file exceeding 10 MB, THEN THE Data_Ingestion_Service SHALL display a message indicating the reason for failure and retain any previously indexed documents unchanged.

### Requirement 4: Report Generator — Automated Maintenance Reports

**User Story:** As a Production Engineer, I want the system to auto-generate weekly maintenance summary reports, so that I save time on manual report building and have consistent reporting.

#### Acceptance Criteria

1. WHEN the user requests a report for a specified date range, THE Report_Generator SHALL produce a maintenance summary covering that period within 30 seconds of the request.
2. THE Report_Generator SHALL include in each report: total maintenance events, breakdown by machine, average repair time (displayed in hours), and recurring issues identified.
3. WHEN generating a report, THE Report_Generator SHALL identify recurring failures defined as the same fault type occurring on the same machine more than once within the reporting period.
4. THE Report_Generator SHALL structure the report with a summary section (totals and averages), a details-by-machine section (tabular breakdown per machine), and a recommendations section that lists suggested actions derived from the recurring failures identified in criterion 3.
5. WHEN the user requests a report and no maintenance data exists for the specified period, THE Report_Generator SHALL generate a report indicating no maintenance events were recorded.
6. THE Report_Generator SHALL allow the user to download the generated report as a PDF or view it in the browser.
7. IF the user submits a date range where the start date is after the end date or the range exceeds 365 days, THEN THE Report_Generator SHALL reject the request and display an error message indicating the invalid date range.

### Requirement 5: Smart Recommendations — Proactive Maintenance Suggestions

**User Story:** As a Reliability Engineer, I want the system to proactively identify machines at risk of failure and suggest preventive actions, so that unplanned downtime is reduced.

#### Acceptance Criteria

1. WHEN the Dashboard is loaded, THE Recommendation_Engine SHALL display a ranked list of all machines sorted by failure risk score from highest to lowest, based on maintenance history from the most recent 90-day window.
2. THE Recommendation_Engine SHALL calculate a failure risk score on a scale of 0 to 100 for each machine based on: frequency of past failures within the last 90 days, number of days since last completed maintenance, and percentage deviation from that machine's average MTBF.
3. WHEN a machine's calculated risk score exceeds 70 out of 100, THE Recommendation_Engine SHALL flag that machine with a distinct visual indicator (such as a color-coded badge or icon) on the Dashboard distinguishing it from lower-risk machines.
4. WHEN a machine is flagged as high-risk (risk score above 70), THE Recommendation_Engine SHALL provide a recommended preventive action by matching the machine's fault type to the corresponding SOP document or, if no SOP match exists, by citing the most recent successful resolution from maintenance logs.
5. WHEN the user views a recommendation, THE Recommendation_Engine SHALL display the contributing risk factors including: the number of failures in the last 90 days, the number of days since last maintenance, and the MTBF deviation percentage that produced the risk score.
6. IF fewer than 2 maintenance log entries exist for a machine within the available history, THEN THE Recommendation_Engine SHALL display a message for that machine indicating that no recommendation is available due to limited data.
7. IF no machine in the inventory has a risk score exceeding 70, THEN THE Recommendation_Engine SHALL display a message indicating that no machines are currently at high risk.

### Requirement 6: Backend API — Data Access and AI Orchestration

**User Story:** As a developer, I want a Node.js backend API that serves data from Excel/DOCX files and orchestrates AI responses, so that the React frontend has a reliable data source.

#### Acceptance Criteria

1. THE Backend_API SHALL expose RESTful endpoints for retrieving machine inventory data from the machines Excel file and return results as a JSON array.
2. THE Backend_API SHALL expose RESTful endpoints for retrieving maintenance log data with support for filtering by machine identifier and date range specified as ISO 8601 date strings (start and end, inclusive).
3. THE Backend_API SHALL expose an endpoint that accepts natural language queries of up to 500 characters and returns an AI-generated JSON response within 30 seconds, where each response includes a citations array identifying the source file name and relevant text excerpt used to produce the answer.
4. THE Data_Ingestion_Service SHALL parse the machines.xlsx file and the maintenance_logs.xlsx file at server startup and hold the data in memory.
5. THE Data_Ingestion_Service SHALL parse DOCX files from the Uploaded Docs directory and extract text content at server startup.
6. IF a requested data file is missing or corrupted at startup, THEN THE Backend_API SHALL return an HTTP error status code with a JSON body containing an error message indicating which file could not be loaded and the nature of the failure.
7. WHILE in production mode, THE Backend_API SHALL serve the React frontend build output as static files.
8. IF the AI service is unavailable or the response exceeds 30 seconds, THEN THE Backend_API SHALL return an HTTP error status code with a JSON body containing an error message indicating the AI service could not fulfill the request.
9. IF the natural language query endpoint receives an empty query or a query exceeding 500 characters, THEN THE Backend_API SHALL return an HTTP 400 status code with a JSON body containing an error message indicating the validation failure.

### Requirement 7: Data Ingestion — File Parsing and Indexing

**User Story:** As a system, I need to parse Excel spreadsheets and Word documents into structured data, so that all system components can access factory information programmatically.

#### Acceptance Criteria

1. THE Data_Ingestion_Service SHALL parse Excel files (.xlsx) into structured JSON arrays preserving all columns and rows.
2. THE Data_Ingestion_Service SHALL parse Word documents (.docx) into plain text preserving paragraph structure.
3. WHEN parsing an Excel file, THE Data_Ingestion_Service SHALL use the first row as column headers and subsequent rows as data records.
4. WHEN parsing a DOCX file, THE Data_Ingestion_Service SHALL segment the text by headings to create searchable sections, where each section contains the heading text and all paragraph text until the next heading.
5. IF a file cannot be parsed due to format errors, THEN THE Data_Ingestion_Service SHALL log the error with the file path and error description and continue operation without crashing.
6. FOR ALL parsed documents, THE Data_Ingestion_Service SHALL produce a consistent internal representation as JSON objects that the Chat_Engine and Document_Assistant can query via a unified search interface.

### Requirement 8: User Interface — Navigation and Layout

**User Story:** As any user, I want a clear and intuitive interface with easy navigation between the dashboard, chat, document search, reports, and recommendations, so that I can efficiently access the tool I need.

#### Acceptance Criteria

1. THE application SHALL provide a persistent navigation bar with links to: Dashboard, AI Chat, Document Search, Reports, and Recommendations.
2. WHEN the user clicks a navigation link, THE application SHALL display the corresponding view without a full page reload using client-side routing.
3. THE application SHALL be responsive and usable on desktop screens with a minimum viewport width of 1024 pixels.
4. THE application SHALL display the FactoryAssist AI branding and Uno Minda Limited identity in the header area visible on all views.
5. WHEN any view is loading data from the Backend_API, THE application SHALL display a loading spinner or skeleton UI to inform the user that content is being fetched.
6. THE application SHALL use consistent visual styling (colors, typography, spacing) across all views for a cohesive user experience.
7. WHEN navigating between views, THE application SHALL highlight the currently active navigation item to indicate the user's location within the app.
