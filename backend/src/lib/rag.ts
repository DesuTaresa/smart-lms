import zlib from 'zlib';
import { env } from '../config/env';
import { prisma } from './prisma';
import { computeLocalEmbedding, cosineSimilarity, generateEmbeddingVector } from './embeddings';
import { ExternalSourceCitation, searchExternalKnowledge } from './webSearch';

export interface RagCitation {
  moduleId: string;
  moduleTitle: string;
  courseTitle: string;
  snippet: string;
  score: number;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'what', 'how', 'can', 'are', 'you',
  'your', 'about', 'into', 'will', 'does', 'when', 'where', 'which', 'explain', 'please', 'tell', 'help'
]);

export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

export function extractKeywords(text: string): string {
  return Array.from(new Set(tokenizeText(text).filter((w) => w.length >= 3)))
    .slice(0, 30)
    .join(',');
}

export function chunkModuleText(moduleTitle: string, text: string, chunkSize = 700): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const paragraphs = cleaned.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let buffer = '';

  for (const para of paragraphs) {
    if ((buffer + '\n\n' + para).length <= chunkSize) {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    } else {
      if (buffer) chunks.push(`${moduleTitle} — ${buffer}`);
      if (para.length <= chunkSize) {
        buffer = para;
      } else {
        for (let i = 0; i < para.length; i += chunkSize) {
          chunks.push(`${moduleTitle} — ${para.slice(i, i + chunkSize)}`);
        }
        buffer = '';
      }
    }
  }
  if (buffer) chunks.push(`${moduleTitle} — ${buffer}`);
  return chunks;
}

export function extractTextFromDocxBuffer(buffer: Buffer): string {
  try {
    let offset = 0;
    while (offset + 30 < buffer.length) {
      const sig = buffer.readUInt32LE(offset);
      if (sig !== 0x04034b50) {
        offset++;
        continue;
      }
      const compression = buffer.readUInt16LE(offset + 8);
      const compSize = buffer.readUInt32LE(offset + 18);
      const nameLen = buffer.readUInt16LE(offset + 26);
      const extraLen = buffer.readUInt16LE(offset + 28);
      const fileName = buffer.subarray(offset + 30, offset + 30 + nameLen).toString('utf8');
      const dataStart = offset + 30 + nameLen + extraLen;
      const compressedData = buffer.subarray(dataStart, dataStart + compSize);

      if (fileName === 'word/document.xml') {
        const xmlBuf =
          compression === 8 ? zlib.inflateRawSync(compressedData) : compression === 0 ? compressedData : Buffer.alloc(0);
        const xml = xmlBuf.toString('utf8');
        const stripped = xml
          .replace(/<\/w:p>/g, '\n')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/[ \t]+/g, ' ')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
        if (stripped) return stripped.slice(0, 150000);
      }
      offset = Math.max(offset + 1, dataStart + compSize);
    }
  } catch {
    // fallback below
  }
  const readable = buffer.toString('utf8').match(/[a-zA-Z0-9.,:;!?()\-\s]{10,}/g) || [];
  return readable.join(' ').slice(0, 50000);
}

export function extractTextFromUploadedFile(buffer: Buffer, mimeType: string, originalName: string): string {
  const lower = originalName.toLowerCase();
  if (
    mimeType.startsWith('text/') ||
    lower.endsWith('.md') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.json') ||
    lower.endsWith('.ts') ||
    lower.endsWith('.js') ||
    lower.endsWith('.html')
  ) {
    return buffer.toString('utf8').slice(0, 150000);
  }
  if (lower.endsWith('.docx') || mimeType.includes('wordprocessingml')) {
    const docText = extractTextFromDocxBuffer(buffer);
    return docText || `Uploaded DOCX document: ${originalName}`;
  }
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    const raw = buffer.toString('latin1');
    const matches = raw.match(/\(([^()]{3,200})\)/g) || [];
    const extracted = matches
      .map((m) => m.slice(1, -1).replace(/\\[nrt()\\]/g, ' '))
      .filter((s) => /[a-zA-Z]{2,}/.test(s))
      .join(' ');
    return extracted || `Uploaded PDF document: ${originalName}`;
  }
  return `Uploaded learning resource file: ${originalName}`;
}

