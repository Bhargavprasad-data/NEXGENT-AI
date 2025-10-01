from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Optional, Tuple
from datetime import datetime
from fastapi.middleware.cors import CORSMiddleware
import logging
import os
import json
import re

# Optional Gemini support
try:
    import google.generativeai as genai  # type: ignore
except Exception:  # pragma: no cover
    genai = None  # Fallback mode if library not installed


logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Business Analysis Assistant", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Configure Gemini from environment if available (optional)
GEMINI_API_KEY = os.getenv("AIzaSyAdLKRw6uQQ8mTXzMDVlIr0BceabpH3FCA")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash-exp")
model = None
if genai and GEMINI_API_KEY:
    try:
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel(GEMINI_MODEL)
    except Exception as e:
        logging.warning(f"Gemini init failed, falling back to simple responses: {e}")
        model = None


conversation_history: List[Dict[str, str]] = []


class ChatRequest(BaseModel):
    message: str


class ChatResponse(BaseModel):
    response: str
    satisfied: bool
    final_prompt: Optional[str] = None
    options: Optional[List[str]] = None


def _extract_text(response) -> str:
    if hasattr(response, "text") and response.text:
        return response.text.strip()
    if hasattr(response, "candidates") and response.candidates:
        parts = response.candidates[0].content.parts
        return " ".join([p.text for p in parts if hasattr(p, "text")])
    return ""


def _simple_initial_reply(user_msg: str) -> Tuple[str, Optional[List[str]]]:
    question = (
        "Who is your primary target customer segment for this idea?"
    )
    options = [
        "Consumers (B2C)",
        "Small/Medium Businesses (B2B)",
        "Enterprise Organizations",
        "Specific niche (describe)"
    ]
    return question, options


def _build_final_prompt(conversation: List[Dict[str, str]]) -> str:
    conversation_text = "\n".join(
        [f"{m['role'].title()}: {m['content']}" for m in conversation]
    )
    template = f"""You are an expert business consultant. Based on the following consultation, create a comprehensive business plan.

CONVERSATION:
{conversation_text}

Include: executive summary, business model, market analysis, marketing & sales strategy, operations plan, basic financials (with reasonable assumptions), implementation roadmap, and next steps. Keep it specific and actionable.
"""
    return template


def _strategic_question(conversation: List[Dict[str, str]]) -> Tuple[Optional[str], Optional[List[str]]]:
    # Very light heuristic: ask up to 2 questions, otherwise finish
    user_turns = sum(1 for m in conversation if m.get("role") == "user")
    if user_turns <= 2:
        return _simple_initial_reply(conversation[-1]["content"])
    return None, None


@app.post("/chat", response_model=ChatResponse)
async def chat_endpoint(request: ChatRequest):
    global conversation_history
    try:
        # Append user message
        conversation_history.append({
            "role": "user",
            "content": request.message,
            "timestamp": datetime.now().isoformat()
        })

        # First turn: warm, brief intro + strategic question
        if len(conversation_history) == 1:
            if model:
                intro_prompt = (
                    f"You are a business consultant. A user says: '{request.message}'. "
                    "Reply with 2 concise, encouraging sentences tailored to their idea."
                )
                ai = model.generate_content(intro_prompt)
                intro = _extract_text(ai) or "Great idea! I can help you shape a solid business plan."
            else:
                intro = "Great idea! I can help you shape a solid business plan."

            q, options = _strategic_question(conversation_history)
            if q and options:
                conversation_history.append({
                    "role": "assistant",
                    "content": f"{intro}\n\n{q}",
                    "timestamp": datetime.now().isoformat()
                })
                return ChatResponse(response=q, satisfied=False, options=options)

            # If no question needed, finalize
            final_prompt = _build_final_prompt(conversation_history)
            done_msg = "I have enough info to generate your comprehensive business plan."
            conversation_history.append({
                "role": "assistant",
                "content": done_msg,
                "timestamp": datetime.now().isoformat()
            })
            return ChatResponse(response=done_msg, satisfied=True, final_prompt=final_prompt)

        # Follow-up turns: optionally ask one more question, then finish
        q, options = _strategic_question(conversation_history)
        if q and options:
            conversation_history.append({
                "role": "assistant",
                "content": q,
                "timestamp": datetime.now().isoformat()
            })
            return ChatResponse(response=q, satisfied=False, options=options)

        # Finalize with plan prompt
        final_prompt = _build_final_prompt(conversation_history)
        done_msg = (
            "Thanks! I now have enough to create your plan. Use the provided prompt with any AI writer to get a full business plan."
        )
        conversation_history.append({
            "role": "assistant",
            "content": done_msg,
            "timestamp": datetime.now().isoformat()
        })
        return ChatResponse(response=done_msg, satisfied=True, final_prompt=final_prompt)

    except Exception as e:
        logging.error(f"/chat error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/reset")
async def reset_conversation():
    global conversation_history
    conversation_history = []
    return {"message": "Conversation reset successfully"}


@app.get("/")
async def root():
    return {
        "message": "Business Analysis Assistant API",
        "version": "1.0.0",
        "endpoints": {"chat": "POST /chat", "reset": "POST /reset"}
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=2000)


