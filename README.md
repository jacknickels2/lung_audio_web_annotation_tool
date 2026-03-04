# Lung Audio Web Annotation Tool

A locally-hosted web application for annotating lung audio samples (breath sounds, wheezes, noise) on an interactive waveform + spectrogram display. Designed for research teams where an administrator assigns audio to annotators who label events visually and audibly.

---

## ⚠️ Security Notice

**Before deployment, please review [SECURITY.md](SECURITY.md) for important security guidelines.**

Quick security checklist:
- [ ] Change default admin password in `.env`
- [ ] Update `SECRET_KEY` with a random value
- [ ] Configure `CORS_ORIGINS` for production (not `*`)
- [ ] Enable HTTPS for production deployments
- [ ] Review backup procedures

---

## Features

| Feature                  | Description                                                     |
| ------------------------ | --------------------------------------------------------------- |
| **Login system**         | JWT-based authentication with admin and annotator roles         |
| **Project management**   | Admin creates projects, uploads audio files, assigns annotators |
| **Interactive waveform** | Waveform + spectrogram visualization via wavesurfer.js          |
| **Drag-to-annotate**     | Click and drag on the waveform to create labeled time regions   |
| **4 annotation classes** | Breath, Wheeze, Noise, Background — keyboard shortcuts 1-4      |
| **Real-time validation** | Warnings for unusual durations, impossible overlaps, etc.       |
| **AI suggestions**       | Optional integration with an external AI prediction API         |
| **Progress tracking**    | Per-annotator progress bars, auto-completion detection          |
| **Export**               | JSON and CSV export of all annotations for model training       |
| **Completion message**   | Annotator sees a success screen when all samples are done       |

---

## Quick Start

### Initial Setup

1. **Copy environment template:**
   ```bash
   cp .env.example .env
   ```

2. **Edit `.env` and update:**
   - `SECRET_KEY` - Generate with: `python -c "import secrets; print(secrets.token_urlsafe(32))"`
   - `ADMIN_PASSWORD` - Set a strong password
   - `CORS_ORIGINS` - Set your domain for production

3. **Start the application** (choose one method below)

### Option 1: Docker Compose (recommended for deployment)

```bash
docker compose up --build
```

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:8000
- **API Docs:** http://localhost:8000/docs

### Option 2: Local Development

**Prerequisites:** Python 3.10+, Node.js 18+

**Windows:**

```
start.bat
```

**macOS/Linux:**

```bash
chmod +x start.sh
./start.sh
```

### Option 3: Manual Start

```bash
# Terminal 1 — Backend
cd backend
python -m venv venv
venv\Scripts\activate       # Windows
⚠️ **Security Warning**: Change these immediately!

| Role  | Username | Password                       |
| ----- | -------- | ------------------------------ |
| Admin | `admin`  | Set in `.env` (ADMIN_PASSWORD) |

The admin account is created automatically on first startup using credentials from `.env`.

---

## Configuration (.env)

See `.env.example` for a complete template. Key settings:

```env
# Security - CHANGE THESE!
SECRET_KEY=your-random-secret-key-here
ADMIN_PASSWORD=YourSecurePassword123!

# CORS - Set to your domain in production
CORS_ORIGINS=https://yourdomain.com

# Database
DATABASE_URL=sqlite:///./data/annotations.dbssword   |
| ----- | -------- | ---------- |
| Admin | `admin`  | `admin123` |

Change these in `.env` before first run. The admin account is created automatically on first startup.

---

## Configuration (.env)

```env
SECRET_KEY=change-me-to-a-random-secret-key-in-production
DATABASE_URL=sqlite:///./data/annotations.db
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123

# AI Model API (optional)
AI_API_ENABLED=false
AI_API_URL=http://localhost:8001/predict
AI_API_TIMEOUT=30
```

---

## AI Model Integration

When `AI_API_ENABLED=true`, annotators with AI access can click **"AI Suggest"** to get prediction overlays. The backend sends a POST request to `AI_API_URL` with:

