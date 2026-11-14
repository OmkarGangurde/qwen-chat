import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

function cleanBaseUrl(url: string): string {
  let cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
    cleaned = 'https://' + cleaned;
  }
  // If user provided base without /v1, add /v1 for models endpoint
  if (!cleaned.endsWith('/v1')) {
    cleaned = cleaned + '/v1';
  }
  return cleaned;
}

export async function POST(req: NextRequest) {
  try {
    const { ngrokUrl, apiKey } = await req.json();
    if (!ngrokUrl) {
      return NextResponse.json({ status: 'error', error: 'No URL provided' }, { status: 400 });
    }

    const baseUrl = cleanBaseUrl(ngrokUrl);
    const modelsUrl = `${baseUrl}/models`;

    const startTime = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const headers: Record<string, string> = {
      'ngrok-skip-browser-warning': 'true',
      'User-Agent': 'QwenChatClient/1.0',
    };
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const res = await fetch(modelsUrl, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const latency = Date.now() - startTime;

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      let friendlyError = `HTTP ${res.status}: ${res.statusText}.`;
      if (res.status === 403) {
        friendlyError = `HTTP 403 Forbidden from Ngrok/Kaggle. Common fixes:\n• Start ngrok with '--host-header=rewrite' (e.g. 'ngrok http 8000 --host-header=rewrite')\n• Check that ngrok is pointing to your model's port (e.g. 8000) not Jupyter (8888)\n• Verify the model cell on Kaggle hasn't hit CUDA Out-Of-Memory.`;
      }
      return NextResponse.json({
        status: 'error',
        error: friendlyError,
        latency,
        resolvedUrl: modelsUrl,
      });
    }

    const data = await res.json().catch(() => null);
    const modelList: string[] = [];
    if (data && Array.isArray(data.data)) {
      data.data.forEach((m: { id?: string }) => {
        if (m.id) modelList.push(m.id);
      });
    }

    return NextResponse.json({
      status: 'ok',
      latency,
      models: modelList,
      resolvedUrl: modelsUrl,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Connection failed';
    return NextResponse.json({
      status: 'error',
      error: message.includes('aborted') ? 'Connection timed out (8s). Kaggle notebook or ngrok might be asleep or URL changed.' : message,
    });
  }
}

