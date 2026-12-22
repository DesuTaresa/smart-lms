'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Award, Bell, TrendingUp, Bookmark, Trophy, Compass, FileQuestion, ArrowRight, FolderGit2, Sparkles, CheckCircle2, Circle } from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';

interface OverviewResponse {
  enrolledCourses: number;
  averageProgressPct: number;
  issuedCertificates: number;
  unreadNotifications: number;
  completedLessons: number;
  avgQuizScorePct: number;
  enrollments: Array<{
    id: string;
    overallProgressPct: number;
    course: { id: string; code: string; title: string; difficulty: string; category: string };
  }>;
  quizAttempts: Array<{
    id: string;
    scorePct: number;
    passed: boolean;
    submittedAt: string;
    quiz: { title: string; course: { code: string } };
  }>;
  bookmarks: Array<{
    id: string;
    lesson: { id: string; title: string; module: { courseId: string } };
  }>;
  achievements: Array<{
    id: string;
    achievement: { title: string; description: string; badgeColor: string };
  }>;
  recommendedCourses: Array<{
    id: string;
    code: string;
    title: string;
    difficulty: string;
    durationHours: number;
  }>;
  projectAssignments?: Array<{
    id: string;
    status: string;
    course: { id: string; code: string; title: string };
    project: { id: string; title: string };
    submissions: Array<{ scorePct?: number | null; status: string }>;
  }>;
  practiceSets?: Array<{
    id: string;
    weakTopic?: string | null;
    difficulty: string;
    scorePct?: number | null;
  }>;
  courseReadiness?: Array<{
    courseId: string;
    courseCode: string;
    courseTitle: string;
    lessonsDone: boolean;
    lessonsCompleted: number;
    lessonsTotal: number;
    lessonQuizzesDone: boolean;
    lessonQuizzesPassed: number;
    lessonQuizzesTotal: number;
    finalExamDone: boolean;
    projectRequired: boolean;
    projectAssigned: boolean;
    projectSubmitted: boolean;
    projectApproved: boolean;
    eligibleForCertificate: boolean;
    missingRequirements: string[];
  }>;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
}

