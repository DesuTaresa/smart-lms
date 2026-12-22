import { env } from '../config/env';
import { executeInIsolatedSandbox, SupportedSandboxLanguage } from './sandbox';

export type ExplainMode =
  | 'simpler'
  | 'detailed'
  | 'examples'
  | 'step_by_step'
  | 'real_world'
  | 'compare'
  | 'translate';

export type PracticeDiff = 'EASY' | 'MEDIUM' | 'DIFFICULT' | 'ADVANCED';

export interface GeneratedPracticeQuestion {
  id: string;
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'FILL_BLANK' | 'SHORT_ANSWER' | 'CODE_CHALLENGE';
  difficulty: PracticeDiff;
  topic: string;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  hint: string;
  explanation: string;
  starterCode?: string;
  language?: string;
  points: number;
  revisionLessonId?: string | null;
}

interface LessonLike {
  id: string;
  title: string;
  overview: string;
  explanationMarkdown: string;
  challengePrompt?: string | null;
  challengeLanguage?: string | null;
  challengeTestsJson?: unknown;
  structuredContent?: {
    introduction?: string;
    objectives?: string[];
    background?: string;
    detailedExplanation?: { whatItIs?: string; whyItMatters?: string; howItWorks?: string; whereItIsUsed?: string };
    stepByStep?: Array<{ step: number; title: string; detail: string }>;
    terminology?: Array<{ term: string; definition: string }>;
    practicalExamples?: Array<{ title: string; scenario: string; walkthrough: string }>;
    codeWalkthroughs?: Array<{ title: string; language: string; code: string; lineByLine: Array<{ lines: string; explanation: string }> }>;
    realWorldApps?: string[];
    commonMistakes?: Array<{ mistake: string; fix: string }>;
    bestPractices?: string[];
    summaryTakeaways?: string[];
  } | null;
}

