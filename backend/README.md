# Acoustic Silence Map Backend API

A FastAPI-based backend for collecting and analyzing acoustic noise data with geographic coordinates.

## Features

- ✅ SQLite database with SQLAlchemy ORM
- ✅ RESTful API endpoints
- ✅ Data validation with Pydantic
- ✅ CORS support for frontend integration
- ✅ Geographic filtering by bounds
- ✅ Statistics and analytics
- ✅ Error handling and logging
- ✅ Interactive API documentation

## Installation

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Run the server:
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`

Interactive API documentation (Swagger UI) is available at `http://localhost:8000/docs`

## API Endpoints

### Health Check
- `GET /health` - Check API and database health

### Data Management
- `POST /upload` - Upload a noise data point
- `GET /data` - Get all noise data (with pagination)
- `GET /data/{record_id}` - Get a specific record by ID
- `GET /data/bounds` - Get data within geographic bounds
- `DELETE /data/{record_id}` - Delete a specific record
- `DELETE /data` - Delete all data

### Statistics
- `GET /stats` - Get statistics about collected data

## Request Example

```bash
POST /upload
Content-Type: application/json

{
  "lat": 40.7128,
  "lon": -74.0060,
  "noise": 45.5,
  "label": "Traffic"
}
```

## Database

The database is automatically created as `acoustic_data.db` in the backend directory when the server starts.

## Development

For development with auto-reload:
```bash
uvicorn main:app --reload
```

For production, use a production ASGI server like Gunicorn with Uvicorn workers.