export default function StudentDashboardPage() {
  const { user, t } = useAuth();
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    Promise.all([
      apiRequest<OverviewResponse>('/analytics/overview'),
      apiRequest<NotificationItem[]>('/analytics/notifications')
    ])
      .then(([ov, notifs]) => {
        setOverview(ov);
        setNotifications(notifs.slice(0, 5));
      })
      .catch(() => {});
  }, []);

  const markRead = async (id: string) => {
    await apiRequest(`/analytics/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Welcome, {user?.fullName}</h2>
            <p className="text-xs text-slate-500 mt-1">
              {user?.email} · {user?.studentProfile?.studentCode} · {user?.studentProfile?.cohortName}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/courses" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700">
              {t.coursesCatalog}
            </Link>
            <Link href="/paths" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
              {t.learningPaths}
            </Link>
            <Link href="/playground" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800">
              {t.playground}
            </Link>
            <Link href="/projects" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">
              Final Projects
            </Link>
            <Link href="/practice" className="px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-semibold hover:bg-violet-700">
              AI Practice
            </Link>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {[
            { label: t.enrolledCourses, value: overview?.enrolledCourses ?? 0, icon: BookOpen, tone: 'bg-blue-50 text-blue-600' },
            { label: t.averageProgress, value: `${overview?.averageProgressPct ?? 0}%`, icon: TrendingUp, tone: 'bg-emerald-50 text-emerald-600' },
            { label: 'Lessons Done', value: overview?.completedLessons ?? 0, icon: Compass, tone: 'bg-indigo-50 text-indigo-600' },
            { label: 'Avg Quiz Score', value: `${overview?.avgQuizScorePct ?? 0}%`, icon: FileQuestion, tone: 'bg-violet-50 text-violet-600' },
            { label: t.issuedCertificates, value: overview?.issuedCertificates ?? 0, icon: Award, tone: 'bg-amber-50 text-amber-600' },
            { label: t.unreadAlerts, value: overview?.unreadNotifications ?? 0, icon: Bell, tone: 'bg-rose-50 text-rose-600' }
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3">
                <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${stat.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">{stat.label}</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white">{stat.value}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Enrolled Courses & Bookmarks / Achievements */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">Active Courses &amp; Progress</h3>
              <Link href="/courses" className="text-xs text-blue-600 font-semibold hover:underline">Browse All 20+ Courses</Link>
            </div>
            {!overview?.enrollments?.length ? (
              <p className="text-xs text-slate-500">
                No active course enrollments yet. Visit <Link href="/courses" className="text-blue-600 underline">Courses &amp; Search</Link> or <Link href="/paths" className="text-blue-600 underline">Learning Paths</Link> to enroll!
              </p>
            ) : (
              <div className="space-y-3">
                {overview.enrollments.map((enr) => (
                  <Link
                    key={enr.id}
                    href={`/courses/${enr.course.id}`}
                    className="block rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-blue-400 transition space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{enr.course.code}</span>
                        <h4 className="font-semibold text-sm text-slate-900 dark:text-white mt-1">{enr.course.title}</h4>
                      </div>
                      <span className="text-sm font-bold text-blue-600">{enr.overallProgressPct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-blue-600" style={{ width: `${enr.overallProgressPct}%` }} />
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {/* 6-Condition Certificate Readiness Checklist */}
            {overview?.courseReadiness && overview.courseReadiness.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase text-slate-500">Certificate Readiness Checklist</div>
                  <Link href="/certificates" className="text-xs font-semibold text-blue-600 hover:underline">Open Certificates</Link>
                </div>
                <div className="space-y-2.5">
                  {overview.courseReadiness.slice(0, 3).map((cr) => (
                    <div key={cr.courseId} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{cr.courseCode} — {cr.courseTitle}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cr.eligibleForCertificate ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {cr.eligibleForCertificate ? 'Ready / Issued' : 'In Progress'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-[11px]">
                        {[
                          { label: `Lessons (${cr.lessonsCompleted}/${cr.lessonsTotal})`, ok: cr.lessonsDone },
                          { label: `Quizzes (${cr.lessonQuizzesPassed}/${cr.lessonQuizzesTotal})`, ok: cr.lessonQuizzesDone },
                          { label: 'Final Exam', ok: cr.finalExamDone },
                          ...(cr.projectRequired
                            ? [
                                { label: 'Project Assigned', ok: cr.projectAssigned },
                                { label: 'Project Submitted', ok: cr.projectSubmitted },
                                { label: 'Project Approved', ok: cr.projectApproved }
                              ]
                            : [])
                        ].map((step) => (
                          <span key={step.label} className={`flex items-center gap-1 ${step.ok ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-slate-500'}`}>
                            {step.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                            {step.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recommended Next Courses */}
            {overview?.recommendedCourses && overview.recommendedCourses.length > 0 && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-xs font-bold uppercase text-slate-500">Recommended For You</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {overview.recommendedCourses.map((rc) => (
                    <Link
                      key={rc.id}
                      href={`/courses/${rc.id}`}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{rc.title}</div>
                        <div className="text-[11px] text-slate-500">{rc.code} · {rc.difficulty}</div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-blue-600 shrink-0" />
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-5">
            {/* Assigned Final Projects */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <FolderGit2 className="h-4 w-4 text-indigo-600" /> Final Projects
                </h3>
                <Link href="/projects" className="text-[11px] font-semibold text-blue-600 hover:underline">Manage</Link>
              </div>
              {overview?.projectAssignments?.length ? (
                <div className="space-y-2">
                  {overview.projectAssignments.slice(0, 3).map((pa) => (
                    <Link key={pa.id} href="/projects" className="block p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs">
                      <div className="font-semibold truncate">{pa.project.title}</div>
                      <div className="text-[11px] text-slate-500">{pa.course.code} · {pa.status.replace('_', ' ')}</div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Complete course lessons, quizzes &amp; final exam to unlock your assigned practical final project.</p>
              )}
            </div>

            {/* AI Practice Snapshot */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-violet-600" /> AI Practice Sets
                </h3>
                <Link href="/practice" className="text-[11px] font-semibold text-violet-600 hover:underline">Open</Link>
              </div>
              {overview?.practiceSets?.length ? (
                <div className="space-y-1.5">
                  {overview.practiceSets.slice(0, 3).map((ps) => (
                    <Link key={ps.id} href="/practice" className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs">
                      <span className="truncate">{ps.weakTopic || ps.difficulty}</span>
                      <span className="font-bold text-violet-600">{ps.scorePct !== null && ps.scorePct !== undefined ? `${ps.scorePct}%` : ps.difficulty}</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Generate personalized questions to strengthen weak quiz topics.</p>
              )}
            </div>

            {/* Achievements */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" /> Achievements
              </h3>
              {overview?.achievements?.length ? (
                <div className="flex flex-wrap gap-2">
                  {overview.achievements.map((a) => (
                    <span key={a.id} className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                      {a.achievement.title}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Complete a lesson or coding exercise to earn your first badge.</p>
              )}
            </div>

            {/* Bookmarked Lessons */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600" /> Bookmarked Lessons
              </h3>
              {overview?.bookmarks?.length ? (
                <div className="space-y-1.5">
                  {overview.bookmarks.map((bm) => (
                    <Link
                      key={bm.id}
                      href={`/courses/${bm.lesson.module.courseId}`}
                      className="block p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs font-medium hover:text-blue-600"
                    >
                      {bm.lesson.title}
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Bookmark any lesson inside a course to resume quickly.</p>
              )}
            </div>

            {/* Notifications */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">{t.notifications}</h3>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500">No new notifications.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => !n.isRead && markRead(n.id)}
                    className={`p-3 rounded-xl border text-xs cursor-pointer ${
                      n.isRead ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700' : 'bg-blue-50 border-blue-200 text-slate-900'
                    }`}
                  >
                    <div className="font-semibold">{n.title}</div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-300">{n.message}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
