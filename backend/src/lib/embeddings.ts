import { env } from '../config/env';

const LOCAL_DIM = 256;

function hashTokenToBucket(token: string, seed = 0): number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % LOCAL_DIM;
}

export function computeLocalEmbedding(text: string): number[] {
  const vec = new Array<number>(LOCAL_DIM).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    vec[hashTokenToBucket(tok, 17)] += 1.0;
    if (tok.length >= 4) {
      for (let g = 0; g <= tok.length - 3; g++) {
        const tri = tok.slice(g, g + 3);
        vec[hashTokenToBucket(tri, 53)] += 0.35;
      }
    }
    if (i + 1 < tokens.length) {
      const bigram = `${tok}_${tokens[i + 1]}`;
      vec[hashTokenToBucket(bigram, 97)] += 0.7;
    }
  }

  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < vec.length; i++) vec[i] = Number((vec[i] / norm).toFixed(6));
  }
  return vec;
}

export async function generateEmbeddingVector(
  text: string
): Promise<{ vector: number[]; modelName: string; dimensions: number }> {
  if (env.geminiApiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${encodeURIComponent(
        env.geminiApiKey
      )}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'models/text-embedding-004',
          content: { parts: [{ text: text.slice(0, 8000) }] }
        })
      });
      if (res.ok) {
        const json = (await res.json()) as { embedding?: { values?: number[] } };
        const values = json.embedding?.values;
        if (Array.isArray(values) && values.length > 0) {
          return { vector: values, modelName: 'gemini-text-embedding-004', dimensions: values.length };
        }
      }
    } catch {
      // Fallback gracefully to offline deterministic vector embedding
    }
  }

  const local = computeLocalEmbedding(text);
  return { vector: local, modelName: 'local-tfidf-256', dimensions: LOCAL_DIM };
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}
