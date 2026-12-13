"""iAI 代理（OpenAI 相容）的最小客戶端：embedding 與 chat。只用 httpx，不裝 openai 套件。"""
from __future__ import annotations

import json

import httpx
import numpy as np

import config


class LLMUnavailable(RuntimeError):
    pass


def _headers() -> dict[str, str]:
    return {"Authorization": f"Bearer {config.API_KEY}", "Content-Type": "application/json"}


def list_models() -> list[str]:
    if not (config.BASE_URL and config.API_KEY):
        raise LLMUnavailable("缺 OPENAI_BASE_URL 或 OPENAI_API_KEY")
    r = httpx.get(f"{config.BASE_URL}/models", headers=_headers(), timeout=20)
    r.raise_for_status()
    return sorted(m["id"] for m in r.json().get("data", []))


def embed(texts: list[str], batch: int = 32) -> np.ndarray:
    """回傳 L2 正規化後的向量（float32）。"""
    if not config.HAS_EMBED:
        raise LLMUnavailable("缺 EMBED_MODEL 設定")
    out: list[list[float]] = []
    with httpx.Client(timeout=60) as c:
        for i in range(0, len(texts), batch):
            r = c.post(f"{config.BASE_URL}/embeddings", headers=_headers(),
                       json={"model": config.EMBED_MODEL, "input": texts[i:i + batch]})
            r.raise_for_status()
            data = sorted(r.json()["data"], key=lambda d: d["index"])
            out.extend(d["embedding"] for d in data)
    m = np.asarray(out, dtype=np.float32)
    m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9
    return m


def chat(messages: list[dict], temperature: float = 0.2, max_tokens: int = 700, json_mode: bool = False,
         timeout: float = 40) -> str:
    if not config.HAS_LLM:
        raise LLMUnavailable("缺 LLM_MODEL 設定")
    body: dict = {"model": config.LLM_MODEL, "messages": messages, "temperature": temperature, "max_tokens": max_tokens}
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    r = httpx.post(f"{config.BASE_URL}/chat/completions", headers=_headers(), json=body, timeout=timeout)
    if r.status_code == 400 and json_mode:  # 有些模型不支援 response_format，改用純文字再自己解析
        body.pop("response_format")
        r = httpx.post(f"{config.BASE_URL}/chat/completions", headers=_headers(), json=body, timeout=timeout)
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"] or ""


def chat_json(messages: list[dict], **kw) -> dict:
    """要求模型回 JSON；容忍前後多餘文字或 ```json 區塊。"""
    text = chat(messages, json_mode=True, **kw).strip()
    if text.startswith("```"):
        text = text.strip("`")
        text = text[text.find("{"):]
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < 0:
        raise ValueError(f"模型沒有回 JSON：{text[:200]}")
    return json.loads(text[start:end + 1])
