/**
 * OpenRouter client for Learning with AI feature.
 */

export interface OpenRouterMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface OpenRouterConfig {
  apiKey: string;
  model: string;
}

export function getOpenRouterConfig(): OpenRouterConfig {
  if (typeof window === 'undefined') {
    return { apiKey: '', model: 'google/gemini-2.5-flash' };
  }
  const apiKey = localStorage.getItem('openrouter_api_key') || '';
  const model = localStorage.getItem('openrouter_model') || 'google/gemini-2.5-flash';
  return { apiKey, model };
}

export function setOpenRouterConfig(apiKey: string, model: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('openrouter_api_key', apiKey);
  localStorage.setItem('openrouter_model', model);
}

export async function checkOpenRouterKey(key: string): Promise<boolean> {
  try {
    const response = await fetch('https://openrouter.ai/api/v1/auth/key', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${key}`
      }
    });
    return response.ok;
  } catch (err) {
    console.error('Failed to check OpenRouter key:', err);
    return false;
  }
}

export async function chatCompletion(
  messages: OpenRouterMessage[],
  systemPrompt?: string,
  maxTokens: number = 2000
): Promise<string> {
  const { apiKey, model } = getOpenRouterConfig();

  if (!apiKey) {
    throw new Error('OpenRouter API Key not set. Please configure it under Learn Settings.');
  }

  const payloadMessages = [...messages];
  if (systemPrompt) {
    payloadMessages.unshift({
      role: 'system',
      content: systemPrompt
    });
  }

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://github.com/google-deepmind/cerebro',
        'X-Title': 'Cerebro AI Learner'
      },
      body: JSON.stringify({
        model: model,
        messages: payloadMessages,
        temperature: 0.7,
        max_tokens: maxTokens
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData?.error?.message || `HTTP error ${response.status}`;
      throw new Error(errorMsg);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('Empty response from OpenRouter');
    }

    return content;
  } catch (error: any) {
    console.error('[OpenRouter] Chat completion failed:', error);
    throw error;
  }
}
