# Clickbait Detector UI

This UI uses the RoBERTa Clickbait Classifier to identify potential clickbait in news headlines, video titles, and any HTML headers.

# How to Use
Clone the repo and go to chrome://extensions. Click "Load Unpacked", select the repo folder, and it should automatically install and activate itself. Then go to a webpage with lots of titles (news, youtube) and wait a bit for the UI elements to appear.

### Current Setup

# content.js
Grabs headers from the webpage and compiles them into a list of strings. Also handles updates to the webpage. Currently applies the basic UI badges to the clickbait titles once their scores are returned, but we will change this.

# server.py
Takes in the list of strings from content.js and runs it through the classifier. Returns a list of scores corresponding to how likely the strings are clickbait.

# background.js
Middleman between content.js and server.py. It forwards the strings from content.js to a background page, and then returns the scores to content.js once the server has used the classifier on them.

# manifest.json
Definitions for the extension. These are needed for loading the extension so you can use it.
