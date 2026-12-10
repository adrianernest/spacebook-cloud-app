# SpaceBook — Campus Study Room & Equipment Booking System

**CAK3EAB3 Komputasi Awan dan Terdistribusi (Tugas 9–11)**

SpaceBook is a lightweight cloud-ready web application consisting of an **HTML/CSS/JavaScript frontend** and a **Python Flask HTTP REST API backend** that persists all entities in a structured **JSON / dictionary (`dict`)** store without an external database.

## Project Structure

```text
spacebook-cloud-app/
├── backend/
│   ├── app.py              # Flask HTTP REST API (Auth, 4-entity CRUD, Multi-entity Booking & Dashboard)
│   ├── store.py            # Hardcoded initial Python dict & JSON persistence helpers
│   ├── test_api.py         # Automated API unit/integration tests
│   └── requirements.txt    # Python dependencies (Flask)
├── frontend/
│   ├── index.html          # Login, Register, Dashboard, Booking & Admin CRUD views
│   ├── styles.css          # High-fidelity UI (#2563EB, #0F172A, #F8FAFC)
│   └── app.js              # HTTP fetch() client talking to http://127.0.0.1:5000/api
├── .gitignore
└── README.md
```

## Features & Entities (No Database — JSON/Dict)

- **4 Entities with Full CRUD:** `User`, `Room`, `Equipment`, `Booking`
- **Multi-Entity Backend Operations:**
  - `POST /api/bookings` validates `User`, `Room.is_available`, and `Equipment.quantity_available`, creates a `Booking`, and updates `Room` & `Equipment` state atomically.
  - `PUT /api/bookings/<id>` (`status="cancelled"`) & `DELETE /api/bookings/<id>` automatically restore room availability and equipment stock.
  - `GET /api/dashboard` aggregates summary metrics and joins `Booking` with `User`, `Room`, and `Equipment`.
- **Committed UI Flows:** `Login` (`POST /api/auth/login`), `Register` (`POST /api/auth/register`), and `Dashboard`.

## Running Locally

### 1. Start the Backend (Port 5000)
```bash
cd backend
pip install -r requirements.txt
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