export async function indexModuleChunkEmbeddings(
  chunks: Array<{ id: string; moduleId: string; content: string }>
): Promise<void> {
  for (const ch of chunks) {
    const emb = await generateEmbeddingVector(ch.content);
    await prisma.documentEmbedding.upsert({
      where: { chunkId: ch.id },
      update: { vector: emb.vector, dimensions: emb.dimensions, modelName: emb.modelName },
      create: {
        chunkId: ch.id,
        moduleId: ch.moduleId,
        vector: emb.vector,
        dimensions: emb.dimensions,
        modelName: emb.modelName
      }
    });
  }
}

interface WebsiteFaq {
  keywords: string[];
  answer: Record<'EN' | 'OM' | 'AM', string>;
}

const WEBSITE_FAQS: WebsiteFaq[] = [
  {
    keywords: ['live class', 'join class', 'jitsi', 'online session', 'meeting'],
    answer: {
      EN: 'To join a live online class:\n1) Open **Live Classes** in the sidebar.\n2) Only sessions scheduled and published for your enrolled courses appear.\n3) Click **Join Class** on an active/upcoming session to launch the trainer-controlled Jitsi Meet session.\n4) Check in on **Scan Attendance QR** during the first 15 minutes to be marked **Present**.',
      OM: 'Kutaa onlaayinii (Live Class) seenuuf:\n1) Menu cinaa irraa **Live Classes** banaa.\n2) **Join Class** tuqaa.',
      AM: 'የቀጥታ የመስመር ላይ ክፍል ለመቀላቀል **Live Classes**ን ይክፈቱና **Join Class** የሚለውን ይጫኑ።'
    }
  },
  {
    keywords: ['attendance', 'scan qr', 'present', 'late', 'absent', '15 minute', 'camera'],
    answer: {
      EN: 'To check in or view attendance:\n1) Open **Scan Attendance QR** and allow camera access during a session.\n2) Joining before or within the first **15 minutes** marks you **Present**; after 15 minutes marks **Late**; not scanning before close marks **Absent**.',
      OM: 'Hirmaannaa galmeessuuf **Koodii QR Hirmaannaa** banaa. Daqiiqaa 15 jalqabaa keessatti **Present**, booda **Late**, osoo hin galmeessiin **Absent**.',
      AM: 'መገኘትዎን ለመመዝገብ **QR መገኘት ስካን**ን ይክፈቱ። በመጀመሪያዎቹ 15 ደቂቃዎች **Present**፣ ከዚያ በኋላ **Late**፣ ካልተመዘገቡ **Absent** ይሆናሉ።'
    }
  },
  {
    keywords: ['module', 'access module', 'learning material', 'download material', 'lesson'],
    answer: {
      EN: 'Open **Learning Modules** from the sidebar, select your enrolled course, read materials or download files, and click **Mark Module Complete** to advance progress.',
      OM: 'Menu irraa **Mojuulota Barnootaa** banaatii koorsii keessan dubbisaa ykn buufadhaa.',
      AM: '**የመማሪያ ሞጁሎች**ን ይክፈቱ፣ ኮርስዎን ይምረጡ እና ትምህርቱን ያንብቡ።'
    }
  },
  {
    keywords: ['eligible', 'certificate', 'download certificate'],
    answer: {
      EN: 'Complete all course modules -> Status becomes **Eligible** -> Visit **Certificates** and click **Request Certificate Verification** -> Download your PDF once approved by an Administrator.',
      OM: 'Mojuulota xumuraa -> Fuula **Waraqaa Ragaa** irraa mirkaneessa gaafadhaa -> Erga bulchaan hayyamee PDF buufadhaa.',
      AM: 'ሁሉንም ሞጁሎች ያጠናቅቁ -> በ**ሰርተፍኬቶች** ገጽ ላይ ማረጋገጫ ይጠይቁ -> ሲጸድቅ PDF ያውርዱ።'
    }
  },
  {
    keywords: ['reset password', 'forgot password', 'change password'],
    answer: {
      EN: 'Use **Profile & Security** -> **Change Password** when logged in, or click **Forgot Password?** on the login screen.',
      OM: 'Jijjiirraa jecha iccitiif **Piroofaayilii** ykn fuula seensaa irratti **Forgot Password?** fayyadamaa.',
      AM: 'የይለፍ ቃልዎን ለመቀየር **መገለጫ እና ደህንነት** ወይም በመግቢያው ላይ **Forgot Password?** የሚለውን ይጠቀሙ።'
    }
  }
];

