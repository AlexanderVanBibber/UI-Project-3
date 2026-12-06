const FUNCTION_URL = "https://c2tka7224ggyrwmu5vedbadqb40objym.lambda-url.us-east-1.on.aws/";

/**
 * @param {string[]} texts 
 * @returns {Promise<{ clickbait: number }[]>}
 */
export async function classifyHeadlines(texts) {
  const response = await fetch(FUNCTION_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts }),
  });

  if (!response.ok) {
    // 400 = bad input, 405 = wrong method; the body explains which
    const err = await response.json().catch(() => ({}));
    throw new Error(`HTTP ${response.status}: ${err.error ?? response.statusText}`);
  }

  return response.json(); // [{ clickbait: 0.97 }, { clickbait: 0.04 }]
}