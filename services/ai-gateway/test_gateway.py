from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"
    assert res.json()["providers"]["mock"]["healthy"] is True

def test_mock_completion():
    res = client.post("/v1/chat/completions", json={
        "provider": "mock",
        "model": "mock-gpt-4o",
        "messages": [{"role": "user", "content": "Summarize NovaTech SLA."}],
    })
    assert res.status_code == 200
    data = res.json()
    assert "content" in data
    assert data["usage"]["total_tokens"] > 0

def test_provider_fallback_when_unconfigured():
    res = client.post("/v1/chat/completions", json={
        "provider": "openai",
        "model": "gpt-4o",
        "messages": [{"role": "user", "content": "Hello"}],
    })
    assert res.status_code == 200
    assert "fallback_reason" in res.json()

def test_invalid_temperature_rejected():
    res = client.post("/v1/chat/completions", json={
        "provider": "mock",
        "messages": [{"role": "user", "content": "Hi"}],
        "temperature": 5.0,
    })
    assert res.status_code == 422
