# 🤖 Agentic AI Contributor (MERN Stack Edition)

An autonomous AI agent that takes a GitHub issue from approved Go repositories, understands the codebase, plans and implements a fix, validates the changes, and generates a PR-ready output — all powered by a premium **MERN Stack** (MongoDB, Express, React, Node.js) web interface.

## Architecture

```
Input: GitHub Issue URL (via React Frontend)
  │
  ▼
┌─────────────────────────────────────────────────────┐
│              BACKEND (Node.js / Express)             │
│                                                     │
│  Phase 1: Issue Analysis ──────────────────────┐    │
│  Phase 2: Repository Setup                     │    │
│  Phase 3: Codebase Understanding               │    │
│  Phase 4: Code Search (ReAct Loop) ◄───┐       │    │
│  Phase 5: Fix Planning                 │       │    │
│  Phase 6: Code Implementation (ReAct) ─┤       │    │
│  Phase 7: Validation ──────────────────┤       │    │
│  Phase 8: PR Generation                        │    │
│                                                │    │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐ │    │
│  │ MongoDB  │  │  GenAI   │  │ Tools Mgmt   │ │    │
│  │ (Atlas)  │  │(Gemini)  │  │(Go, Git, API)│ │    │
│  └──────────┘  └──────────┘  └──────────────┘ │    │
└─────────────────────────────────────────────────┘    │
  │                                                     │
  ▼                                                     │
┌─────────────────────────────────────────────────┐    │
│                 REACT FRONTEND                   │    │
│                                                  │    │
│  🎨 Premium Vanilla CSS Design                   │    │
│  📊 Dashboard for Past Runs                      │    │
│  🔄 Live Terminal Streaming                      │    │
│  📝 Diff Viewer & PR Summary Output              │    │
└─────────────────────────────────────────────────┘    
```

### Key Design Decisions

| Decision | Rationale |
|---|---|
| **MERN Stack Migration** | Moved from a CLI Python tool to a fully interactive, web-based platform. |
| **MongoDB Atlas** | Cloud storage for agent run state, ensuring persistence across sessions. |
| **Glassmorphism UI** | Premium, modern aesthetic using Vanilla CSS (no Tailwind, per strict requirements). |
| **Gemini + Groq** | 100% free. Node SDK used for Gemini, with native fetch fallback to Groq. |
| **Live Polling** | Frontend polls the Express backend to give the user a real-time console view of the Agent's brain. |

## Quick Start

### Prerequisites
- **Node.js 18+**
- **Go 1.21+** (`winget install -e --id GoLang.Go`)
- **Git**
- **MongoDB Atlas Cluster** (Free Tier)

### Setup (5 minutes)

#### 1. Environment Variables
Copy `.env.example` to `.env` in the root directory:
```bash
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/agentic-db?retryWrites=true&w=majority
GEMINI_API_KEY=your-key-here
```

#### 2. Start the Backend
```bash
cd backend
npm install
npm run dev
```
*(Server runs on `http://localhost:5000`)*

#### 3. Start the Frontend
Open a new terminal:
```bash
cd frontend
npm install
npm run dev
```
*(App runs on `http://localhost:5173`)*

## Usage
1. Open your browser to `http://localhost:5173`.
2. Paste a GitHub issue URL from an approved repository (e.g., `https://github.com/gin-gonic/gin/issues/123`).
3. Click "Run Agent".
4. Watch the live console as the agent clones the repo, analyzes the issue, writes the fix, and runs `go build` to validate.
5. Review the final generated Pull Request Title, Body, and Code Diff.

## Approved Repositories
The system is built to safely clone and analyze these repositories:
- `gin-gonic/gin`
- `spf13/cobra`
- `go-playground/validator`
- `golangci/golangci-lint`

## Project Structure
```
agentic-go-contributor/
├── .env
├── README.md
│
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── server.ts             # Express entry point
│       ├── models/Run.ts         # Mongoose schema
│       ├── agent/
│       │   ├── orchestrator.ts   # Main pipeline logic
│       │   └── llm.ts            # Gemini/Groq wrapper
│       └── tools/
│           └── github.ts         # GitHub API wrapper
│
└── frontend/
    ├── package.json
    └── src/
        ├── App.tsx               # Dashboard & Run Detail views
        ├── main.tsx              # React entry point
        └── index.css             # Premium Vanilla CSS styling
```

## License
MIT License
