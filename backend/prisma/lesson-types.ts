export interface LessonCodeWalkthrough {
  title: string;
  language: string;
  code: string;
  lineByLine: Array<{ lines: string; explanation: string }>;
}

export interface LessonStructuredContent {
  introduction: string;
  objectives: string[];
  background: string;
  detailedExplanation: {
    whatItIs: string;
    whyItMatters: string;
    howItWorks: string;
    whereItIsUsed: string;
  };
  stepByStep: Array<{ step: number; title: string; detail: string }>;
  terminology: Array<{ term: string; definition: string }>;
  practicalExamples: Array<{ title: string; scenario: string; walkthrough: string }>;
  codeWalkthroughs: LessonCodeWalkthrough[];
  realWorldApps: string[];
  commonMistakes: Array<{ mistake: string; fix: string }>;
  bestPractices: string[];
  exercises: Array<{ title: string; prompt: string; hint: string; expectedOutcome: string }>;
  summaryTakeaways: string[];
  practiceQuestions: Array<{
    question: string;
    answer: string;
    difficulty: 'Easy' | 'Medium' | 'Difficult' | 'Advanced';
  }>;
}

export interface EvaluationCriterion {
  name: string;
  weightPct: number;
  description: string;
}

export interface CourseProjectBlueprint {
  courseCode: string;
  title: string;
  description: string;
  objectives: string[];
  requiredFeatures: string[];
  technicalRequirements: string[];
  stepByStepInstructions: string[];
  expectedResult: string;
  evaluationCriteria: EvaluationCriterion[];
  deadlineDays: number;
  submissionInstructions: string;
  autoTestConfig?: {
    language: string;
    requiredTokens: string[];
    sampleNote: string;
  };
  passingScorePct: number;
  requiresHumanReview: boolean;
}