export function matchWebsiteFaq(query: string, language: 'EN' | 'OM' | 'AM'): string | null {
  const lower = query.toLowerCase();
  const isWebsiteQuestion =
    /(how do i|how can i|where do i|check my attendance|mark attendance|scan qr|join class|live class|access my|download my|contact my|reset my|forgot my|certificate eligib)/.test(
      lower
    );
  if (!isWebsiteQuestion) return null;

  let best: WebsiteFaq | null = null;
  let bestHits = 0;
  for (const faq of WEBSITE_FAQS) {
    const hits = faq.keywords.filter((k) => lower.includes(k)).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = faq;
    }
  }
  return best && bestHits > 0 ? best.answer[language] || best.answer.EN : null;
}

/**
 * Safe deterministic math solver for arithmetic & linear equations without eval()
 */
export function trySolveMathQuery(query: string): string | null {
  const cleaned = query.replace(/[^0-9+\-*/().^\s]/g, '').trim();
  if (!cleaned || !/[0-9]/.test(cleaned) || !/[+\-*/^]/.test(cleaned)) return null;
  if (!/^[0-9+\-*/().^\s]+$/.test(cleaned)) return null;

  try {
    const tokens = cleaned.match(/(\d+(?:\.\d+)?|\^|\*|\/|\+|-|\(|\))/g);
    if (!tokens || tokens.length < 3) return null;
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseExpr = (): number => {
      let val = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = consume();
        const rhs = parseTerm();
        val = op === '+' ? val + rhs : val - rhs;
      }
      return val;
    };

    const parseTerm = (): number => {
      let val = parsePower();
      while (peek() === '*' || peek() === '/') {
        const op = consume();
        const rhs = parsePower();
        if (op === '/' && rhs === 0) throw new Error('Division by zero');
        val = op === '*' ? val * rhs : val / rhs;
      }
      return val;
    };

    const parsePower = (): number => {
      let base = parsePrimary();
      if (peek() === '^') {
        consume();
        base = Math.pow(base, parsePower());
      }
      return base;
    };

    const parsePrimary = (): number => {
      const tok = peek();
      if (tok === '(') {
        consume();
        const inner = parseExpr();
        if (consume() !== ')') throw new Error('Unmatched parenthesis');
        return inner;
      }
      if (tok === '-') {
        consume();
        return -parsePrimary();
      }
      consume();
      const num = Number(tok);
      if (Number.isNaN(num)) throw new Error('Invalid number');
      return num;
    };

    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return `**[Step-by-Step Mathematics Solution]**\n\nExpression: \`${cleaned}\`\nResult: **${Number(result.toFixed(6))}**`;
  } catch {
    return null;
  }
}

interface GeneralDomainTopic {
  keywords: string[];
  subject: string;
  title: string;
  explanation: string;
  example?: string;
}

