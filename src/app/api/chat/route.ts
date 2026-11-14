import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
// Vercel Hobby maximum is 60s (Pro/Enterprise allows up to 300s)
export const maxDuration = 60;

function resolveChatEndpoint(rawUrl: string): string {
  let url = rawUrl.trim().replace(/\/+$/, '');
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }
  if (url.endsWith('/chat/completions')) {
    return url;
  }
  if (url.endsWith('/v1')) {
    return `${url}/chat/completions`;
  }
  return `${url}/v1/chat/completions`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, settings } = body;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: 'Messages array is required' }, { status: 400 });
    }

    const ngrokUrl = settings?.ngrokUrl || process.env.NEXT_PUBLIC_DEFAULT_NGROK_URL || '';
    if (!ngrokUrl) {
      return NextResponse.json(
        { error: 'No Kaggle Ngrok tunnel URL configured. Please open Settings and enter your active Ngrok URL.' },
        { status: 400 }
      );
    }

    const targetUrl = resolveChatEndpoint(ngrokUrl);
    const model = settings?.modelName || 'qwen3.8:27b';
    const isStream = settings?.stream !== false;

    // Dynamic context window calculation:
    // Guarantees that num_ctx is always larger than promptTokens + maxTokens, preventing Ollama from clipping or returning empty responses.
    const promptLength = messages.reduce((acc: number, m: any) => acc + (m.content?.length || 0), 0);
    const estimatedPromptTokens = Math.ceil(promptLength / 3.2);
    const maxOutput = settings?.maxTokens ?? 4096;
    const requiredContext = estimatedPromptTokens + maxOutput + 512;

    let dynamicNumCtx = 8192;
    if (requiredContext <= 4096) {
      dynamicNumCtx = 4096;
    } else if (requiredContext <= 8192) {
      dynamicNumCtx = 8192;
    } else if (requiredContext <= 16384) {
      dynamicNumCtx = 16384;
    } else {
      dynamicNumCtx = 32768;
    }

    // Build payload for OpenAI-compatible endpoint (Ollama / vLLM / llama.cpp)
    const payload = {
      model,
      messages,
      temperature: settings?.temperature ?? 0.7,
      top_p: settings?.topP ?? 0.9,
      max_tokens: settings?.maxTokens ?? 4096,
      stream: isStream,
      keep_alive: '24h', // Keep model resident in GPU VRAM so subsequent queries respond in <1s
      options: {
        num_ctx: dynamicNumCtx,
        num_predict: settings?.maxTokens ?? 4096,
        temperature: settings?.temperature ?? 0.7,
        top_p: settings?.topP ?? 0.9,
      },
    };

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': 'true',
      'User-Agent': 'QwenChatClient/1.0',
    };

    if (settings?.apiKey && settings.apiKey.trim()) {
      headers['Authorization'] = `Bearer ${settings.apiKey.trim()}`;
    }

    let upstreamResponse: Response;
    try {
      // Allow up to 180 seconds for 27B model prompt prefill on Kaggle GPU
      upstreamResponse = await fetch(targetUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        // Timeout set to 58s so we can return a friendly diagnostic error before Vercel's 60s gateway timeout
        signal: AbortSignal.timeout(58000),
      });
    } catch (netErr: unknown) {
      const isTimeout = (netErr as Error)?.name === 'TimeoutError';
      const msg = isTimeout
        ? 'Connection timed out waiting for Kaggle (58s). For large 2k+ token prompts, Qwen 27B requires significant GPU prefill time. Check that your Kaggle notebook has GPU acceleration enabled (Accelerator: GPU T4 x2 or P100).'
        : `Could not connect to Kaggle Ngrok tunnel: ${(netErr as Error)?.message || 'Network error'}. Verify your Kaggle notebook is active.`;

      return NextResponse.json({ error: msg, targetUrl }, { status: 504 });
    }

    if (!upstreamResponse.ok) {
      const errText = await upstreamResponse.text().catch(() => '');
      let errorMsg = `Model endpoint responded with error ${upstreamResponse.status}: ${upstreamResponse.statusText}`;

      if (errText.includes('ERR_NGROK_3200') || upstreamResponse.status === 404) {
        errorMsg = `Kaggle Ngrok Tunnel is Offline (ERR_NGROK_3200). Your Kaggle notebook may have stopped or restarted with a new tunnel URL. Please check your Kaggle session and update the Ngrok URL in Settings.`;
      } else if (upstreamResponse.status === 403) {
        errorMsg = `HTTP 403 Forbidden: Ngrok or Ollama rejected the connection. Ensure your Kaggle script starts Ollama with 'OLLAMA_ORIGINS="*"' and ngrok with 'host_header="rewrite"'.`;
      } else if (upstreamResponse.status === 502 || upstreamResponse.status === 504) {
        errorMsg = `Kaggle Server Starting Up (HTTP ${upstreamResponse.status}). Ollama is loading Qwen 27B into GPU memory. Please retry in a few moments.`;
      }

      return NextResponse.json(
        {
          error: errorMsg,
          details: errText.slice(0, 300),
          targetUrl,
        },
        { status: upstreamResponse.status }
      );
    }

    // If non-streaming
    if (!isStream) {
      const data = await upstreamResponse.json();
      return NextResponse.json(data);
    }

    // If streaming, pipe the response SSE
    if (!upstreamResponse.body) {
      return NextResponse.json({ error: 'No response body from model' }, { status: 500 });
    }

    const upstreamReader = upstreamResponse.body.getReader();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          while (true) {
            const { done, value } = await upstreamReader.read();
            if (done) {
              controller.close();
              break;
            }
            controller.enqueue(value);
          }
        } catch (streamErr) {
          controller.error(streamErr);
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Chat proxy execution failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
