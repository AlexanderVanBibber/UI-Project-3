# Clickbait Detector UI [^1]

Group Members: Andrea Dall’Ara, Colin Davis, Jason Bellerjeau, Alex VanBibber

[Live site hosted via vercel](https://ui-project-3-web.vercel.app/)

## Overview

In the age of mis- and disinformation, our most valuable resource is our time/attention. Clickbait, in its many forms, attempts to harvest this limited commodity for profit (also known as wasting our time). In an attempt to combat this, our project seeks to provide a demo of a potential application that reads text on screen and uses a machine learning model to determine if it is trying to steal ones attention and, therefore, may not be of use to go and read/watch/consume.

## Sketches

Series of images of sketches with short descriptions...

## Implementation

This project was implemented using Svelte, CSS, and JavaScript in addition to an AWS Lambda function to host the machine learning model at a publicly available endpoint. The ML model used is pulled from a chrome extension.

## AI Usage

Likely, more to come...

[^1]: This UI uses the RoBERTa Clickbait Classifier to identify potential clickbait in news headlines, video titles, and any HTML headers.