const GENERAL_ACADEMIC_KNOWLEDGE: GeneralDomainTopic[] = [
  {
    keywords: ['react', 'jsx', 'usestate', 'useeffect', 'component', 'props', 'hooks'],
    subject: 'Computer Science / Web Development',
    title: 'React.js Components & Hooks',
    explanation:
      'React is a declarative UI library where reusable functional components accept `props` and manage reactive state with Hooks such as `useState` and side-effects with `useEffect`.',
    example: `import { useState } from 'react';\nexport function Counter() {\n  const [count, setCount] = useState(0);\n  return <button onClick={() => setCount(c => c + 1)}>{count}</button>;\n}`
  },
  {
    keywords: ['typescript', 'interface', 'generic', 'static typing'],
    subject: 'Programming Languages',
    title: 'TypeScript Type System',
    explanation:
      'TypeScript adds compile-time static types on top of JavaScript using `interface`, `type`, unions, and generics to catch defects before runtime.',
    example: `interface ApiResponse<T> { success: boolean; data: T; }\nfunction unwrap<T>(res: ApiResponse<T>): T { return res.data; }`
  },
  {
    keywords: ['python', 'django', 'flask', 'oop', 'algorithm', 'big o', 'data structure'],
    subject: 'Computer Science & Backend',
    title: 'Python, Algorithms & Backend Engineering',
    explanation:
      'Python emphasizes readable syntax and powers web backends (Django, Flask) and AI/Data Science. When analyzing algorithms, evaluate time & space complexity with Big-O notation (e.g., O(1) hash lookup vs O(n log n) sorting).',
    example: `def binary_search(arr: list[int], target: int) -> int:\n    lo, hi = 0, len(arr) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if arr[mid] == target: return mid\n        if arr[mid] < target: lo = mid + 1\n        else: hi = mid - 1\n    return -1`
  },
  {
    keywords: ['calculus', 'derivative', 'integral', 'algebra', 'matrix', 'probability', 'statistics', 'pythagorean'],
    subject: 'Mathematics',
    title: 'Mathematics Fundamentals',
    explanation:
      '• **Algebra**: Isolate unknowns by applying symmetric inverse operations.\n• **Calculus**: A derivative represents instantaneous rate of change (slope of tangent line); an integral computes accumulated area under a curve.\n• **Statistics**: Mean measures central tendency, while standard deviation measures spread around the mean.',
    example: 'Power Rule for Derivatives: d/dx (x^n) = n * x^(n - 1)\nExample: d/dx (x^3 + 4x) = 3x^2 + 4'
  },
  {
    keywords: ['physics', 'newton', 'force', 'velocity', 'chemistry', 'atom', 'biology', 'dna', 'cell', 'photosynthesis'],
    subject: 'Natural Sciences',
    title: 'Core Science Principles',
    explanation:
      '• **Physics**: Newton’s Second Law relates force, mass, and acceleration (`F = m * a`).\n• **Chemistry**: Chemical reactions conserve mass and rearrange valence electrons via covalent or ionic bonds.\n• **Biology**: DNA encodes genetic instructions transcribed into RNA and translated into proteins inside cells.',
    example: 'Kinetic Energy: KE = 1/2 * m * v^2 (Joules)'
  },
  {
    keywords: ['business', 'economics', 'supply', 'demand', 'marketing', 'roi', 'accounting', 'profit'],
    subject: 'Business & Economics',
    title: 'Business, Finance & Economics',
    explanation:
      '• **Microeconomics**: Market equilibrium occurs where quantity demanded equals quantity supplied.\n• **Finance**: Return on Investment (ROI) = `(Net Profit / Cost of Investment) × 100%`.\n• **Management**: Clear OKRs align measurable deliverables with customer outcomes.'
  },
  {
    keywords: ['postgres', 'postgresql', 'mysql', 'sql', 'mongodb', 'database', 'normalization', 'join'],
    subject: 'Databases',
    title: 'SQL, Normalization & Relational Design',
    explanation:
      'Relational databases enforce 3rd Normal Form (3NF) with primary keys, foreign keys, unique constraints, and B-tree indexes so data stays consistent and queries scale efficiently.',
    example: `SELECT c.code, COUNT(e.id) AS total_students\nFROM courses c LEFT JOIN student_enrollments e ON e.course_id = c.id\nGROUP BY c.code;`
  }
];

function matchBuiltInAcademicKnowledge(query: string): GeneralDomainTopic | null {
  const lower = query.toLowerCase();
  let best: GeneralDomainTopic | null = null;
  let bestHits = 0;
  for (const topic of GENERAL_ACADEMIC_KNOWLEDGE) {
    const hits = topic.keywords.reduce((acc, k) => acc + (lower.includes(k) ? 1 : 0), 0);
    if (hits > bestHits) {
      bestHits = hits;
      best = topic;
    }
  }
  return bestHits > 0 ? best : null;
}

