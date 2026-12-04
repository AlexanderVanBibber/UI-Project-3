# Clickbait classifier as a container-image AWS Lambda function.
# Build from the repo root (PowerShell or bash):
#   docker build --platform linux/amd64 --provenance=false -t clickbait-classifier lambda

FROM public.ecr.aws/lambda/python:3.12

ARG MODEL_ID=ENTUM-AI/roberta-clickbait-classifier

# CPU-only PyTorch keeps the image ~1 GB instead of several GB with CUDA.
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir transformers

# Bake the model into the image so cold starts never download it.
# The Hugging Face download cache is removed in the same layer so it isn't stored twice.
# Lambda runs the function as a non-root user, so make the files world-readable,
# and list them in the build log so you can confirm the weights are really there.
RUN HF_HOME=/tmp/hfbuild python -c "from transformers import pipeline; pipeline('text-classification', model='${MODEL_ID}').save_pretrained('${LAMBDA_TASK_ROOT}/model')" \
 && rm -rf /tmp/hfbuild \
 && chmod -R a+rX ${LAMBDA_TASK_ROOT}/model \
 && ls -la ${LAMBDA_TASK_ROOT}/model

# Run fully offline at runtime; /tmp is the only writable path in Lambda.
ENV MODEL_DIR=/var/task/model \
    HF_HUB_OFFLINE=1 \
    TRANSFORMERS_OFFLINE=1 \
    HF_HOME=/tmp/hf \
    TOKENIZERS_PARALLELISM=false

COPY app.py ${LAMBDA_TASK_ROOT}/
RUN chmod a+r ${LAMBDA_TASK_ROOT}/app.py

CMD ["app.handler"]
