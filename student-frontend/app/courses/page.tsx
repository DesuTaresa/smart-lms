'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, BookOpen, Clock, ArrowRight, PlayCircle, Compass } from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { apiRequest } from '@/lib/api';

interface CourseCard {
  id: string;
  code: string;
  title: string;
  description: string;
  category: string;
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  languageTag: string;
  durationHours: number;
  _count?: { modules: number; videos: number };
}

interface SearchResults {
  courses: CourseCard[];
  lessons: Array<{ id: string; title: string; overview: string; module: { course: { id: string; code: string; title: string } } }>;
  paths: Array<{ id: string; title: string; description: string; difficulty: string; _count: { courses: number } }>;
  videos: Array<{ id: string; title: string; videoUrl: string; course: { id: string; title: string } }>;
}

export default function StudentCoursesCatalogPage() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory] = useState('');
  const [enrolledIds, setEnrolledIds] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<SearchResults>({ courses: [], lessons: [], paths: [], videos: [] });
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  const loadDiscovery = async (q = query, diff = difficulty, cat = category) => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (diff) params.set('difficulty', diff);
    if (cat) params.set('category', cat);

    const [searchRes, myCourses] = await Promise.all([
      apiRequest<SearchResults>(`/search?${params.toString()}`),
      apiRequest<Array<{ id: string; enrollments?: Array<unknown> }>>('/courses')
    ]);
    setResults(searchRes);
    const enrolled = new Set(myCourses.filter((c) => c.enrollments && c.enrollments.length > 0).map((c) => c.id));
    setEnrolledIds(enrolled);
  };

  useEffect(() => {
    loadDiscovery().catch(() => {});
  }, [difficulty, category]);

  const handleOpenCourse = async (courseId: string) => {
    if (!enrolledIds.has(courseId)) {
      setEnrollingId(courseId);
      try {
        await apiRequest(`/courses/${courseId}/enroll`, { method: 'POST' });
      } finally {
        setEnrollingId(null);
      }
    }
    router.push(`/courses/${courseId}`);
  };

  const diffBadge = (d: string) => {
    if (d === 'BEGINNER') return 'bg-emerald-100 text-emerald-800';
    if (d === 'INTERMEDIATE') return 'bg-blue-100 text-blue-800';
    return 'bg-purple-100 text-purple-800';
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        {/* Search & Discovery Bar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Course Library &amp; Global Discovery</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Search across 20+ programming &amp; CS courses, interactive lessons, learning paths, and video resources.
              </p>
            </div>
            <Link href="/paths" className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5 w-fit">
              <Compass className="h-4 w-4" /> Explore Career Paths
            </Link>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadDiscovery();
            }}
            className="flex flex-wrap gap-3"
          >
            <div className="relative flex-1 min-w-[220px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search HTML, Python, C++, SQL, React, Cybersecurity..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
            >
              <option value="">All Levels</option>
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
            </select>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
            >
              <option value="">All Categories</option>
              <option value="Frontend Development">Frontend Development</option>
              <option value="Backend & Enterprise">Backend &amp; Enterprise</option>
              <option value="Databases">Databases</option>
              <option value="Systems Programming">Systems Programming</option>
              <option value="Computer Science">Computer Science</option>
              <option value="AI & Data">AI &amp; Data</option>
              <option value="Cybersecurity">Cybersecurity</option>
              <option value="Software Engineering">Software Engineering</option>
              <option value="Mobile Development">Mobile Development</option>
            </select>

            <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
              Search
            </button>
          </form>
        </div>

        {/* Courses Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {results.courses.map((c) => {
            const isEnrolled = enrolledIds.has(c.id);
            return (
              <div
                key={c.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between space-y-4 hover:border-blue-400 transition"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {c.code} · {c.languageTag}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${diffBadge(c.difficulty)}`}>
                      {c.difficulty}
                    </span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">{c.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3">{c.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5" /> {c._count?.modules ?? 3} Modules
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> {c.durationHours}h
                    </span>
                  </div>
                  <button
                    onClick={() => handleOpenCourse(c.id)}
                    disabled={enrollingId === c.id}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                      isEnrolled ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    <span>{enrollingId === c.id ? 'Enrolling...' : isEnrolled ? 'Continue Learning' : 'Enroll & Start'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Matching Lessons & Videos when searching */}
        {(results.lessons.length > 0 || results.videos.length > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {results.lessons.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">Matching Lessons</h3>
                {results.lessons.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => handleOpenCourse(l.module.course.id)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-xs"
                  >
                    <div className="font-bold text-slate-900 dark:text-white">{l.title}</div>
                    <div className="text-slate-500 mt-0.5">{l.module.course.code}: {l.module.course.title}</div>
                  </button>
                ))}
              </div>
            )}
            {results.videos.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">Matching Video Tutorials</h3>
                {results.videos.map((v) => (
                  <a
                    key={v.id}
                    href={v.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-xs"
                  >
                    <PlayCircle className="h-4 w-4 text-red-600 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{v.title}</div>
                      <div className="text-slate-500">{v.course.title}</div>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