export async function retrieveRelevantChunks(
  query: string,
  allowedCourseIds: string[],
  selectedCourseId?: string | null,
  limit = 4
): Promise<RagCitation[]> {
  if (allowedCourseIds.length === 0) return [];

  const targetCourseIds =
    selectedCourseId && allowedCourseIds.includes(selectedCourseId) ? [selectedCourseId] : allowedCourseIds;

  const chunks = await prisma.moduleChunk.findMany({
    where: {
      module: { isPublished: true, courseId: { in: targetCourseIds } }
    },
    include: {
      embedding: true,
      module: { include: { course: { select: { title: true } } } }
    },
    take: 350
  });

  const queryTerms = tokenizeText(query);
  if (queryTerms.length === 0) return [];

  const queryVec = computeLocalEmbedding(query);

  const scored = chunks
    .map((chunk) => {
      const contentLower = chunk.content.toLowerCase();
      const titleLower = chunk.module.title.toLowerCase();
      const keywords = chunk.keywords.split(',').filter(Boolean);

      let score = 0;
      for (const term of queryTerms) {
        if (titleLower.includes(term)) score += 2.5;
        if (keywords.includes(term)) score += 2.0;
        const occurrences = contentLower.split(term).length - 1;
        score += Math.min(occurrences, 4) * 1.1;
      }
      if (contentLower.includes(query.toLowerCase())) score += 4;

      const vec =
        chunk.embedding && chunk.embedding.dimensions === 256
          ? chunk.embedding.vector
          : computeLocalEmbedding(chunk.content);
      const sim = cosineSimilarity(queryVec, vec);
      score += sim * 5.0;

      return {
        moduleId: chunk.moduleId,
        moduleTitle: chunk.module.title,
        courseTitle: chunk.module.course.title,
        snippet: chunk.content.slice(0, 450),
        score: Number(score.toFixed(2))
      };
    })
    .filter((item) => item.score >= 2.2)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit);
}

