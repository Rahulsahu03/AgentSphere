import hashlib
from typing import List
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="AgentSphere Document Pipeline", version="1.0.0")

class IngestRequest(BaseModel):
    tenant_id: str
    filename: str
    content: str = Field(min_length=1)
    chunk_size: int = Field(default=500, ge=50, le=2000)

def deterministic_embedding(text: str, dim: int = 384) -> List[float]:
    digest = hashlib.sha256(text.encode("utf-8")).digest()
    return [round(((digest[i % len(digest)] / 255.0) * 2 - 1), 6) for i in range(dim)]

@app.get("/health")
def health():
    return {"status": "ok", "service": "document-pipeline"}

@app.post("/v1/ingest")
def ingest_document(req: IngestRequest):
    if not req.filename.lower().endswith((".txt", ".md", ".csv", ".pdf")):
        raise HTTPException(status_code=400, detail="Unsupported file format")

    chunks = [req.content[i:i + req.chunk_size] for i in range(0, len(req.content), req.chunk_size)]
    results = []
    for idx, chunk in enumerate(chunks):
        results.append({
            "chunk_index": idx,
            "content": chunk,
            "embedding_dim": 384,
            "embedding_preview": deterministic_embedding(chunk)[:5],
            "metadata": {"tenant_id": req.tenant_id, "filename": req.filename},
        })

    return {
        "status": "INDEXED",
        "filename": req.filename,
        "chunk_count": len(results),
        "chunks": results,
    }
