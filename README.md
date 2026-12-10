# SpaceBook — Campus Study Room & Equipment Booking System

**CAK3EAB3 Komputasi Awan dan Terdistribusi (Tugas 9–13)**

SpaceBook is a lightweight cloud-ready web application consisting of an **HTML/CSS/JavaScript frontend** and a **Python Flask HTTP REST API backend** that persists all entities in a structured **JSON / dictionary (`dict`)** store without an external database, following **Twelve-Factor App** principles (**Codebase**, **Dependencies**, and **Config**).

## Project Structure

```text
spacebook-cloud-app/
├── backend/
│   ├── app.py              # Flask HTTP REST API (Auth, 4-entity CRUD, Multi-entity Booking & Dashboard)
│   ├── config.py           # Twelve-Factor Factor III environment configuration loader
│   ├── .env.example        # Development environment variable template
│   ├── store.py            # Hardcoded initial Python dict & JSON persistence helpers
│   ├── test_api.py         # Automated API & config unit/integration tests
│   └── requirements.txt    # Explicit Python dependencies (Flask, python-dotenv, gunicorn)
├── frontend/
│   ├── index.html          # Login, Register, Dashboard, Booking & Admin CRUD views
│   ├── team.html           # Team Members profile page (Tugas 12)
│   ├── styles.css          # High-fidelity UI (#2563EB, #0F172A, #F8FAFC)
│   ├── config.js           # Front-end environment configuration (APP_ENV, API_BASE_URL)
│   ├── app.js              # HTTP fetch() client + Vercel JSON demo fallback
│   └── package.json        # Explicit Front-End package & script manifest
├── .gitignore
└── README.md
```

## Twelve-Factor Principles Implemented (Tugas 13)

1. **Codebase:** Tracked in one unified Git repository (`adrianernest/spacebook-cloud-app`), deployed across development and production environments.
2. **Dependencies:** Explicitly declared in `backend/requirements.txt` (isolated via Python `venv`) and `frontend/package.json` (`serve`).
3. **Config:** Separated from application code via environment variables (`backend/config.py` + `backend/.env.example`) and `frontend/config.js`.

## Running Locally

### 1. Start the Backend (Port 5000)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python app.py
```

### 2. Start the Frontend (Port 8080)
In a second terminal:
```bash
cd frontend
python -m http.server 8080
```
Open `http://127.0.0.1:8080` in your browser.

### 3. Run Automated Tests
```bash
cd backend
python -m unittest test_api.py -v
```