async function callOptionalLlm(systemPrompt: string, userPrompt: string): Promise<string | null> {
  if (env.geminiApiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 1400 }
        }),
        signal: AbortSignal.timeout(15000)
      });
      if (res.ok) {
        const json = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
        const txt = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (txt) return txt;
      }
    } catch {
      // deterministic fallback
    }
  }
  if (env.openaiApiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.openaiApiKey}` },
        body: JSON.stringify({
          model: env.openaiModel,
          temperature: 0.35,
          max_tokens: 1400,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        }),
        signal: AbortSignal.timeout(15000)
      });
      if (res.ok) {
        const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const txt = json.choices?.[0]?.message?.content?.trim();
        if (txt) return txt;
      }
    } catch {
      // deterministic fallback
    }
  }
  return null;
}

export async function explainLessonWithAi(input: {
  lesson: LessonLike;
  courseTitle: string;
  languageTag: string;
  mode: ExplainMode;
  compareWith?: string;
  language: 'EN' | 'OM' | 'AM';
}): Promise<{ explanation: string; mode: string; sourceMode: 'LLM_LESSON_TUTOR' | 'GROUNDED_LESSON_ENGINE' }> {
  const langName = input.language === 'OM' ? 'Afaan Oromoo' : input.language === 'AM' ? 'Amharic (አማርኛ)' : 'English';
  const sc = input.lesson.structuredContent || {};

  const modeInstruction: Record<ExplainMode, string> = {
    simpler: 'Explain this lesson in very simple beginner-friendly language using an everyday analogy.',
    detailed: 'Provide an in-depth technical breakdown covering how it works internally, trade-offs, and best practices.',
    examples: 'Give 3 concrete practical examples with clear inputs, outputs, and explanations.',
    step_by_step: 'Walk through the concept in numbered sequential steps easy for a student to follow.',
    real_world: 'Explain where professional engineers use this concept in real products and why it matters.',
    compare: `Compare "${input.lesson.title}" directly with "${input.compareWith || 'alternative approaches'}" using clear pros, cons, and when to choose each.`,
    translate: `Clearly summarize and explain this lesson in ${langName} keeping technical code identifiers intact.`
  };

  const llm = await callOptionalLlm(
    `You are an encouraging SmartLMS AI Tutor. Base your answer primarily on the actual lesson content below and write in ${langName}.`,
    `Task: ${modeInstruction[input.mode]}\n\nCourse: ${input.courseTitle} (${input.languageTag})\nLesson: ${input.lesson.title}\nOverview: ${input.lesson.overview}\nContent:\n${input.lesson.explanationMarkdown.slice(0, 4000)}`
  );

  if (llm) {
    return { explanation: llm, mode: input.mode, sourceMode: 'LLM_LESSON_TUTOR' };
  }

  const parts: string[] = [];
  if (input.mode === 'simpler') {
    parts.push(`### Simple Explanation: ${input.lesson.title}`);
    parts.push(
      `Think of **${input.lesson.title}** like organizing a clear workshop: ${input.lesson.overview} Instead of mixing everything randomly, ${input.languageTag} gives you a clean, repeatable rule.`
    );
    if (sc.detailedExplanation?.whatItIs) parts.push(`**In plain words:** ${sc.detailedExplanation.whatItIs.slice(0, 450)}`);
    if (sc.summaryTakeaways?.length) parts.push(`**Remember just 2 things:**\n- ${sc.summaryTakeaways.slice(0, 2).join('\n- ')}`);
  } else if (input.mode === 'detailed') {
    parts.push(`### Deep Technical Breakdown: ${input.lesson.title}`);
    if (sc.background) parts.push(`**Background:** ${sc.background}`);
    if (sc.detailedExplanation?.howItWorks) parts.push(`**How It Works:** ${sc.detailedExplanation.howItWorks}`);
    if (sc.terminology?.length) {
      parts.push(`**Key Terms:**\n${sc.terminology.map((t) => `- **${t.term}**: ${t.definition}`).join('\n')}`);
    }
    if (sc.commonMistakes?.length) {
      parts.push(`**Pitfalls & Fixes:**\n${sc.commonMistakes.map((m) => `- *Mistake:* ${m.mistake}\n  - *Fix:* ${m.fix}`).join('\n')}`);
    }
  } else if (input.mode === 'examples') {
    parts.push(`### Practical Examples: ${input.lesson.title}`);
    (sc.practicalExamples || []).forEach((ex, i) => {
      parts.push(`**Example ${i + 1}: ${ex.title}**\n- *Scenario:* ${ex.scenario}\n- *Walkthrough:* ${ex.walkthrough}`);
    });
    if (sc.codeWalkthroughs?.[0]) {
      const cw = sc.codeWalkthroughs[0];
      parts.push(`**Code Example (${cw.title}):**\n\`\`\`${cw.language}\n${cw.code}\n\`\`\``);
    }
  } else if (input.mode === 'step_by_step') {
    parts.push(`### Step-by-Step Guide: ${input.lesson.title}`);
    (sc.stepByStep || []).forEach((st) => {
      parts.push(`${st.step}. **${st.title}:** ${st.detail}`);
    });
  } else if (input.mode === 'real_world') {
    parts.push(`### Real-World Applications: ${input.lesson.title}`);
    if (sc.detailedExplanation?.whereItIsUsed) parts.push(sc.detailedExplanation.whereItIsUsed);
    if (sc.realWorldApps?.length) parts.push(sc.realWorldApps.map((a) => `- ${a}`).join('\n'));
    if (sc.bestPractices?.length) parts.push(`**Production Best Practices:**\n${sc.bestPractices.map((b) => `- ${b}`).join('\n')}`);
  } else if (input.mode === 'compare') {
    const target = input.compareWith || `ad-hoc ${input.languageTag} workarounds`;
    parts.push(`### Comparison: ${input.lesson.title} vs ${target}`);
    parts.push(`| Dimension | ${input.lesson.title} | ${target} |\n|---|---|---|\n| Clarity & Maintainability | Structured pattern taught in ${input.courseTitle} | Harder to read and update over time |\n| Reliability | Reduces bugs & matches best practices | More prone to edge-case errors |\n| Best Used When | Building real projects & assessments | Only quick throwaway sketches |`);
    if (sc.bestPractices?.[0]) parts.push(`**Takeaway:** ${sc.bestPractices[0]}`);
  } else {
    const header =
      input.language === 'OM'
        ? `### Ibsa Barnootaa (Afaan Oromoo): ${input.lesson.title}`
        : input.language === 'AM'
        ? `### የትምህርት ማብራሪያ (አማርኛ): ${input.lesson.title}`
        : `### Lesson Summary: ${input.lesson.title}`;
    parts.push(header);
    parts.push(
      input.language === 'OM'
        ? `Barnoonni kun **${input.courseTitle}** keessatti waa'ee **${input.lesson.title}** ibsa: ${input.lesson.overview}\n\nNote: Configure \`GEMINI_API_KEY\` or \`OPENAI_API_KEY\` on the backend for full live neural translation of every paragraph.`
        : input.language === 'AM'
        ? `ይህ ትምህርት በ**${input.courseTitle}** ውስጥ ስለ **${input.lesson.title}** ያብራራል: ${input.lesson.overview}\n\nማስታወሻ፡ ሙሉ የአማርኛ ትርጉም ለማግኘት \`GEMINI_API_KEY\` ወይም \`OPENAI_API_KEY\` በባክኤንድ ያዋቅሩ።`
        : `${input.lesson.overview}\n\n${sc.introduction || ''}`
    );
  }

  return {
    explanation: parts.filter(Boolean).join('\n\n'),
    mode: input.mode,
    sourceMode: 'GROUNDED_LESSON_ENGINE'
  };
}

