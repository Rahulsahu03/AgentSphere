import os
import time
import json
from typing import List, Optional, Literal
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

app = FastAPI(title="AgentSphere AI Model Gateway", version="1.0.0")

class Message(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str

class ChatRequest(BaseModel):
    provider: Literal["mock", "openai", "anthropic"] = "mock"
    model: str = "mock-gpt-4o"
    messages: List[Message] = Field(min_length=1)
    temperature: float = Field(default=0.3, ge=0.0, le=2.0)
    max_tokens: int = Field(default=1024, ge=1, le=32000)
    stream: bool = False

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "ai-gateway",
        "providers": {
            "mock": {"healthy": True, "mode": "sandbox"},
            "openai": {"healthy": bool(os.getenv("OPENAI_API_KEY")), "mode": "live" if os.getenv("OPENAI_API_KEY") else "unconfigured"},
            "anthropic": {"healthy": bool(os.getenv("ANTHROPIC_API_KEY")), "mode": "live" if os.getenv("ANTHROPIC_API_KEY") else "unconfigured"},
        },
    }

def _mock_generate(req: ChatRequest):
    user_msg = next((m.content for m in reversed(req.messages) if m.role == "user"), "")
    reply = f"[AgentSphere Mock {req.model}] Analyzed request ({len(user_msg)} chars): {user_msg[:120]}"
    prompt_tokens = sum(max(1, len(m.content) // 4) for m in req.messages)
    completion_tokens = max(1, len(reply) // 4)
    return {
        "id": f"chatcmpl-{int(time.time())}",
        "provider": "mock",
        "model": req.model,
        "content": reply,
        "usage": {
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "total_tokens": prompt_tokens + completion_tokens,
        },
    }

@app.post("/v1/chat/completions")
def chat_completions(req: ChatRequest):
    # Fallback to mock if external provider key is missing
    if req.provider in ("openai", "anthropic"):
        key_env = "OPENAI_API_KEY" if req.provider == "openai" else "ANTHROPIC_API_KEY"
        if not os.getenv(key_env):
            res = _mock_generate(req)
            res["fallback_reason"] = f"{key_env} not configured; fell back to mock provider"
            return res

    if req.stream:
        def event_stream():
            res = _mock_generate(req)
            for word in res["content"].split(" "):
                yield f"data: {json.dumps({'delta': word + ' '})}\n\n"
            yield "data: [DONE]\n\n"
        return StreamingResponse(event_stream(), media_type="text/event-stream")

    return _mock_generate(req)
