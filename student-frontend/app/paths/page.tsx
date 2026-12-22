'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Compass, CheckCircle2, Lock, ArrowRight, Trophy } from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { apiRequest } from '@/lib/api';

interface PathStep {
  stepOrder: number;
  prerequisiteMet: boolean;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'NOT_STARTED';
  progressPct: number;
  course: { id: string; code: string; title: string; difficulty: string; durationHours: number };
}

interface PersonalizedPath {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  pathProgressPct: number;
  completedCourses: number;
  totalCourses: number;
  currentlyStudying: { title: string } | null;
  recommendedNext: { id: string; title: string } | null;
  steps: PathStep[];
}

interface AchievementAward {
  id: string;
  awardedAt: string;
  achievement: { code: string; title: string; description: string; badgeColor: string };
}

export default function StudentLearningPathsPage() {
  const router = useRouter();
  const [paths, setPaths] = useState<PersonalizedPath[]>([]);
  const [achievements, setAchievements] = useState<AchievementAward[]>([]);

  useEffect(() => {
    apiRequest<{ paths: PersonalizedPath[]; achievements: AchievementAward[] }>('/paths/my/personalized')
      .then((data) => {
        setPaths(data.paths);
        setAchievements(data.achievements);
      })
      .catch(() => {});
  }, []);

  const openStepCourse = async (courseId: string) => {
    await apiRequest(`/courses/${courseId}/enroll`, { method: 'POST' }).catch(() => {});
    router.push(`/courses/${courseId}`);
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Compass className="h-5 w-5 text-blue-600" /> Personalized Career Learning Paths
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Follow ordered beginner-to-advanced roadmaps with prerequisite tracking and milestone badges.
            </p>
          </div>
          {achievements.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {achievements.map((a) => (
                <span key={a.id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                  <Trophy className="h-3.5 w-3.5 text-amber-600" /> {a.achievement.title}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {paths.map((p) => (
            <div key={p.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase text-blue-600">{p.difficulty} TRACK</span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{p.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{p.description}</p>
                </div>
                <span className="text-sm font-bold text-blue-600">{p.pathProgressPct}%</span>
              </div>

              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-blue-600 transition-all" style={{ width: `${p.pathProgressPct}%` }} />
              </div>

              <div className="space-y-2">
                {p.steps.map((step) => (
                  <div
                    key={step.course.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      {step.status === 'COMPLETED' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : !step.prerequisiteMet ? (
                        <Lock className="h-4 w-4 text-slate-400 shrink-0" />
                      ) : (
                        <span className="h-5 w-5 rounded-full bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                          {step.stepOrder}
                        </span>
                      )}
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {step.course.code}: {step.course.title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {step.status} · {step.progressPct}% complete
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => openStepCourse(step.course.id)}
                      className="px-3 py-1 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0"
                    >
                      <span>{step.status === 'NOT_STARTED' ? 'Start' : 'Open'}</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </StudentShell>
  );
}
