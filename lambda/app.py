"""AWS Lambda entry point for the RoBERTa clickbait classifier.

Invoked through a Lambda function URL. Request and response match the old
FastAPI server (server.py), so existing client code keeps working:

    POST {"texts": ["headline one", "headline two", ...]}
    ->   [{"clickbait": 0.93}, {"clickbait": 0.12}, ...]

An empty list returns [] and is a cheap way to warm the function up.
CORS is configured on the function URL itself; do not add CORS headers here.
"""

import base64
import json
import os

from transformers import pipeline

MODEL_DIR = os.environ.get("MODEL_DIR", "/var/task/model")
MAX_TEXTS = int(os.environ.get("MAX_TEXTS", "128"))
MAX_CHARS = int(os.environ.get("MAX_CHARS", "500"))
BATCH_SIZE = int(os.environ.get("BATCH_SIZE", "16"))

# Loaded once per container during init, then reused by every warm invocation.
clf = pipeline("text-classification", model=MODEL_DIR)


def _response(status, payload):
    return {
        "statusCode": status,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(payload),
    }


def _parse_texts(event):
    """Pull the list of texts out of a function URL event (or a direct test invoke)."""
    if "texts" in event:  # direct invoke, e.g. the Lambda console "Test" button
        payload = event
    else:
        body = event.get("body") or "{}"
        if event.get("isBase64Encoded"):
            body = base64.b64decode(body).decode("utf-8")
        payload = json.loads(body)

    texts = payload.get("texts") if isinstance(payload, dict) else None
    if not isinstance(texts, list) or not all(isinstance(t, str) for t in texts):
        raise ValueError('Request body must be JSON like {"texts": ["...", "..."]}')
    if len(texts) > MAX_TEXTS:
        raise ValueError(f"Send at most {MAX_TEXTS} texts per request (got {len(texts)})")
    return [t[:MAX_CHARS] for t in texts]


def score(texts):
    """Return a clickbait probability for each text, in input order."""
    if not texts:
        return []
    outs = clf(texts, batch_size=BATCH_SIZE, truncation=True)
    return [
        {"clickbait": o["score"] if o["label"] == "Clickbait" else 1 - o["score"]}
        for o in outs
    ]


def handler(event, context):
    method = event.get("requestContext", {}).get("http", {}).get("method", "POST")
    if method != "POST":
        return _response(405, {"error": "Use POST"})

    try:
        texts = _parse_texts(event)
    except (ValueError, json.JSONDecodeError, UnicodeDecodeError) as e:
        return _response(400, {"error": str(e)})

    return _response(200, score(texts))
