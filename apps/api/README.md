# API (FastAPI) Scaffold

This folder is the backend service split by feature ownership.

## Run locally

From `apps/api`, with a Python 3.11 virtual environment:

```bash
uvicorn src.app:app --reload --port 8100

# Pipeline workers, one per terminal:
python -m src.services.ocr.run_worker   # nlp, embedding, compliance, notification, rag, llm, export
```

Health check:

```bash
GET http://localhost:8100/health
```
