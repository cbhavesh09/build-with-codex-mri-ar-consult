export const demoAiModel = 'gemini-3.5-flash-lite';

export async function generateDemoExplanation(key: string, request: typeof fetch = fetch) {
  const response = await request(
    `https://generativelanguage.googleapis.com/v1beta/models/${demoAiModel}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'Explain the provided facts in two plain-language sentences for an educational viewer. Do not infer clinical findings, prognosis, diagnosis, or treatment.' }] },
        contents: [{ parts: [{ text: 'A public research brain MRI comes with an existing tumor outline. The viewer lets someone select a marker inside the outline and see that point in three MRI planes. Write a short explanation of what the outline and the marker show.' }] }],
        generationConfig: { maxOutputTokens: 256 },
      }),
      signal: AbortSignal.timeout(20000),
    },
  );
  if (response.status === 401 || response.status === 403) throw new Error('Gemini did not accept this key or project.');
  if (response.status === 429) throw new Error('Gemini quota is exhausted. The built-in explanation is still available.');
  if (!response.ok) throw new Error(`Gemini is unavailable (HTTP ${response.status}).`);
  const payload = await response.json() as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  const text = payload.candidates?.[0]?.content?.parts?.filter((part) => !part.thought)
    .map((part) => part.text ?? '').join('').trim();
  if (!text) throw new Error('Gemini returned no explanation. The built-in explanation is still available.');
  return text;
}
