import zlib from 'zlib';
import { env } from '../config/env';
import { prisma } from './prisma';
import { computeLocalEmbedding, cosineSimilarity, generateEmbeddingVector } from './embeddings';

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

/**
 * Pure Node ZIP local-header parser to extract plain text from word/document.xml inside DOCX files
 */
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
    // Fallback if DOCX uses data descriptors or unusual zip framing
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
    keywords: ['attendance', 'scan qr', 'present', 'late', 'absent', '15 minute', 'camera'],
    answer: {
      EN: 'To check in or view your attendance:\n1) Open **Scan Attendance QR** in your sidebar and allow camera access during an active training session.\n2) Point your camera at the Trainer/Admin session QR code (or use the validated session token fallback).\n3) **Attendance Rules (Server Time)**: Joining before or within the first **15 minutes** of session start marks you **Present**; scanning after 15 minutes until session close marks you **Late**; not scanning before the session closes marks you **Absent**.\n4) Your full Present/Late/Absent breakdown and percentage appear on the **Attendance** page.',
      OM: 'Hirmaannaa galmeessuuf ykn ilaaluuf:\n1) Menu irraa **Koodii QR Hirmaannaa** banaatii kaameraa eeyyamaa.\n2) Koodii QR waltajjii leenjisaa agarsiisamu iskaan godhaa.\n3) **Seera Hirmaannaa**: Daqiiqaa **15 jalqabaa** keessatti yoo iskaan gootan **Present**, daqiiqaa 15 booda **Late**, osoo hin iskaan godhiin yoo cufame **Absent** jedhama.',
      AM: 'መገኘትዎን ለመመዝገብ ወይም ለማየት፡\n1) ከጎን ምናሌው **QR መገኘት ስካን** የሚለውን ይክፈቱ እና ካሜራ ይፍቀዱ።\n2) በአሰልጣኙ/አስተዳዳሪው የቀረበውን QR ኮድ ስካን ያድርጉ።\n3) **የመገኘት ደንብ**: ክፍለ ጊዜው ከጀመረ በመጀመሪያዎቹ **15 ደቂቃዎች** ውስጥ ስካን ካደረጉ **Present**፣ ከ15 ደቂቃ በኋላ **Late**፣ ሳይመዘገቡ ሲዘጋ **Absent** ይሆናሉ።'
    }
  },
  {
    keywords: ['module', 'access module', 'learning material', 'download material', 'lesson'],
    answer: {
      EN: 'To access your learning modules: 1) Open **Learning Modules** in the sidebar, 2) Choose your enrolled course, 3) Read lessons or download uploaded PDF/DOCX/TXT resources, and 4) Click **Mark Module Complete** to update your course progress.',
      OM: 'Mojuulota barnootaa argachuuf: 1) Menu cinaa irraa **Mojuulota Barnootaa** banaa, 2) Koorsii galmooftan filadhaa, 3) Barnoota dubbisaa ykn faayila buufadhaa, 4) **Mojuula Xumuri** tuqaa.',
      AM: 'የመማሪያ ሞጁሎችን ለማግኘት፡ 1) **የመማሪያ ሞጁሎች**ን ይክፈቱ፣ 2) ኮርስዎን ይምረጡ፣ 3) ትምህርቱን ያንብቡ ወይም ፋይሎችን ያውርዱ፣ 4) ሲጨርሱ **ሞጁሉን አጠናቅቅ** የሚለውን ይጫኑ።'
    }
  },
  {
    keywords: ['progress', 'completion', 'percentage'],
    answer: {
      EN: 'To check your learning progress: Visit **Dashboard** or **Learning Modules** to see completed vs. total modules and your completion percentage.',
      OM: 'Adeemsa barnootaa ilaaluuf: **Daashboordii** ykn **Mojuulota Barnootaa** banaa.',
      AM: 'የመማር ሂደትዎን ለማየት **ዳሽቦርድ** ወይም **የመማሪያ ሞጁሎች** ገጽን ይክፈቱ።'
    }
  },
  {
    keywords: ['trainer', 'contact trainer', 'mentor', 'instructor'],
    answer: {
      EN: 'To view your assigned trainer: Open your **Dashboard** to see the trainer assigned to each enrolled course along with their specialization and email.',
      OM: 'Leenjisaa keessan ilaaluuf: **Daashboordii** keessatti maqaa fi imeelii leenjisaa koorsii keessanii ilaalaa.',
      AM: 'የተመደበልዎትን አሰልጣኝ ለማየት **ዳሽቦርድ** ላይ የአሰልጣኙን ስም እና ኢሜይል ይመልከቱ።'
    }
  },
  {
    keywords: ['eligible', 'eligibility', 'certificate', 'approve', 'download certificate'],
    answer: {
      EN: 'Certificates require **Administrator Verification**: 1) Complete all required learning modules (status becomes **Eligible**), 2) Visit **Certificates** and click **Request Certificate Verification**, 3) Once Admin approves your request, download your official PDF with embedded QR verification code.',
      OM: 'Waraqaa ragaa argachuuf **Mirkaneessa Bulchaa** barbaachisa: 1) Mojuulota hunda xumuraa, 2) Fuula **Waraqaa Ragaa** irratti gaaffii ergaa, 3) Bulchaan erga mirkaneessee PDF buufadhaa.',
      AM: 'ሰርተፍኬት ለማግኘት **የአስተዳዳሪ ማረጋገጫ** ያስፈልጋል፡ 1) ሁሉንም ሞጁሎች ያጠናቅቁ፣ 2) በ**ሰርተፍኬቶች** ገጽ ላይ ማረጋገጫ ይጠይቁ፣ 3) አስተዳዳሪው ሲያጸድቅ PDF ሰርተፍኬቱን ያውርዱ።'
    }
  },
  {
    keywords: ['reset password', 'forgot password', 'change password', 'password'],
    answer: {
      EN: 'To change or reset your password: Use **Profile & Security** when logged in, or click **Forgot Password?** on the login page for a secure time-limited reset link.',
      OM: 'Jecha iccitii jijjiiruuf: Yoo seentanii jirtu ta’e **Piroofaayilii** banaa, yookiin fuula seensaa irratti **Jecha Iccitii Dagattanii?** tuqaa.',
      AM: 'የይለፍ ቃልዎን ለመቀየር **መገለጫ እና ደህንነት**ን ይጠቀሙ ወይም በመግቢያ ገጹ ላይ **የይለፍ ቃል ረሱ?** የሚለውን ይጫኑ።'
    }
  }
];

