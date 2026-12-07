from fastapi import FastAPI
from pydantic import BaseModel
from transformers import pipeline

app = FastAPI()
clf = pipeline("text-classification", model="ENTUM-AI/roberta-clickbait-classifier")

class Req(BaseModel):
    texts: list[str]

@app.post("/classify")
def classify(req: Req):
    outs = clf(req.texts, batch_size=16, truncation=True)
    return [
        {"clickbait": o["score"] if o["label"] == "Clickbait" else 1 - o["score"]}
        for o in outs
    ]