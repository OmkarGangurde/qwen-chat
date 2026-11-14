import { NextRequest, NextResponse } from 'next/server';
import { shouldPerformWebSearch } from '@/lib/geminiTitler';

export const dynamic = 'force-dynamic';
export const maxDuration = 10;

interface SearchResult {
  title: string;
  snippet: string;
  url: string;
}

export async function POST(req: NextRequest) {
  try {
    const { query, googleApiKey, googleCx, serperApiKey, tavilyKey } = await req.json();

    if (!query || typeof query !== 'string') {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    const cleanQuery = query.trim();

    // Fast-path: If query doesn't require search (e.g. "hi", greetings, generic code), skip instantly
    if (!shouldPerformWebSearch(cleanQuery)) {
      return NextResponse.json({
        query: cleanQuery,
        results: [],
        provider: 'None (Intent: Direct Answer)',
        skipped: true,
      });
    }

    const lower = cleanQuery.toLowerCase();
    const isDeepTechnicalPlan =
      lower.includes('plan') ||
      lower.includes('architecture') ||
      lower.includes('implementation') ||
      lower.includes('code') ||
      lower.includes('guide') ||
      lower.includes('setup') ||
      lower.includes('configure') ||
      lower.includes('deploy') ||
      lower.includes('docker') ||
      lower.includes('kubernetes') ||
      lower.includes('api');

    let results: SearchResult[] = [];
    let providerUsed = 'duckduckgo';
    let cascadeLog: string[] = [];

    // Helper: Try Tavily with 3s timeout
    const tryTavily = async (): Promise<boolean> => {
      if (!tavilyKey || !tavilyKey.trim()) return false;
      try {
        const res = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key: tavilyKey.trim(),
            query: cleanQuery,
            search_depth: 'basic',
            max_results: 5,
          }),
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.results && data.results.length > 0) {
            results = data.results.map((r: any) => ({
              title: r.title || '',
              snippet: r.content || '',
              url: r.url || '',
            }));
            providerUsed = 'Tavily AI (Deep Content)';
            cascadeLog.push('Tavily: Success');
            return true;
          }
        }
        cascadeLog.push(`Tavily: Status ${res.status}`);
      } catch (err) {
        cascadeLog.push('Tavily: Timeout / Error');
      }
      return false;
    };

    // Helper: Try Serper.dev (Google Search API) with 3s timeout
    const trySerper = async (): Promise<boolean> => {
      if (!serperApiKey || !serperApiKey.trim()) return false;
      try {
        const res = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperApiKey.trim(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ q: cleanQuery, num: 5 }),
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.organic && data.organic.length > 0) {
            results = data.organic.map((item: any) => ({
              title: item.title || '',
              snippet: item.snippet || '',
              url: item.link || '',
            }));
            providerUsed = 'Google Search (Serper.dev)';
            cascadeLog.push('Serper: Success');
            return true;
          }
        }
        cascadeLog.push(`Serper: Status ${res.status}`);
      } catch (err) {
        cascadeLog.push('Serper: Timeout / Error');
      }
      return false;
    };

    // Helper: Try Google Custom Search (Official Google CSE)
    const tryGoogleCSE = async (): Promise<boolean> => {
      if (!googleApiKey || !googleApiKey.trim() || !googleCx || !googleCx.trim()) return false;
      try {
        const gUrl = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(
          googleApiKey.trim()
        )}&cx=${encodeURIComponent(googleCx.trim())}&q=${encodeURIComponent(cleanQuery)}&num=5`;
        const res = await fetch(gUrl, { signal: AbortSignal.timeout(3000) });
        if (res.ok) {
          const data = await res.json();
          if (data.items && data.items.length > 0) {
            results = data.items.map((item: any) => ({
              title: item.title || '',
              snippet: item.snippet || '',
              url: item.link || '',
            }));
            providerUsed = 'Google Cloud CSE';
            cascadeLog.push('GoogleCSE: Success');
            return true;
          }
        }
        cascadeLog.push(`GoogleCSE: Status ${res.status}`);
      } catch (err) {
        cascadeLog.push('GoogleCSE: Error');
      }
      return false;
    };

    // Helper: Try DuckDuckGo (Free Fallback) with 2.5s timeout
    const tryDuckDuckGo = async (): Promise<boolean> => {
      try {
        const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(cleanQuery)}`;
        const res = await fetch(ddgUrl, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml',
          },
          signal: AbortSignal.timeout(2500),
        });

        if (res.ok) {
          const html = await res.text();
          const resultBlocks = html.split('<div class="result results_links');

          for (let i = 1; i < Math.min(resultBlocks.length, 5); i++) {
            const block = resultBlocks[i];

            const titleMatch =
              block.match(/<a class="result__snippet[^>]*>([\s\S]*?)<\/a>/) ||
              block.match(/<h2 class="result__title">[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/);
            const title = titleMatch ? stripHtml(titleMatch[1]).trim() : '';

            const snippetMatch = block.match(/<a class="result__snippet[^>]*>([\s\S]*?)<\/a>/);
            const snippet = snippetMatch ? stripHtml(snippetMatch[1]).trim() : '';

            const urlMatch =
              block.match(/class="result__url"[^>]*href="([^"]+)"/) ||
              block.match(/href="([^"]*uddg=[^"]*)"/);
            let url = urlMatch ? urlMatch[1] : '';

            if (url.includes('uddg=')) {
              try {
                const rawUddg = url.split('uddg=')[1].split('&')[0];
                url = decodeURIComponent(rawUddg);
              } catch {}
            }

            if (title || snippet) {
              results.push({
                title: title || cleanQuery,
                snippet: snippet || title,
                url: url.startsWith('http') ? url : `https://${url}`,
              });
            }
          }

          if (results.length > 0) {
            providerUsed = 'DuckDuckGo (Free Fallback)';
            cascadeLog.push('DuckDuckGo: Success');
            return true;
          }
        }
        cascadeLog.push(`DuckDuckGo: Status ${res.status}`);
      } catch (err) {
        cascadeLog.push('DuckDuckGo: Timeout / Error');
      }
      return false;
    };

    // Multi-tier cascade router
    if (isDeepTechnicalPlan && tavilyKey) {
      const ok = await tryTavily();
      if (!ok) {
        const serperOk = await trySerper();
        if (!serperOk) {
          const cseOk = await tryGoogleCSE();
          if (!cseOk) await tryDuckDuckGo();
        }
      }
    } else {
      let ok = await trySerper();
      if (!ok) ok = await tryTavily();
      if (!ok) ok = await tryGoogleCSE();
      if (!ok) await tryDuckDuckGo();
    }

    if (results.length === 0) {
      return NextResponse.json({
        query: cleanQuery,
        results: [],
        provider: 'None (Search Exhausted)',
        cascadeLog,
      });
    }

    const context = results
      .slice(0, 5)
      .map(
        (r, i) =>
          `[Source ${i + 1}]: ${r.title}\nURL: ${r.url}\nSummary: ${(r.snippet || '').trim().slice(0, 1200)}`
      )
      .join('\n\n');

    const sources = results.slice(0, 5).map((r) => ({
      title: r.title,
      url: r.url,
    }));

    return NextResponse.json({
      query: cleanQuery,
      context,
      sources,
      provider: providerUsed,
      intent: isDeepTechnicalPlan ? 'Technical Documentation / Code' : 'General Fact / Real-time',
      cascadeLog,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Search processing failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>?/gm, '');
}