async function callConfiguredLlmProvider(
  systemPrompt: string,
  prompt: string,
  history: Array<{ role: string; content: string }>
): Promise<string | null> {
  const recentHistory = history.slice(-8);

  if (env.geminiApiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent?key=${encodeURIComponent(
        env.geminiApiKey
      )}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            ...recentHistory.map((m) => ({
              role: m.role === 'ASSISTANT' ? 'model' : 'user',
              parts: [{ text: m.content }]
            })),
            { role: 'user', parts: [{ text: prompt }] }
          ],
          generationConfig: { temperature: 0.4, maxOutputTokens: 1200 }
        }),
        signal: AbortSignal.timeout(15000)
      });
      if (response.ok) {
        const json = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return text;
      }
    } catch {
      // Fall through cleanly
    }
  }

  if (env.openaiApiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openaiApiKey}`
        },
        body: JSON.stringify({
          model: env.openaiModel,
          temperature: 0.4,
          max_tokens: 1200,
          messages: [
            { role: 'system', content: systemPrompt },
            ...recentHistory.map((m) => ({
              role: m.role === 'ASSISTANT' ? 'assistant' : 'user',
              content: m.content
            })),
            { role: 'user', content: prompt }
          ]
        }),
        signal: AbortSignal.timeout(15000)
      });
      if (response.ok) {
        const json = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = json.choices?.[0]?.message?.content?.trim();
        if (text) return text;
      }
    } catch {
      // Fall through cleanly
    }
  }

  return null;
}

function resolveFollowUpQuery(prompt: string, history: Array<{ role: string; content: string }>): string {
  const lower = prompt.trim().toLowerCase();
  const isVagueFollowUp =
    prompt.trim().split(/\s+/).length <= 8 &&
    /(more|example|detail|explain that|why|how does that|step by step|summarize|quiz|exercise|further|clarify)/.test(
      lower
    );
  if (!isVagueFollowUp || history.length === 0) return prompt;

  const prevUserTurns = history.filter((m) => m.role === 'USER').slice(-2);
  if (prevUserTurns.length === 0) return prompt;
  return `${prevUserTurns[prevUserTurns.length - 1].content} — Follow-up: ${prompt}`;
}

export async function generateHybridAiAnswer(input: {
  prompt: string;
  language: 'EN' | 'OM' | 'AM';
  allowedCourseIds: string[];
  selectedCourseId?: string | null;
  lessonContext?: {
    title: string;
    overview: string;
    explanationMarkdown: string;
    challengePrompt?: string | null;
  } | null;
  studentCode?: string;
  hintMode?: boolean;
  history: Array<{ role: string; content: string }>;
}): Promise<{
  answer: string;
  citations: RagCitation[];
  externalSources: ExternalSourceCitation[];
  mode: 'WEBSITE_GUIDE' | 'LLM_HYBRID' | 'HYBRID_COMBINED' | 'MODULE_RAG' | 'GENERAL_KNOWLEDGE';
}> {
  // 1. Platform / Website assistance
  const faqAnswer = matchWebsiteFaq(input.prompt, input.language);
  if (faqAnswer) {
    return { answer: faqAnswer, citations: [], externalSources: [], mode: 'WEBSITE_GUIDE' };
  }

  const effectiveQuery = resolveFollowUpQuery(input.prompt, input.history);
  const lower = effectiveQuery.toLowerCase();
  const explicitlyAsksUploaded = /(my module|uploaded module|uploaded file|lecture|module \d|course material|summarize module)/.test(
    lower
  );

  // 2. Gather BOTH internal uploaded module context AND external web sources in parallel
  const [citations, externalSources] = await Promise.all([
    retrieveRelevantChunks(effectiveQuery, input.allowedCourseIds, input.selectedCourseId, 4),
    explicitlyAsksUploaded ? Promise.resolve([]) : searchExternalKnowledge(effectiveQuery)
  ]);

  const langLabel = input.language === 'OM' ? 'Afaan Oromoo' : input.language === 'AM' ? 'Amharic (አማርኛ)' : 'English';
  const moduleContext =
    citations.length > 0
      ? citations.map((c, idx) => `[Uploaded Module ${idx + 1}: ${c.courseTitle} / ${c.moduleTitle}]\n${c.snippet}`).join('\n\n')
      : 'None matched.';
  const webContext =
    externalSources.length > 0
      ? externalSources.map((s, idx) => `[External Source ${idx + 1}: ${s.title} (${s.url})]\n${s.snippet}`).join('\n\n')
      : 'None fetched.';

  const systemPrompt = [
    'You are an expert, ChatGPT/Claude/Gemini-level Intelligent Educational AI Tutor integrated into SmartLMS.',
    `Always reply in clear, well-structured ${langLabel}.`,
    'Answer questions across ALL academic and professional domains: programming, mathematics, science, business, technology, history, writing, and study skills.',
    'Do NOT restrict yourself to uploaded modules. Use your general knowledge AND the contexts below when helpful.',
    'Whenever you draw from UPLOADED COURSE MATERIALS, explicitly label that section "[From Your Uploaded Learning Modules]".',
    'Whenever you use EXTERNAL VERIFIED SOURCES or general knowledge, label it "[General Knowledge & External Sources]" and include clickable markdown citations.',
    'If information is uncertain or cannot be verified, explicitly state your uncertainty rather than inventing facts.',
    input.hintMode
      ? 'IMPORTANT TUTORING RULE: The student is working on an interactive coding exercise. Give a helpful Socratic hint, explain any syntax/logic errors in their code, and guide them step by step WITHOUT giving away the entire final answer.'
      : '',
    input.lessonContext
      ? `\nCURRENT LESSON CONTEXT:\nTitle: ${input.lessonContext.title}\nOverview: ${input.lessonContext.overview}\nChallenge: ${input.lessonContext.challengePrompt || 'None'}\nContent:\n${input.lessonContext.explanationMarkdown.slice(0, 2000)}`
      : '',
    input.studentCode ? `\nSTUDENT CURRENT CODE:\n${input.studentCode.slice(0, 2000)}` : '',
    '',
    'UPLOADED COURSE MATERIALS CONTEXT:',
    moduleContext,
    '',
    'EXTERNAL SEARCH CONTEXT:',
    webContext
  ].join('\n');

  // 3. Try configured LLM provider (Gemini or OpenAI) first
  const llmReply = await callConfiguredLlmProvider(systemPrompt, input.prompt, input.history);
  if (llmReply) {
    return {
      answer: llmReply,
      citations,
      externalSources,
      mode: 'LLM_HYBRID'
    };
  }

  // 4. Intelligent Offline / External-Search Fallback Agent
  const sections: string[] = [];

  if (input.lessonContext) {
    if (input.hintMode || /(hint|error|debug|help me|why)/i.test(input.prompt)) {
      const hintParts = [
        `**[In-Lesson Coding Tutor — ${input.lessonContext.title}]**`,
        `Goal: ${input.lessonContext.challengePrompt || input.lessonContext.overview}`,
        'Hint: Review the core syntax from the lesson above and compare your code step-by-step against the expected output—try testing a small `print()` / `console.log()` check first rather than changing everything at once.'
      ];
      if (input.studentCode && input.studentCode.trim()) {
        const unclosedParens =
          (input.studentCode.match(/\(/g)?.length || 0) !== (input.studentCode.match(/\)/g)?.length || 0);
        const unclosedBraces =
          (input.studentCode.match(/\{/g)?.length || 0) !== (input.studentCode.match(/\}/g)?.length || 0);
        if (unclosedParens || unclosedBraces) {
          hintParts.push(
            'Syntax Check Notice: Your submitted snippet appears to have mismatched parentheses `()` or curly braces `{}`—check those lines carefully.'
          );
        }
      }
      sections.push(hintParts.join('\n\n'));
    } else {
      sections.push(
        `**[From Current Lesson: ${input.lessonContext.title}]**\n\n${input.lessonContext.explanationMarkdown.slice(0, 900)}`
      );
    }
  }

  if (citations.length > 0) {
    const modLines = citations.map((c, i) => `${i + 1}. **${c.moduleTitle}** (${c.courseTitle}):\n${c.snippet}`).join('\n\n');
    sections.push(`**[From Your Uploaded Learning Modules]**\n\n${modLines}`);
  }

  const mathSolution = trySolveMathQuery(input.prompt);
  if (mathSolution) {
    sections.push(mathSolution);
  }

  const builtinTopic = matchBuiltInAcademicKnowledge(effectiveQuery);
  if (builtinTopic) {
    const topicBlock = [
      `**[General Academic & Technical Knowledge — ${builtinTopic.subject}: ${builtinTopic.title}]**`,
      builtinTopic.explanation,
      builtinTopic.example ? `\`\`\`text\n${builtinTopic.example}\n\`\`\`` : ''
    ]
      .filter(Boolean)
      .join('\n\n');
    sections.push(topicBlock);
  }

  if (externalSources.length > 0) {
    const extLines = externalSources
      .map((s) => `• **[${s.title}](${s.url})** (${s.provider}): ${s.snippet}`)
      .join('\n\n');
    sections.push(`**[External Verified Sources]**\n\n${extLines}`);
  }

  if (sections.length > 0) {
    const mode =
      citations.length > 0 && (externalSources.length > 0 || builtinTopic || mathSolution)
        ? 'HYBRID_COMBINED'
        : citations.length > 0
        ? 'MODULE_RAG'
        : 'GENERAL_KNOWLEDGE';
    return {
      answer: sections.join('\n\n---\n\n'),
      citations,
      externalSources,
      mode
    };
  }

  // 5. Honest uncertainty message when offline & outside local knowledge
  const uncertainMsg: Record<'EN' | 'OM' | 'AM', string> = {
    EN: 'I do not have enough verified offline or external context right now to answer that specific question with certainty (note: no cloud LLM API key is configured and external search could not retrieve a verified match). Configure `GEMINI_API_KEY` or `OPENAI_API_KEY` for full open-ended tutoring, or rephrase your question around programming, math, science, business, or your uploaded modules.',
    OM: 'Gaaffii kanaaf yeroo ammaa odeeffannoo mirkanaa’aa gahaa hin arganne (furtuun API AI hin hidhamne ykn barbaachi alaa hin milkoofne). Maaloo `GEMINI_API_KEY` ykn `OPENAI_API_KEY` galchaa yookiin waa’ee pirograamingii, herregaa, saayinsii, daldalaa ykn mojuulota keessanii gaafadhaa.',
    AM: 'ለዚህ ጥያቄ አሁን ላይ በቂ የተረጋገጠ መረጃ አላገኘሁም (የክላውድ AI ቁልፍ አልተዋቀረም ወይም የውጭ ፍለጋ አልተገኘም)። ሙሉ ለሙሉ ለመጠቀም `GEMINI_API_KEY` ወይም `OPENAI_API_KEY` ያዋቅሩ ወይም ስለ ፕሮግራሚንግ፣ ሂሳብ፣ ሳይንስ፣ ቢዝነስ ወይም ስለ ሞጁሎችዎ ይጠይቁ።'
  };

  return {
    answer: uncertainMsg[input.language] || uncertainMsg.EN,
    citations: [],
    externalSources: [],
    mode: 'GENERAL_KNOWLEDGE'
  };
}
