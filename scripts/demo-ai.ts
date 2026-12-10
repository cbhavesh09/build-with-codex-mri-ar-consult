export const demoAiModel = 'openai/gpt-oss-20b';

export class GroqRequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function generateDemoExplanation(key: string, request: typeof fetch = fetch) {
  const response = await request(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: demoAiModel,
        messages: [
          { role: 'system', content: 'Explain the provided facts in two plain-language sentences for an educational viewer. Do not infer clinical findings, prognosis, diagnosis, or treatment.' },
          { role: 'user', content: 'A public research brain MRI comes with an existing tumor outline. The viewer lets someone select a marker inside the outline and see that point in three MRI planes. Write a short explanation of what the outline and the marker show.' },
        ],
        max_completion_tokens: 512,
        reasoning_effort: 'low',
      }),
      signal: AbortSignal.timeout(20000),
    },
  );
  if (response.status === 429) throw new GroqRequestError(response.status, 'Groq quota is exhausted.');
  if (!response.ok) throw new GroqRequestError(response.status, `Groq is unavailable (HTTP ${response.status}).`);
  const payload = await response.json() as { choices?: { message?: { content?: string } }[] };
  const text = payload.choices?.[0]?.message?.content?.trim();
  if (!text) throw new GroqRequestError(response.status, 'Groq returned no explanation.');
  return text;
}
