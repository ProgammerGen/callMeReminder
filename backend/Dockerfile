FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Install build deps
RUN apt-get update \
    && apt-get install -y --no-install-recommends gcc build-essential libpq-dev && rm -rf /var/lib/apt/lists/*

# Install python deps
COPY backend/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

# Copy backend source
COPY backend/ /app/backend/
WORKDIR /app/backend

EXPOSE 8000

# Default DB location is /data/reminders.db (mounted from compose)
ENV DATABASE_URL="sqlite+aiosqlite:////data/reminders.db"
ENV BACKEND_URL="http://localhost:8000"
ENV FRONTEND_URL="http://localhost:3000"
ENV WS_ENABLED="false"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000" , "--reload"]
