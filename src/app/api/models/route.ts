import { NextRequest, NextResponse } from 'next/server';

function cleanBaseUrl(url: string): string {
  let cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
    cleaned = 'https://' + cleaned;
  }
  if (!cleaned.endsWith('/v1')) {
    cleaned = cleaned + '/v1';
  }
  return cleaned;
}

export async function POST(req: NextRequest) {
  try {
    const { ngrokUrl, apiKey } = await req.json();
    if (!ngrokUrl) {
      return NextResponse.json({ error: 'Missing ngrokUrl' }, { status: 400 });
    }

    const baseUrl = cleanBaseUrl(ngrokUrl);
    const targetUrl = `${baseUrl}/models`;

    const headers: Record<string, string> = {
      'ngrok-skip-browser-warning': 'true',
      'User-Agent': 'QwenChatClient/1.0',
    };
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const res = await fetch(targetUrl, {
      method: 'GET',
      headers,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return NextResponse.json(
        { error: `Upstream error ${res.status}: ${res.statusText}`, details: text },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

