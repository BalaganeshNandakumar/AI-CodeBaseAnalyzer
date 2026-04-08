# CodeLens

AI-powered codebase understanding tool.

## Architecture

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS
- **Backend**: Python 3.11 + FastAPI + Uvicorn
- **AI**: Anthropic Claude API (claude-sonnet-4-20250514)
- **Parsing**: tree-sitter
- **Storage**: SQLite + Redis cache

## Quick Start

### 1. Start Redis (Docker)

```bash
cd codelens
docker-compose up -d
```

### 2. Setup Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Copy environment file and add API key
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY

# Run server
uvicorn main:app --reload
```

### 3. Setup Frontend

```bash
cd frontend

# Install dependencies
npm install

# Run dev server
npm run dev
```

### 4. Open in Browser

Navigate to `http://localhost:5173`

## Project Structure

```
codelens/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── models.py            # SQLModel tables
│   ├── routers/             # API endpoints
│   │   ├── ingest.py        # Repository ingestion
│   │   ├── files.py         # File tree & analysis
│   │   ├── explain.py       # AI explanations (SSE)
│   │   ├── docs.py          # Documentation generation
│   │   ├── chat.py          # AI chat
│   │   └── graph.py         # Dependency graph
│   ├── services/
│   │   ├── parser.py        # tree-sitter parsing
│   │   ├── claude.py        # Anthropic API wrapper
│   │   ├── cache.py         # Redis caching
│   │   └── metrics.py       # Code metrics
│   └── data/                # SQLite database
│
├── frontend/
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── hooks/           # Custom hooks
│   │   ├── api/             # API client
│   │   └── App.tsx          # Main app
│   └── package.json
│
└── docker-compose.yml       # Redis service
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ingest` | Ingest GitHub repo or ZIP |
| GET | `/api/ingest/{job_id}` | Get ingest job status |
| GET | `/api/files/projects/{id}/tree` | Get project file tree |
| GET | `/api/files/{hash}` | Get file analysis |
| POST | `/api/explain` | AI explain file (SSE stream) |
| POST | `/api/explain/function` | AI explain function (SSE) |
| POST | `/api/docs/generate` | Generate docs (SSE stream) |
| POST | `/api/chat` | Chat about file (SSE stream) |
| GET | `/api/graph/{project_id}` | Get dependency graph |

## Features

- **File Tree**: Virtualized sidebar handling 10k+ files
- **Analysis Panel**: 3-tab view (Overview, Functions, Docs)
- **AI Streaming**: Real-time SSE streaming for explanations
- **Chat**: Conversational AI about specific files
- **Documentation**: Auto-generated Markdown docs
- **Metrics**: LOC, complexity, function counts
- **Dark Mode**: System preference detection

## Keyboard Shortcuts

- `Cmd+P`: Fuzzy file search
- `Cmd+K`: Command palette

## Environment Variables

### Backend (.env)

```env
ANTHROPIC_API_KEY=your_key_here
REDIS_HOST=localhost
REDIS_PORT=6379
DATABASE_URL=sqlite:///./data/codelens.db
```

## Development

### Running Tests

```bash
# Backend
cd backend
pytest

# Frontend
cd frontend
npm test
```

### Building for Production

```bash
# Backend
cd backend
pip install -r requirements.txt

# Frontend
cd frontend
npm run build
```

## License

MIT