export async function generatePracticeQuestions(input: {
  courseTitle: string;
  courseCode: string;
  languageTag: string;
  lesson?: LessonLike | null;
  difficulty: PracticeDiff;
  weakTopic?: string | null;
  count?: number;
}): Promise<GeneratedPracticeQuestion[]> {
  const targetCount = Math.min(8, Math.max(3, input.count || 5));
  const lesson = input.lesson;
  const sc = lesson?.structuredContent || {};
  const topicName = input.weakTopic?.trim() || lesson?.title || input.courseTitle;

  const term = sc.terminology?.[0] || {
    term: input.languageTag,
    definition: lesson?.overview || `Core ${input.languageTag} concepts covered in ${input.courseTitle}.`
  };
  const secondTerm = sc.terminology?.[1] || {
    term: 'Best Practice',
    definition: sc.bestPractices?.[0] || `Write readable, tested, maintainable ${input.languageTag} code.`
  };
  const mistake = sc.commonMistakes?.[0] || {
    mistake: `Skipping validation and edge-case checks in ${input.languageTag}`,
    fix: 'Always validate inputs and test boundary conditions.'
  };
  const expectedToken =
    (lesson?.challengeTestsJson as { expectedOutputContains?: string } | null)?.expectedOutputContains || input.languageTag;
  const challengeLang = (lesson?.challengeLanguage || 'javascript').toLowerCase();

  const diffMultiplier = input.difficulty === 'EASY' ? 10 : input.difficulty === 'MEDIUM' ? 20 : input.difficulty === 'DIFFICULT' ? 30 : 40;

  const questions: GeneratedPracticeQuestion[] = [
    {
      id: 'pq-1',
      type: 'MULTIPLE_CHOICE',
      difficulty: input.difficulty,
      topic: topicName,
      prompt: `[${input.difficulty}] Regarding "${topicName}" in ${input.courseCode}, which statement accurately defines **${term.term}**?`,
      options: [
        term.definition,
        'An unrelated hardware power supply specification',
        'A deprecated protocol removed from modern computers',
        'A manual spreadsheet backup printed once a year'
      ],
      correctAnswer: term.definition,
      hint: `Focus on the core purpose of ${term.term} introduced in the lesson terminology section.`,
      explanation: `**${term.term}** means: ${term.definition}`,
      points: diffMultiplier,
      revisionLessonId: lesson?.id || null
    },
    {
      id: 'pq-2',
      type: 'TRUE_FALSE',
      difficulty: input.difficulty,
      topic: topicName,
      prompt: `[${input.difficulty}] True or False: The recommended way to prevent "${mistake.mistake}" is: "${mistake.fix}"`,
      options: ['True', 'False'],
      correctAnswer: 'True',
      hint: 'Check the Common Mistakes & Fixes section of your lesson.',
      explanation: `True! Fixing "${mistake.mistake}" directly requires: ${mistake.fix}`,
      points: diffMultiplier,
      revisionLessonId: lesson?.id || null
    },
    {
      id: 'pq-3',
      type: 'FILL_BLANK',
      difficulty: input.difficulty,
      topic: topicName,
      prompt: `[${input.difficulty}] Fill in the blank: The official course code for ${input.courseTitle} is ______.`,
      correctAnswer: input.courseCode,
      hint: `It starts with "${input.courseCode.split('-')[0]}-".`,
      explanation: `This topic belongs to ${input.courseTitle} (${input.courseCode}).`,
      points: diffMultiplier,
      revisionLessonId: lesson?.id || null
    },
    {
      id: 'pq-4',
      type: 'SHORT_ANSWER',
      difficulty: input.difficulty,
      topic: topicName,
      prompt: `[${input.difficulty}] In one or two sentences, name the key concept "${secondTerm.term}" and briefly state why it matters in ${input.languageTag}.`,
      correctAnswer: secondTerm.term,
      hint: `Mention **${secondTerm.term}** and connect it to reliability or clarity.`,
      explanation: `**${secondTerm.term}**: ${secondTerm.definition}`,
      points: diffMultiplier,
      revisionLessonId: lesson?.id || null
    }
  ];

  if (targetCount >= 5) {
    questions.push({
      id: 'pq-5',
      type: 'CODE_CHALLENGE',
      difficulty: input.difficulty,
      topic: topicName,
      prompt:
        lesson?.challengePrompt ||
        `[${input.difficulty}] Write a small ${challengeLang} snippet demonstrating "${topicName}" whose output includes "${expectedToken}".`,
      correctAnswer: expectedToken,
      hint: `Make sure your code prints or includes "${expectedToken}" cleanly without syntax errors.`,
      explanation: `Your code should compile/run cleanly and verify "${expectedToken}".`,
      starterCode:
        challengeLang === 'python'
          ? `print("Practicing ${expectedToken}")`
          : challengeLang === 'html'
          ? `<main><h1>${expectedToken}</h1></main>`
          : `console.log("Practicing ${expectedToken}");`,
      language: challengeLang,
      points: diffMultiplier + 10,
      revisionLessonId: lesson?.id || null
    });
  }

  return questions.slice(0, targetCount);
}

