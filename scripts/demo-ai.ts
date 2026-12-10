export const demoAiModel = 'gemini-3.5-flash-lite';

export class GeminiRequestError extends Error {
  readonly status: number;
  readonly reason?: string;

  constructor(status: number, message: string, reason?: string) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

export async function generateDemoExplanation(key: string, request: typeof fetch = fetch) {
  const response = await request(
    `https://generativelanguage.googleapis.com/v1beta/models/${demoAiModel}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'Explain the provided facts in two plain-language sentences for an educational viewer. Do not infer clinical findings, prognosis, diagnosis, or treatment.' }] },
        contents: [{ parts: [{ text: 'A public research brain MRI comes with an existing tumor outline. The viewer lets someone select a marker inside the outline and see that point in three MRI planes. Write a short explanation of what the outline and the marker show.' }] }],
        generationConfig: { maxOutputTokens: 384, thinkingConfig: { thinkingLevel: 'MINIMAL' } },
      }),
      signal: AbortSignal.timeout(20000),
    },
  );
  if (response.status === 401 || response.status === 403) {
    const payload = await response.json().catch(() => null);
    const knownReasons = new Set([
      'FREE_TIER_VERIFICATION_REQUIRED', 'FREE_TIER_UNAVAILABLE', 'API_KEY_INVALID',
      'API_KEY_HTTP_REFERRER_BLOCKED', 'API_KEY_IP_ADDRESS_BLOCKED', 'API_KEY_SERVICE_BLOCKED',
      'API_KEY_REPORTED_LEAKED', 'API_KEY_BLOCKED', 'SERVICE_DISABLED', 'CONSUMER_INVALID',
      'ACCESS_TOKEN_TYPE_UNSUPPORTED', 'BILLING_DISABLED',
    ]);
    const details: { reason?: string }[] = Array.isArray(payload?.error?.details) ? payload.error.details : [];
    const reason = details.find((detail) => detail?.reason && knownReasons.has(detail.reason))?.reason;
    throw new GeminiRequestError(response.status, 'Gemini did not accept this key or project.', reason);
  }
  if (response.status === 429) throw new GeminiRequestError(response.status, 'Gemini quota is exhausted. The built-in explanation is still available.');
  if (!response.ok) throw new GeminiRequestError(response.status, `Gemini is unavailable (HTTP ${response.status}).`);
  const payload = await response.json() as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  const text = payload.candidates?.[0]?.content?.parts?.filter((part) => !part.thought)
    .map((part) => part.text ?? '').join('').trim();
  if (!text) throw new GeminiRequestError(response.status, 'Gemini returned no explanation.');
  return text;
}
