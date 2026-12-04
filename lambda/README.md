# Clickbait classifier on AWS Lambda

Container-image Lambda function exposed through a function URL, called by the static web page.

- `app.py` — Lambda entry point (`app.handler`)
- `Dockerfile` — image with CPU-only PyTorch, transformers, and the model baked in at `/var/task/model`
- `test_event.json` — sample function URL event for local testing

## API

    POST <function-url>
    Content-Type: application/json

    {"texts": ["headline one", "headline two"]}

Returns one score per text, in order: `[{"clickbait": 0.93}, {"clickbait": 0.12}]`.

- At most 128 texts per request (send larger lists in chunks); each text is cut to 500 characters.
- `{"texts": []}` returns `[]` — call it on page load to warm the function.
- Bad input → 400 with `{"error": "..."}`; non-POST → 405.

Limits can be changed with the `MAX_TEXTS`, `MAX_CHARS` and `BATCH_SIZE` environment variables.

## Build and test locally (needs Docker Desktop)

Run from the repo root:

    docker build --platform linux/amd64 --provenance=false -t clickbait-classifier lambda
    docker run --rm -p 9000:8080 clickbait-classifier

In a second terminal:

    Invoke-RestMethod -Method Post -Uri http://localhost:9000/2015-03-31/functions/function/invocations -InFile lambda/test_event.json

Keep `--provenance=false`: without it Docker builds a multi-manifest image that Lambda rejects.

## Push to ECR (PowerShell)

    $REGION = "us-east-1"
    $ACCOUNT = aws sts get-caller-identity --query Account --output text
    $REG = "$ACCOUNT.dkr.ecr.$REGION.amazonaws.com"
    aws ecr create-repository --repository-name clickbait-classifier --region $REGION
    aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $REG
    docker tag clickbait-classifier "$REG/clickbait-classifier:latest"
    docker push "$REG/clickbait-classifier:latest"

## Create the function (console)

1. Lambda → Create function → **Container image** → choose the pushed image, architecture **x86_64**.
   (AWS Academy / Learner Lab: pick the existing `LabRole` as the execution role.)
2. Configuration → General: memory **3008 MB**, timeout **60 s**.
3. Configuration → Function URL → Create: auth type **NONE**.
4. Function URL → Edit → **Configure CORS**:
   - Allow origins: the hosted site's exact origin, plus `http://localhost:5500` for local dev
   - Allow methods: `POST`
   - Allow headers: `content-type`
   - Max age: `300`

Configure CORS only on the function URL — `app.py` deliberately sends no CORS headers, since both would produce duplicate headers.

## Updating after code changes

    docker build --platform linux/amd64 --provenance=false -t clickbait-classifier lambda
    docker tag clickbait-classifier "$REG/clickbait-classifier:latest"
    docker push "$REG/clickbait-classifier:latest"
    aws lambda update-function-code --function-name clickbait-classifier --image-uri "$REG/clickbait-classifier:latest"

## Notes

- First request after the function sits idle takes ~10–30 s (cold start: loading torch and the model). Warm requests are fast.
- The URL is public (auth NONE, and it's in the page source). CORS only limits browsers, not curl. Keep the input limits, set a low reserved concurrency if your account allows it, and add an AWS Budgets alert.