export function matchWebsiteFaq(query: string, language: 'EN' | 'OM' | 'AM'): string | null {
  const lower = query.toLowerCase();
  const isWebsiteQuestion =
    /(how do i|how can i|where do i|check my attendance|mark attendance|scan qr|access my|download my|contact my|reset my|forgot my|certificate eligib|akkamittan|akkamitti|እንዴት)/.test(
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

interface WebDevTopic {
  keywords: string[];
  title: string;
  explanation: string;
  codeExample: string;
  quizTip: string;
}

const GENERAL_WEB_DEV_KNOWLEDGE: WebDevTopic[] = [
  {
    keywords: ['react', 'jsx', 'usestate', 'useeffect', 'component', 'props', 'hooks'],
    title: 'React.js Components, Props & Hooks',
    explanation:
      'React is a declarative JavaScript library for building component-based user interfaces. Functional components accept immutable `props` and manage reactive UI state via Hooks such as `useState` and side-effects via `useEffect`.',
    codeExample: `import { useState, useEffect } from 'react';

export function Counter({ initial = 0 }: { initial?: number }) {
  const [count, setCount] = useState(initial);
  useEffect(() => {
    document.title = \`Count: \${count}\`;
  }, [count]);
  return (
    <button onClick={() => setCount((c) => c + 1)}>
      Clicked {count} times
    </button>
  );
}`,
    quizTip: 'Practice: Try lifting `count` state into a parent component and passing it down via `props`.'
  },
  {
    keywords: ['typescript', 'interface', 'type', 'generic', 'static typing'],
    title: 'TypeScript Type Safety & Interfaces',
    explanation:
      'TypeScript extends JavaScript with static type checking caught at compile time before runtime bugs occur. Use `interface` or `type` to describe API payloads, component props, and generic utility functions.',
    codeExample: `interface Student {
  id: string;
  fullName: string;
  progressPct: number;
}

function isEligible(student: Student): boolean {
  return student.progressPct >= 100;
}`,
    quizTip: 'Practice: Write a generic `ApiResponse<T>` wrapper type with `{ success: boolean; data: T }`.'
  },
  {
    keywords: ['next', 'nextjs', 'app router', 'ssr', 'server component'],
    title: 'Next.js App Router & Client/Server Components',
    explanation:
      'Next.js provides file-system routing under `app/`, built-in SSR/SSG optimization, and separation between Server Components (default) and interactive Client Components (`"use client"`).',
    codeExample: `'use client';
import { useState } from 'react';

export default function SearchBox() {
  const [query, setQuery] = useState('');
  return <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search..." />;
}`,
    quizTip: 'Tip: Keep data-fetching hooks (`useEffect`) in `"use client"` components when using browser tokens.'
  },
  {
    keywords: ['html', 'css', 'flexbox', 'grid', 'responsive', 'tailwind', 'ui', 'ux'],
    title: 'HTML5, CSS3, Responsive Design & Tailwind UI/UX',
    explanation:
      'Semantic HTML5 (`<header>`, `<main>`, `<nav>`, `<section>`) improves accessibility and SEO. Modern responsive layouts rely on CSS Flexbox (`display: flex`) for 1D rows/columns and CSS Grid (`grid-template-columns`) for 2D responsive card grids.',
    codeExample: `<div class="grid grid-cols-1 md:grid-cols-3 gap-4">
  <article class="p-4 rounded-xl border bg-white">Card 1</article>
  <article class="p-4 rounded-xl border bg-white">Card 2</article>
  <article class="p-4 rounded-xl border bg-white">Card 3</article>
</div>`,
    quizTip: 'UI/UX tip: Always ensure mobile navigation collapses cleanly and interactive controls have clear contrast.'
  },
  {
    keywords: ['javascript', 'async', 'await', 'promise', 'fetch', 'closure', 'dom', 'es6'],
    title: 'Modern JavaScript (ES6+), Promises & Async/Await',
    explanation:
      'JavaScript runs asynchronously using the Event Loop. `async`/`await` wraps `Promise` chains cleanly inside `try/catch` blocks, ideal for calling REST APIs with `fetch()`.',
    codeExample: `async function fetchCourses(token: string) {
  try {
    const res = await fetch('/api/courses', {
      headers: { Authorization: \`Bearer \${token}\` }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } catch (err) {
    console.error('Failed to load courses:', err);
  }
}`,
    quizTip: 'Practice: Always check `res.ok` because `fetch()` only rejects on network errors, not HTTP 404/500.'
  },
  {
    keywords: ['node', 'express', 'rest api', 'backend', 'middleware', 'jwt', 'auth', 'django', 'flask', 'python', 'php', 'laravel'],
    title: 'Backend REST APIs, Middleware & JWT Authentication',
    explanation:
      'Backend APIs expose structured REST endpoints (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) protected by authentication middleware (verifying JWT signatures and loading user roles from the database) plus input validation.',
    codeExample: `// Express protected route with Role-Based Access Control
app.get('/api/admin/reports', authenticate, requireRoles('ADMIN', 'SUPER_ADMIN'), (req, res) => {
  res.json({ success: true, actor: req.user.email });
});`,
    quizTip: 'Security rule: Never trust client-supplied roles; always authorize from the verified DB user on the backend.'
  },
  {
    keywords: ['postgres', 'postgresql', 'mysql', 'sql', 'mongodb', 'firebase', 'database', 'prisma', 'index', 'normalization', 'join'],
    title: 'Relational & NoSQL Databases, Normalization & Indexing',
    explanation:
      'PostgreSQL and MySQL store structured tables connected by primary keys (`PK`), foreign keys (`FK`), unique constraints (e.g., unique `(sessionId, studentId)` for attendance), and B-tree indexes for fast lookups. MongoDB & Firebase store flexible JSON documents.',
    codeExample: `SELECT s.student_code, COUNT(a.id) FILTER (WHERE a.status = 'PRESENT') AS present_count
FROM students s
LEFT JOIN attendance_records a ON a.student_id = s.id
GROUP BY s.student_code;`,
    quizTip: 'Performance tip: Add composite indexes on frequently queried foreign-key + status pairs.'
  },
  {
    keywords: ['git', 'github', 'docker', 'devops', 'deploy', 'cybersecurity', 'xss', 'sql injection', 'testing', 'debug', 'angular', 'vue'],
    title: 'Git, DevOps, Testing & Web Cybersecurity',
    explanation:
      'Version code with Git branches (`git checkout -b feature/...`), containerize builds with Docker, prevent SQL injection via parameterized ORM queries, prevent XSS by escaping output and using `helmet()`, and verify business logic with automated unit/integration tests.',
    codeExample: `# Common safe Git feature workflow
git checkout -b feat/qr-attendance
npm test
git add . && git commit -m "feat: implement QR attendance validation"`,
    quizTip: 'Debugging tip: Inspect network status codes (400 validation vs 401 unauthenticated vs 403 forbidden) first.'
  }
];

export function answerGeneralWebDevQuestion(query: string, language: 'EN' | 'OM' | 'AM'): string | null {
  const lower = query.toLowerCase();
  const isQuizRequest = /(quiz|exercise|practice question|test me)/.test(lower);
  const isDebugRequest = /(debug|error|fix|bug|broken|not working)/.test(lower);

  let best: WebDevTopic | null = null;
  let bestScore = 0;
  for (const topic of GENERAL_WEB_DEV_KNOWLEDGE) {
    const score = topic.keywords.reduce((acc, kw) => acc + (lower.includes(kw) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = topic;
    }
  }

  if (!best || bestScore === 0) return null;

  const prefix: Record<'EN' | 'OM' | 'AM', string> = {
    EN: `[General Web Development Knowledge — ${best.title}]`,
    OM: `[Beekumsa Waliigalaa Misooma Weebii — ${best.title}]`,
    AM: `[አጠቃላይ የድረ-ገጽ ልማት እውቀት — ${best.title}]`
  };

  const parts = [prefix[language], best.explanation, `\`\`\`typescript\n${best.codeExample}\n\`\`\``];
  if (isDebugRequest) {
    parts.push('Debugging Checklist: 1) Check browser DevTools Console & Network status code, 2) Verify request payload matches schema, 3) Check backend logs and auth headers.');
  }
  if (isQuizRequest) {
    parts.push(`Quick Exercise: ${best.quizTip}`);
  } else {
    parts.push(best.quizTip);
  }
  return parts.join('\n\n');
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
      module: {
        isPublished: true,
        courseId: { in: targetCourseIds }
      }
    },
    include: {
      embedding: true,
      module: {
        include: {
          course: { select: { title: true } }
        }
      }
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

      // Vector cosine similarity boost from DocumentEmbedding (or on-the-fly fallback vector)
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

async function callGeminiHybridAgent(
  prompt: string,
  citations: RagCitation[],
  language: 'EN' | 'OM' | 'AM',
  history: Array<{ role: string; content: string }>,
  preferUploadedMaterials: boolean
): Promise<string | null> {
  if (!env.geminiApiKey) return null;

  const langLabel = language === 'OM' ? 'Afaan Oromoo' : language === 'AM' ? 'Amharic (አማርኛ)' : 'English';
  const contextText =
    citations.length > 0
      ? citations.map((c, idx) => `[Uploaded Source ${idx + 1}: ${c.courseTitle} / ${c.moduleTitle}]\n${c.snippet}`).join('\n\n')
      : 'No uploaded learning module snippets matched this query.';

  const systemPrompt = [
    'You are the SmartLMS Intelligent Web Development & Learning Agent.',
    `Respond clearly in ${langLabel}.`,
    'You can answer THREE kinds of questions accurately:',
    '1) Questions about uploaded learning modules (use the UPLOADED COURSE CONTEXT below and cite module titles explicitly).',
    '2) General web development questions (HTML, CSS, JS, TS, React, Angular, Vue, Next.js, Node, Express, Python, Django, Flask, PHP, Laravel, SQL/NoSQL, Git, DevOps, Security, Testing) using your expert knowledge with code examples.',
    '3) SmartLMS website usage questions.',
    'Always clearly distinguish between information from uploaded training modules vs general web development knowledge.',
    preferUploadedMaterials && citations.length === 0
      ? 'The student specifically asked about uploaded training modules, but no matching module content was retrieved. State clearly that it was not found in the uploaded materials.'
      : '',
    '',
    'UPLOADED COURSE CONTEXT:',
    contextText
  ].join('\n');

  const recentHistory = history.slice(-6).map((m) => ({
    role: m.role === 'ASSISTANT' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent?key=${encodeURIComponent(
      env.geminiApiKey
    )}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [...recentHistory, { role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 900 }
      })
    });
    if (!response.ok) return null;
    const json = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function generateHybridAiAnswer(input: {
  prompt: string;
  language: 'EN' | 'OM' | 'AM';
  allowedCourseIds: string[];
  selectedCourseId?: string | null;
  history: Array<{ role: string; content: string }>;
}): Promise<{
  answer: string;
  citations: RagCitation[];
  mode: 'WEBSITE_GUIDE' | 'GEMINI_HYBRID' | 'MODULE_RAG' | 'GENERAL_WEB_DEV';
}> {
  // 1. Check Website Navigation / Attendance / Certificate Help
  const faqAnswer = matchWebsiteFaq(input.prompt, input.language);
  if (faqAnswer) {
    return { answer: faqAnswer, citations: [], mode: 'WEBSITE_GUIDE' };
  }

  const lower = input.prompt.toLowerCase();
  const explicitlyAsksUploaded = /(my module|uploaded module|uploaded file|lecture|third topic|module \d|course material|summarize module)/.test(
    lower
  );

  // 2. Retrieve Vector/RAG chunks from student's authorized uploaded courses
  const citations = await retrieveRelevantChunks(input.prompt, input.allowedCourseIds, input.selectedCourseId, 4);

  // 3. Use Gemini LLM + RAG if API key is configured
  const geminiText = await callGeminiHybridAgent(input.prompt, citations, input.language, input.history, explicitlyAsksUploaded);
  if (geminiText) {
    return {
      answer: geminiText,
      citations,
      mode: 'GEMINI_HYBRID'
    };
  }

  // 4. Offline Hybrid Agent: Prefer Uploaded Module RAG if explicit OR strong match, else General Web Dev Agent!
  if (explicitlyAsksUploaded && citations.length === 0) {
    const missingModuleMsg: Record<'EN' | 'OM' | 'AM', string> = {
      EN: 'I checked your authorized uploaded learning modules, but I could not find content matching that specific section. Please verify the module is uploaded or ask your trainer for details.',
      OM: 'Mojuulota barnootaa keessan keessa barbaadeera garuu qabiyyeen sun hin argamne. Maaloo mojuulli fe’amuu isaa mirkaneeffadhaa.',
      AM: 'በተጫኑት የመማሪያ ሞጁሎች ውስጥ ፈልጌ ነበር ነገር ግን የተጠቀሰው ክፍል አልተገኘም። ሞጁሉ መጫኑን ያረጋግጡ ወይም አሰልጣኝዎን ይጠይቁ።'
    };
    return { answer: missingModuleMsg[input.language], citations: [], mode: 'MODULE_RAG' };
  }

  const generalAnswer = answerGeneralWebDevQuestion(input.prompt, input.language);

  if (citations.length > 0 && (explicitlyAsksUploaded || !generalAnswer || citations[0].score >= 5)) {
    const ragHeader: Record<'EN' | 'OM' | 'AM', string> = {
      EN: '**[From Your Uploaded Training Materials]**\nHere is the relevant content retrieved from your course modules:',
      OM: '**[Qabiyyee Mojuulota Barnootaa Keessanii Irraa]**\nOdeeffannoon barbaachisaan armaan gadiiti:',
      AM: '**[ከተጫኑት የመማሪያ ሞጁሎችዎ የተገኘ]**\nከኮርስ ሞጁሎችዎ የተገኙት ዋና ነጥቦች እነሆ፡'
    };
    const body = citations.map((c, i) => `${i + 1}. **${c.moduleTitle}** (${c.courseTitle}):\n${c.snippet}`).join('\n\n');
    const combined = generalAnswer ? `${ragHeader[input.language]}\n\n${body}\n\n---\n\n${generalAnswer}` : `${ragHeader[input.language]}\n\n${body}`;
    return { answer: combined, citations, mode: 'MODULE_RAG' };
  }

  if (generalAnswer) {
    return { answer: generalAnswer, citations: [], mode: 'GENERAL_WEB_DEV' };
  }

  const honestFallback: Record<'EN' | 'OM' | 'AM', string> = {
    EN: 'I do not have enough verified information in your uploaded course materials or web development knowledge base to answer that reliably. Try asking about HTML, CSS, JavaScript, TypeScript, React, Next.js, Node.js, Python/Django, Databases, Git, or your uploaded training modules.',
    OM: 'Gaaffii kanaaf deebii sirrii kennuuf odeeffannoon gahaan hin jiru. Waa’ee HTML, CSS, JavaScript, TypeScript, React, Next.js, Node.js, Python/Django, Kuusdeetaa, ykn mojuulota fe’aman gaafadhaa.',
    AM: 'ለዚህ ጥያቄ አስተማማኝ መልስ ለመስጠት በቂ መረጃ የለኝም። ስለ HTML፣ CSS፣ JavaScript፣ TypeScript፣ React፣ Next.js፣ Node.js፣ Python/Django፣ ዳታቤዝ ወይም ስለ ተጫኑ ሞጁሎችዎ ይጠይቁ።'
  };
  return { answer: honestFallback[input.language], citations: [], mode: 'MODULE_RAG' };
}
