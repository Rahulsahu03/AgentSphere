from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_pipeline_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

def test_ingest_markdown():
    res = client.post("/v1/ingest", json={
        "tenant_id": "tenant-123",
        "filename": "sla.md",
        "content": "NovaTech SLA guarantees 99.95% uptime.",
        "chunk_size": 100,
    })
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "INDEXED"
    assert data["chunk_count"] == 1
    assert data["chunks"][0]["embedding_dim"] == 384

def test_reject_unsupported_format():
    res = client.post("/v1/ingest", json={
        "tenant_id": "tenant-123",
        "filename": "malware.exe",
        "content": "binary",
    })
    assert res.status_code == 400
