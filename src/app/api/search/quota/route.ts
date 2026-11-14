import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

interface ProviderQuotaStatus {
  provider: string;
  status: 'active' | 'invalid' | 'quota_exceeded' | 'not_configured';
  latency?: number;
  message: string;
  planInfo?: string;
}

export async function POST(req: NextRequest) {
  try {
    const { serperApiKey, tavilyKey, googleApiKey, googleCx } = await req.json();

    const statuses: Record<string, ProviderQuotaStatus> = {};

    // 1. Check Serper.dev
    if (serperApiKey && serperApiKey.trim()) {
      const startTime = Date.now();
      try {
        const res = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperApiKey.trim(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ q: 'test ping', num: 1 }),
        });
        const latency = Date.now() - startTime;
        if (res.ok) {
          statuses.serper = {
            provider: 'Serper.dev (Google Search)',
            status: 'active',
            latency,
            message: 'Connected & Verified. Real Google Search Active.',
            planInfo: '2,500 Free Search Plan',
          };
        } else if (res.status === 403 || res.status === 429) {
          statuses.serper = {
            provider: 'Serper.dev (Google Search)',
            status: 'quota_exceeded',
            latency,
            message: 'Quota exceeded or invalid key. Auto-failover to next engine.',
          };
        } else {
          statuses.serper = {
            provider: 'Serper.dev (Google Search)',
            status: 'invalid',
            latency,
            message: `HTTP ${res.status}: ${res.statusText}`,
          };
        }
      } catch (e: any) {
        statuses.serper = {
          provider: 'Serper.dev (Google Search)',
          status: 'invalid',
          message: e.message || 'Connection failed',
        };
      }
    } else {
      statuses.serper = {
        provider: 'Serper.dev (Google Search)',
        status: 'not_configured',
        message: 'No key entered (optional)',
      };
    }

    // 2. Check Tavily AI
    if (tavilyKey && tavilyKey.trim()) {
      const startTime = Date.now();
      try {
        const res = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key: tavilyKey.trim(),
            query: 'test ping',
            max_results: 1,
          }),
        });
        const latency = Date.now() - startTime;
        if (res.ok) {
          statuses.tavily = {
            provider: 'Tavily AI (Deep Web Scraper)',
            status: 'active',
            latency,
            message: 'Connected & Verified. Deep Markdown Content Active.',
            planInfo: '1,000 Searches / month Plan',
          };
        } else if (res.status === 403 || res.status === 429) {
          statuses.tavily = {
            provider: 'Tavily AI (Deep Web Scraper)',
            status: 'quota_exceeded',
            latency,
            message: 'Monthly quota reached. Auto-failover to Google/DuckDuckGo.',
          };
        } else {
          statuses.tavily = {
            provider: 'Tavily AI (Deep Web Scraper)',
            status: 'invalid',
            latency,
            message: `HTTP ${res.status}: ${res.statusText}`,
          };
        }
      } catch (e: any) {
        statuses.tavily = {
          provider: 'Tavily AI (Deep Web Scraper)',
          status: 'invalid',
          message: e.message || 'Connection failed',
        };
      }
    } else {
      statuses.tavily = {
        provider: 'Tavily AI (Deep Web Scraper)',
        status: 'not_configured',
        message: 'No key entered (optional)',
      };
    }

    // 3. DuckDuckGo (Always active)
    statuses.duckduckgo = {
      provider: 'DuckDuckGo Engine',
      status: 'active',
      latency: 0,
      message: 'Always Online. Zero-configuration resilient fallback.',
      planInfo: 'Unlimited Free',
    };

    return NextResponse.json({
      timestamp: Date.now(),
      statuses,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

