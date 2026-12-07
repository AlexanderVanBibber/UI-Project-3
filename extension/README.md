# Clickbait Detector UI

This UI uses the RoBERTa Clickbait Classifier to identify potential clickbait in news headlines, video titles, and any HTML headers.

# How to Use

## 0. Navigate to the extension folder

    cd extension

## 1. Install the Python dependencies
You need Python 3.9 or newer (3.11 or 3.12 is the safest choice, since PyTorch can lag behind brand-new Python releases). From the repo folder:

    python -m venv .venv
    .venv\Scripts\Activate.ps1        # Windows PowerShell
    # source .venv/bin/activate       # macOS/Linux
    python -m pip install transformers torch fastapi uvicorn

## 2. Start the server
    python -m uvicorn server:app --port 8000

The first start downloads the classifier model (several hundred MB), so it can take a few minutes. Wait until you see `Uvicorn running on http://127.0.0.1:8000`. Keep this terminal open while you use the extension.

## 2.5. Delete the pycache folder

Sometimes a "pycache" folder is generated when the server starts up. Chrome will not allow any file that begins with an underscore to be loaded. Delete this folder to ensure you can load the extension!

## 3. Load the extension
Go to chrome://extensions and turn on Developer mode. Click "Load Unpacked" and select the repo folder.

## 4. Try it out
Visit a page with lots of titles (news sites, YouTube) and wait a moment. Titles scored as likely clickbait get a red outline and a badge showing the score.

If nothing appears, make sure the server is running and check the extension's service worker console from chrome://extensions.

# Current Setup

## content.js
Grabs headers from the webpage and compiles them into a list of strings. Also handles updates to the webpage. Currently applies the basic UI badges to the clickbait titles once their scores are returned, but we will change this.

## server.py
Takes in the list of strings from content.js and runs it through the classifier. Returns a list of scores corresponding to how likely the strings are clickbait.

## background.js
Middleman between content.js and server.py. It forwards the strings from content.js to the local server, then returns the scores to content.js once the classifier has run.

## manifest.json
Definitions for the extension. These are needed for loading the extension so you can use it.