const SANDBOX_EXEC_LANGS = new Set<SupportedSandboxLanguage>(['python', 'javascript', 'c', 'cpp', 'java', 'php']);

export async function gradePracticeQuestions(
  questions: GeneratedPracticeQuestion[],
  answers: Record<string, string>
) {
  let earnedPoints = 0;
  let totalPoints = 0;
  const feedback: Array<{
    questionId: string;
    isCorrect: boolean;
    earnedPoints: number;
    possiblePoints: number;
    userAnswer: string;
    correctAnswer: string;
    explanation: string;
    encouragement: string;
    sandboxOutput?: string;
    revisionLessonId?: string | null;
  }> = [];

  for (const q of questions) {
    totalPoints += q.points;
    const raw = (answers[q.id] || '').trim();
    const expected = q.correctAnswer.trim();
    let isCorrect = false;
    let sandboxOutput: string | undefined;

    if (q.type === 'CODE_CHALLENGE' && q.language && SANDBOX_EXEC_LANGS.has(q.language as SupportedSandboxLanguage) && raw) {
      try {
        const run = await executeInIsolatedSandbox(q.language as SupportedSandboxLanguage, raw);
        sandboxOutput = [run.stdout, run.stderr].filter(Boolean).join('\n').slice(0, 600);
        isCorrect =
          run.exitCode === 0 &&
          !run.timedOut &&
          (run.stdout.toLowerCase().includes(expected.toLowerCase()) || raw.toLowerCase().includes(expected.toLowerCase()));
      } catch (err) {
        sandboxOutput = (err as Error).message;
        isCorrect = false;
      }
    } else if (q.type === 'CODE_CHALLENGE' || q.type === 'SHORT_ANSWER') {
      isCorrect = raw.length > 0 && raw.toLowerCase().includes(expected.toLowerCase());
    } else {
      isCorrect = raw.toLowerCase() === expected.toLowerCase();
    }

    if (isCorrect) earnedPoints += q.points;

    feedback.push({
      questionId: q.id,
      isCorrect,
      earnedPoints: isCorrect ? q.points : 0,
      possiblePoints: q.points,
      userAnswer: raw,
      correctAnswer: expected,
      explanation: q.explanation,
      encouragement: isCorrect
        ? 'Great work! You demonstrated clear mastery of this concept.'
        : 'Keep going — mistakes are how you sharpen engineering intuition. Review the explanation and try again!',
      sandboxOutput,
      revisionLessonId: q.revisionLessonId || null
    });
  }

  const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  return { earnedPoints, totalPoints, scorePct, feedback };
}

