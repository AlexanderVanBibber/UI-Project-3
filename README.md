# Clickbait Detector UI [^1]

Group Members: Andrea Dall’Ara, Colin Davis, Jason Bellerjeau, Alex VanBibber

[Live site hosted via vercel](https://ui-project-3-web.vercel.app/)

## Overview

In the age of mis- and disinformation, our most valuable resource is our time/attention. Clickbait, in its many forms, attempts to harvest this limited commodity for profit (also known as wasting our time). In an attempt to combat this, our project seeks to provide a demo of a potential application that reads text on screen and uses a machine learning model to determine if it is trying to steal ones attention and, therefore, may not be of use to go and read/watch/consume.

## Sketches

Initial draft, labeling clickbait and images as well as targeted ads
![Jason's sketch](./assets/jason_sketch.jpg)

Another draft sketch showing a potential demo layout
![Colin's Sketch](./assets/colin_sketch.png)

Sketch looking into overlays
![Alex's First Sketch](./assets/alex_sketch_1.jpg)

Sketch for extension settings
![Alex's Second Sketch](./assets/alex_sketch_2.jpg)

## Implementation

This project was implemented using Svelte, CSS, and JavaScript in addition to an AWS Lambda function to host the machine learning model at a publicly available endpoint. The ML model used is pulled from a chrome extension (included and extended in this repo).

The AWS Lambda uses the Docker image defined in `/lambda`

## AI Usage

LLMs were used as a time saving measure for implementation. Design concepts along with some portions of the code were still human made.

## Demo

Demo video can be found [here](https://uploads.keycap.one/u/j6pJJ7zRCk.mp4)

[^1]: This UI uses the RoBERTa Clickbait Classifier to identify potential clickbait in news headlines, video titles, and any HTML headers.
