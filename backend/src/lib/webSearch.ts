import { env } from '../config/env';

export interface ExternalSourceCitation {
  title: string;
  url: string;
  snippet: string;
  provider: 'WIKIPEDIA' | 'DUCKDUCKGO';
}

function cleanQueryForSearch(raw: string): string {
  return raw
    .replace(/^(what is|who is|explain|define|tell me about|how does|how to|summarize|describe|why is)\s+/i, '')
    .replace(/[?!.]+$/g, '')
    .trim();
}

function stripHtmlTags(text: string): string {
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function searchWikipedia(query: string, limit = 2): Promise<ExternalSourceCitation[]> {
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&srlimit=${limit}&format=json&origin=*`;
    const res = await fetch(searchUrl, {
      headers: { 'User-Agent': 'SmartLMS-AI-Tutor/2.0' },
      signal: AbortSignal.timeout(3500)
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      query?: { search?: Array<{ title: string; snippet: string }> };
    };
    const items = json.query?.search || [];
    if (items.length === 0) return [];

    // Fetch concise summary of top result
    const topTitle = items[0].title;
    let topSummary = stripHtmlTags(items[0].snippet);
    try {
      const sumRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle.replace(/ /g, '_'))}`,
        {
          headers: { 'User-Agent': 'SmartLMS-AI-Tutor/2.0' },
          signal: AbortSignal.timeout(3000)
        }
      );
      if (sumRes.ok) {
        const sumJson = (await sumRes.json()) as { extract?: string };
        if (sumJson.extract) topSummary = sumJson.extract.slice(0, 600);
      }
    } catch {
      // keep search snippet
    }

    return items.map((item, idx) => ({
      title: item.title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
      snippet: idx === 0 ? topSummary : stripHtmlTags(item.snippet),
      provider: 'WIKIPEDIA' as const
    }));
  } catch {
    return [];
  }
}

async function searchDuckDuckGo(query: string): Promise<ExternalSourceCitation[]> {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SmartLMS-AI-Tutor/2.0' },
      signal: AbortSignal.timeout(3000)
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
      RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
    };

    const results: ExternalSourceCitation[] = [];
    if (json.AbstractText && json.AbstractURL) {
      results.push({
        title: json.Heading || query,
        url: json.AbstractURL,
        snippet: json.AbstractText.slice(0, 500),
        provider: 'DUCKDUCKGO'
      });
    }
    for (const rel of json.RelatedTopics || []) {
      if (results.length >= 2) break;
      if (rel.Text && rel.FirstURL) {
        results.push({
          title: rel.Text.split(' - ')[0].slice(0, 80),
          url: rel.FirstURL,
          snippet: rel.Text.slice(0, 320),
          provider: 'DUCKDUCKGO'
        });
      }
    }
    return results;
  } catch {
    return [];
  }
}

export async function searchExternalKnowledge(query: string): Promise<ExternalSourceCitation[]> {
  if (!env.enableExternalAiSearch) return [];
  const cleaned = cleanQueryForSearch(query);
  if (cleaned.length < 2) return [];

  const [wiki, ddg] = await Promise.all([searchWikipedia(cleaned, 2), searchDuckDuckGo(cleaned)]);
  const combined = [...wiki, ...ddg];
  const seenUrls = new Set<string>();
  return combined.filter((item) => {
    if (!item.url || seenUrls.has(item.url)) return false;
    seenUrls.add(item.url);
    return true;
  }).slice(0, 4);
}