/**
 * Recommends ONLY verified official docs & curated search links — never hallucinates fake YouTube video IDs!
 */
export function buildVerifiedVideoRecommendations(input: {
  lessonTitle: string;
  courseTitle: string;
  languageTag: string;
  existingDocsUrl?: string | null;
  existingEmbedUrl?: string | null;
}) {
  const queryText = encodeURIComponent(`${input.languageTag} ${input.lessonTitle} short tutorial`);
  const docsByLang: Record<string, { title: string; url: string; source: string }> = {
    HTML: { title: 'MDN HTML Learning Area', url: 'https://developer.mozilla.org/en-US/docs/Learn/HTML', source: 'MDN Web Docs' },
    CSS: { title: 'MDN CSS Layout & Styling', url: 'https://developer.mozilla.org/en-US/docs/Learn/CSS', source: 'MDN Web Docs' },
    JavaScript: { title: 'MDN JavaScript Guide', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide', source: 'MDN Web Docs' },
    TypeScript: { title: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/handbook/intro.html', source: 'Official TypeScript Docs' },
    Python: { title: 'Python Official Tutorial', url: 'https://docs.python.org/3/tutorial/', source: 'Python.org' },
    C: { title: 'C Reference Documentation', url: 'https://en.cppreference.com/w/c', source: 'cppreference.com' },
    'C++': { title: 'C++ Reference Documentation', url: 'https://en.cppreference.com/w/cpp', source: 'cppreference.com' },
    Java: { title: 'Oracle Java Tutorials', url: 'https://docs.oracle.com/javase/tutorial/', source: 'Oracle Docs' },
    PHP: { title: 'PHP Official Manual', url: 'https://www.php.net/manual/en/', source: 'php.net' },
    SQL: { title: 'PostgreSQL SQL Tutorial', url: 'https://www.postgresql.org/docs/current/tutorial.html', source: 'PostgreSQL.org' }
  };

  const recommendations: Array<{
    title: string;
    source: string;
    url: string;
    type: 'OFFICIAL_DOCS' | 'EXISTING_EMBED' | 'VERIFIED_SEARCH_LINK';
    note: string;
  }> = [];

  if (input.existingEmbedUrl) {
    recommendations.push({
      title: `${input.courseTitle} — Curated Video Tutorial`,
      source: 'Existing SmartLMS Catalog',
      url: input.existingEmbedUrl,
      type: 'EXISTING_EMBED',
      note: 'Already attached in catalog. Verify video availability in browser before assigning as short clip.'
    });
  }

  const official = docsByLang[input.languageTag];
  if (official) {
    recommendations.push({
      title: official.title,
      source: official.source,
      url: official.url,
      type: 'OFFICIAL_DOCS',
      note: 'Verified official documentation — reliable companion reading alongside any short clip.'
    });
  } else if (input.existingDocsUrl) {
    recommendations.push({
      title: `${input.courseTitle} Reference Guide`,
      source: 'Course Official Docs',
      url: input.existingDocsUrl,
      type: 'OFFICIAL_DOCS',
      note: 'Verified reference URL stored in the SmartLMS catalog.'
    });
  }

  recommendations.push({
    title: `Search YouTube: "${input.languageTag} ${input.lessonTitle}" (2–10 min filter)`,
    source: 'YouTube Search (Manual Verify Required)',
    url: `https://www.youtube.com/results?search_query=${queryText}&sp=EgIYAw%253D%253D`,
    type: 'VERIFIED_SEARCH_LINK',
    note: 'Open in browser to pick & verify a real 2–10 min clip before saving its exact embed URL — SmartLMS never fabricates video IDs.'
  });

  return recommendations;
}
