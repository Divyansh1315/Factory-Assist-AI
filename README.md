# FactoryAssist AI

**AI-Powered Manufacturing Intelligence** — Smarter insights for manufacturing operations.

FactoryAssist AI is a full-stack web application that gives maintenance and operations teams a
natural-language interface to their factory data. It ingests maintenance logs, machine registries,
and standard operating procedures, then uses a retrieval-augmented generation (RAG) pipeline to
answer questions, surface recommendations, and generate reports.

> This is an independent portfolio project built to demonstrate full-stack and applied-AI
> engineering. All sample data is synthetic and used for demonstration purposes only.

## Features

- **AI Copilot** — Conversational assistant for maintenance and operations questions, grounded in
  the uploaded knowledge base.
- **Document Assistant** — Ask questions against SOPs and manuals (DOCX ingestion with chunking).
- **Operations Center** — Dashboard view of machines, statuses, and maintenance activity.
- **Smart Recommendations** — Surfaced maintenance and reliability suggestions.
- **Report Generator** — On-demand PDF reports for selected date ranges.
- **Authentication** — JWT-based login with a one-click demo mode for quick evaluation.
- **Light / Dark theme** and responsive layout.

## Tech Stack

| Layer      | Technology                                        |
| ---------- | ------------------------------------------------- |
| Frontend   | React 19, Vite, React Router                      |
| Backend    | Node.js, Express 5                                |
| AI / RAG   | AWS Bedrock, FAISS vector search, LangChain splitters |
| Data       | In-memory ingestion from Excel (`xlsx`) and DOCX (`mammoth`) |
| Reports    | PDFKit                                            |
| Auth       | JSON Web Tokens, bcrypt                           |

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Installation

```bash
npm install
```

### Configuration

Copy the example environment file and fill in your own values:

```bash
cp .env.example .env
```

AWS Bedrock credentials are optional for local evaluation — the app falls back to mock AI responses
when they are not configured.

### Run (development)

```bash
npm run dev
```

### Build (production)

```bash
npm run build
npm start
```

### Test

```bash
npm test
```

## Demo Mode

The login screen includes a **"Try Demo"** option that signs you in as a guest with no credentials
required, so the application can be explored without setup.

## Project Structure

```
.
├── server/            # Express API, services, and RAG pipeline
│   ├── routes/        # API endpoints (auth, chat, documents, reports, ...)
│   └── services/      # AI orchestration, data ingestion, report generation
├── src/               # React single-page application
│   ├── pages/         # Dashboard, Chat, Documents, Reports, Recommendations
│   ├── components/    # Shared UI and copilot components
│   └── context/       # Auth, theme, and app context providers
├── public/            # Static assets
└── scripts/           # Run / build helpers
```

## Notes

- Sample machine data, maintenance logs, and SOP documents included in this repository are synthetic
  and intended only to demonstrate the application's capabilities.
- This project is not affiliated with or endorsed by any manufacturer or employer.

## License

Released under the ISC License. See `package.json` for details.