```json
{
  "sample_id": 42,
  "filename": "1/abc123.wav",
  "original_filename": "patient_001_lung.wav"
}
```

Your model API should return:

```json
{
  "predictions": [
    {
      "label": "wheeze",
      "start_time": 3.5,
      "end_time": 4.2,
      "confidence": 0.87
    },
    {
      "label": "breath",
      "start_time": 1.0,
      "end_time": 2.5,
      "confidence": 0.95
    }
  ]
}
```

AI access is configurable **per-user** in the admin panel.

---

## Annotation Classes

| Class          | Keyboard | Color  | Description                 |
| -------------- | -------- | ------ | --------------------------- |
| **Breath**     | `1`      | Blue   | Inhale/exhale sounds        |
| **Wheeze**     | `2`      | Red    | Wheezing/whistling sounds   |
| **Noise**      | `3`      | Yellow | Speech, coughing, artifacts |
| **Background** | `4`      | Gray   | Silence / ambient noise     |

---

## Validation Rules

The system automatically warns annotators about:

- ⚠️ **Wheeze < 0.1s** or **> 10s** — unusual duration
- ⚠️ **Breath < 0.2s** or **> 15s** — unusual duration
- ⛔ **Background overlapping Breath/Wheeze** — contradictory
- ⚠️ **Noise overlapping Breath/Wheeze** — suspicious overlap
- ⛔ **Zero or negative duration** — invalid annotation

---

## Keyboard Shortcuts

| Key        | Action                  |
| ---------- | ----------------------- |
| `Space`    | Play / Pause            |
| `1`        | Select Breath class     |
| `2`        | Select Wheeze class     |
| `3`        | Select Noise class      |
| `4`        | Select Background class |
| `Ctrl + →` | Next sample             |
| `Ctrl + ←` | Previous sample         |

---

## Workflow

### Admin

1. Log in → Admin Panel
2. Create a project
3. Upload audio files (.wav, .mp3, .flac, .ogg)
4. Create annotator user accounts
5. Assign annotators to the project
6. Monitor progress in the project stats panel
7. Export annotations as JSON/CSV when complete

### Annotator

1. Log in → see assigned projects
2. Select a project → annotation workspace opens
3. Select a class (1-4 keys), drag on waveform to annotate
4. Review annotations in sidebar, fix any warnings
5. Click "Mark Complete & Next" to advance
6. When all samples are done → completion screen

---

## Project Structure

```
├── .env                    # Configuration
├── docker-compose.yml      # Docker deployment
├── start.bat / start.sh    # One-click dev launchers
├── backend/
│   ├── main.py             # FastAPI application entry
│   ├── config.py           # Settings from .env
│   ├── database.py         # SQLAlchemy setup
│   ├── models.py           # Database models
│   ├── schemas.py          # Pydantic request/response schemas
│   ├── auth.py             # JWT authentication
│   ├── seed.py             # Initial admin user creation
│   └── routes/
│       ├── auth_routes.py
│       ├── user_routes.py
│       ├── project_routes.py
│       └── annotation_routes.py
├── frontend/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── api.js          # API client
│       ├── context/
│       │   └── AuthContext.jsx
│       ├── components/
│       │   ├── Navbar.jsx
│       │   ├── WaveformViewer.jsx
│       │   ├── LabelSelector.jsx
│       │   └── AnnotationList.jsx
│       ├── pages/
│       │   ├── LoginPage.jsx
│       │   ├── ProjectsPage.jsx
│       │   ├── AnnotationPage.jsx
│       │   └── AdminDashboard.jsx
│       └── styles/
│           └── global.css
```

---

## Tech Stack

- **Backend:** Python 3.11, FastAPI, SQLAlchemy, SQLite, JWT auth
- **Frontend:** React 18, Vite, wavesurfer.js 7, lucide-react icons
- **Deployment:** Docker Compose (nginx + uvicorn)
