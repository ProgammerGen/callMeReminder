# Backend - Call Me Reminder API

FastAPI backend for the Call Me Reminder application.

## Setup

1. Create a virtual environment:
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Create a `.env` file in the project root (this repo includes a starter `.env`).

4. Start the server:
```bash
uvicorn app.main:app --reload --port 8000
```

## API Documentation

Once the server is running:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Testing

Run tests with pytest:
```bash
pytest
```

## Database

This project uses SQLite. Tables are auto-created on app startup.


