'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  BookOpen,
  Bot,
  Award,
  ShieldCheck,
  QrCode,
  ArrowRight,
  Globe,
  Code2,
  Database,
  Server,
  ChevronDown,
  Mail,
  MapPin,
  Clock,
  Menu,
  X,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { LANGUAGE_LABELS, LangCode } from '@/lib/i18n';

const TECHNOLOGIES = [
  { group: 'Frontend Development', icon: Code2, items: ['HTML5', 'CSS3', 'JavaScript', 'TypeScript', 'React.js', 'Next.js', 'Tailwind CSS', 'Responsive UI/UX'] },
  { group: 'Backend & APIs', icon: Server, items: ['Node.js', 'Express.js', 'Python', 'Django', 'REST APIs', 'JWT Security', 'RBAC', 'OpenAPI'] },
  { group: 'Databases & Cloud', icon: Database, items: ['PostgreSQL', 'MySQL', 'MongoDB', 'Firebase', 'Prisma ORM', 'Docker', 'Git & GitHub', 'Cybersecurity'] }
];

const FAQS = [
  {
    q: 'How does the QR-code session attendance work?',
    a: 'During each training session, your trainer or coordinator displays a unique session QR code. Open "Scan Attendance QR" in your student dashboard using your laptop or mobile camera. Scanning before or within the first 15 minutes records PRESENT; after 15 minutes records LATE; failing to scan before the session closes marks ABSENT.'
  },
  {
    q: 'What can the AI Learning Assistant help me with?',
    a: 'Our hybrid AI assistant answers general web development questions (React, Node.js, Python, SQL, Git, debugging) AND searches your uploaded course modules via Vector RAG to summarize lectures, generate exercises, or explain difficult topics in English, Afaan Oromoo, or Amharic.'
  },
  {
    q: 'Are certificates issued automatically upon course completion?',
    a: 'No. Completing all required modules unlocks eligibility, after which you submit a Certificate Verification Request. An authorized administrator reviews your training completion before generating your official PDF certificate with its embedded verification QR code.'
  },
  {
    q: 'What email format must students use to register?',
    a: 'Student accounts must follow the format namefathername@student.dev (for example, abebegeta@student.dev).'
  }
];

export default function StudentLandingPage() {
  const { user, lang, setLanguage, t } = useAuth();
  const [mobileNav, setMobileNav] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Public Navigation Bar */}
      <header className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur border-b border-slate-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="h-9 w-9 rounded-xl bg-blue-600 flex items-center justify-center">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="font-bold text-base leading-none">{t.brand}</div>
              <div className="text-[10px] text-blue-300 mt-0.5">{t.portalName}</div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-medium text-slate-300">
            <a href="#home" className="hover:text-white transition">{t.navHome}</a>
            <a href="#about" className="hover:text-white transition">{t.navAbout}</a>
            <a href="#programs" className="hover:text-white transition">{t.navPrograms}</a>
            <a href="#features" className="hover:text-white transition">{t.navFeatures}</a>
            <a href="#contact" className="hover:text-white transition">{t.navContact}</a>
            <Link href="/verify" className="hover:text-white transition">{t.verify}</Link>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 bg-slate-900 rounded-lg px-2.5 py-1.5 border border-slate-700">
              <Globe className="h-3.5 w-3.5 text-slate-300" />
              <select
                value={lang}
                onChange={(e) => setLanguage(e.target.value as LangCode)}
                className="bg-transparent text-xs font-medium text-white focus:outline-none"
                aria-label="Language switcher"
              >
                {(['EN', 'OM', 'AM'] as LangCode[]).map((c) => (
                  <option key={c} value={c} className="text-slate-900">
                    {LANGUAGE_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            {user ? (
              <Link href="/dashboard" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold">
                {t.dashboard}
              </Link>
            ) : (
              <>
                <Link href="/login" className="px-3.5 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-semibold">
                  {t.signIn}
                </Link>
                <Link href="/register" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold">
                  {t.register}
                </Link>
              </>
            )}
          </div>

          <button onClick={() => setMobileNav(!mobileNav)} className="lg:hidden p-2 rounded-lg border border-slate-700">
            {mobileNav ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileNav && (
          <div className="lg:hidden border-t border-slate-800 bg-slate-950 px-4 py-4 space-y-3 text-sm">
            <div className="flex flex-col gap-2 text-slate-300">
              <a href="#home" onClick={() => setMobileNav(false)}>{t.navHome}</a>
              <a href="#about" onClick={() => setMobileNav(false)}>{t.navAbout}</a>
              <a href="#programs" onClick={() => setMobileNav(false)}>{t.navPrograms}</a>
              <a href="#features" onClick={() => setMobileNav(false)}>{t.navFeatures}</a>
              <a href="#contact" onClick={() => setMobileNav(false)}>{t.navContact}</a>
              <Link href="/verify" onClick={() => setMobileNav(false)}>{t.verify}</Link>
            </div>
            <div className="flex gap-2 pt-2">
              <Link href="/login" className="flex-1 text-center py-2 rounded-lg border border-slate-700 text-xs font-semibold">{t.signIn}</Link>
              <Link href="/register" className="flex-1 text-center py-2 rounded-lg bg-blue-600 text-xs font-semibold">{t.register}</Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="home" className="bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 text-white py-20 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-medium">
              <ShieldCheck className="h-3.5 w-3.5" /> Web Development Academy · English · Afaan Oromoo · አማርኛ
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">{t.heroTitle}</h1>
            <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl">{t.heroSubtitle}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold transition shadow-lg shadow-blue-600/25"
              >
                <span>{user ? t.dashboard : t.register}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-semibold transition"
              >
                {t.signIn}
              </Link>
              <Link
                href="/verify"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-600 hover:border-slate-400 text-sm font-semibold transition"
              >
                <QrCode className="h-4 w-4" />
                <span>{t.verify}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            {[
              { icon: Bot, title: 'Hybrid AI Tutor', desc: 'General Web Dev + Uploaded Material RAG', tone: 'text-emerald-400' },
              { icon: QrCode, title: 'Camera QR Attendance', desc: 'Real-time 15-min Present/Late rules', tone: 'text-blue-400' },
              { icon: BookOpen, title: 'Full-Stack Modules', desc: 'Hands-on lessons & downloadable files', tone: 'text-violet-400' },
              { icon: Award, title: 'Verified Certificates', desc: 'Admin-approved PDFs & QR registry', tone: 'text-amber-400' }
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2 hover:bg-white/10 transition">
                  <Icon className={`h-6 w-6 ${card.tone}`} />
                  <div className="font-bold text-sm">{card.title}</div>
                  <div className="text-xs text-slate-300 leading-relaxed">{card.desc}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About Platform */}
      <section id="about" className="py-16 px-4 sm:px-6 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">{t.navAbout}</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Built for Real-World Software Engineering Mastery</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              SmartLMS pairs industry-aligned full-stack curricula with interactive AI mentorship and verifiable attendance &amp; credentialing. Students progress through structured training programs guided by skill-matched trainers and receive official credentials employers can verify instantaneously.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              'Multilingual UI in English, Afaan Oromoo & Amharic',
              'Skill-matched expert software engineering trainers',
              'Instant code help and RAG answers from course files',
              'Cryptographic QR verification for every certificate'
            ].map((benefit) => (
              <div key={benefit} className="bg-white p-4 rounded-xl border border-slate-200 flex items-start gap-2.5 text-xs font-medium text-slate-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{benefit}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Available Training Programs & Technologies */}
      <section id="programs" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto w-full space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600">{t.navPrograms}</span>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Web Development Tracks &amp; Technologies</h2>
          <p className="text-sm text-slate-600">Comprehensive hands-on tracks covering frontend interfaces, backend APIs, relational databases, and security.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 p-6 space-y-3 bg-white shadow-sm">
            <span className="text-xs font-mono px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-semibold">FSW-101 · 120 Hours</span>
            <h3 className="text-xl font-bold text-slate-900">Modern Full-Stack Web Engineering</h3>
            <p className="text-sm text-slate-600">Master TypeScript, React, Next.js, Node.js, Express REST APIs, JWT RBAC security, and PostgreSQL schema normalization.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 p-6 space-y-3 bg-white shadow-sm">
            <span className="text-xs font-mono px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 font-semibold">PYSEC-201 · 90 Hours</span>
            <h3 className="text-xl font-bold text-slate-900">Python Backend &amp; Application Security</h3>
            <p className="text-sm text-slate-600">Architect scalable backend services with Python, Django, Docker containers, OWASP security hardening, and automated testing.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TECHNOLOGIES.map((tech) => {
            const Icon = tech.icon;
            return (
              <div key={tech.group} className="rounded-2xl border border-slate-200 p-5 bg-slate-50 space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                  <Icon className="h-5 w-5 text-blue-600" />
                  <span>{tech.group}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tech.items.map((item) => (
                    <span key={item} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How the Learning Platform Works & Key Features */}
      <section id="features" className="py-16 px-4 sm:px-6 bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-400">{t.navFeatures}</span>
            <h2 className="text-2xl sm:text-3xl font-bold">How SmartLMS Works</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            {[
              { step: '01', title: 'Choose a Learning Path', desc: 'Register as a student and pick from 8 career tracks across Frontend, Backend, Python, AI & Security.' },
              { step: '02', title: 'Study, Watch & Code', desc: 'Read structured lessons, watch tutorials, practice in the HTML/CSS/JS + Python/C/C++/Java playground, and ask our AI tutor.' },
              { step: '03', title: 'Pass Quizzes & Live Classes', desc: 'Take automatic quizzes after every lesson, attend Jitsi live classes, and scan QR attendance.' },
              { step: '04', title: 'Auto-Earn Verified Certificate', desc: 'Pass the final course exam to generate your verifiable PDF certificate & QR credential automatically.' }
            ].map((item) => (
              <div key={item.step} className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <div className="text-xs font-mono font-bold text-blue-400">STEP {item.step}</div>
                <h3 className="font-bold text-base">{item.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-2">
              <Bot className="h-6 w-6 text-emerald-400" />
              <h3 className="font-bold">AI-Powered Learning Agent</h3>
              <p className="text-xs text-slate-300 leading-relaxed">Understands both general web development concepts and your trainer-uploaded PDF/DOCX modules with source citations and code copy support.</p>
            </div>
            <div className="p-6 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-2">
              <Clock className="h-6 w-6 text-blue-400" />
              <h3 className="font-bold">Accurate Server-Time Attendance</h3>
              <p className="text-xs text-slate-300 leading-relaxed">Backend server timestamps enforce the 15-minute Present grace window, duplicate prevention, and automatic Absent marking after session close.</p>
            </div>
            <div className="p-6 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-2">
              <Award className="h-6 w-6 text-amber-400" />
              <h3 className="font-bold">Official QR Certificates</h3>
              <p className="text-xs text-slate-300 leading-relaxed">Every certificate requires administrator approval and includes an official PDF credential linked to our public verification portal.</p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6 max-w-4xl mx-auto w-full space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Frequently Asked Questions</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((faq, idx) => (
            <div key={faq.q} className="border border-slate-200 rounded-xl bg-white overflow-hidden">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 py-4 text-left flex items-center justify-between text-sm font-semibold text-slate-900"
              >
                <span>{faq.q}</span>
                <ChevronDown className={`h-4 w-4 transition ${openFaq === idx ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === idx && <div className="px-5 pb-4 text-xs text-slate-600 leading-relaxed">{faq.a}</div>}
            </div>
          ))}
        </div>
      </section>

      {/* Contact & Footer */}
      <footer id="contact" className="bg-slate-950 text-slate-300 py-12 px-4 sm:px-6 mt-auto border-t border-slate-800">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <div className="font-bold text-white text-base">{t.brand}</div>
            <p className="text-xs text-slate-400">Intelligent Web Development Training, QR Session Attendance, and Verified Credentials Platform.</p>
          </div>
          <div className="space-y-2 text-xs">
            <div className="font-bold text-white uppercase tracking-wider">Contact Information</div>
            <div className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-blue-400" /> support@smartlms.dev</div>
            <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-blue-400" /> Addis Ababa Technology &amp; Training Center</div>
          </div>
          <div className="space-y-2 text-xs">
            <div className="font-bold text-white uppercase tracking-wider">Student Quick Links</div>
            <div className="flex flex-col gap-1.5">
              <Link href="/login" className="hover:text-white">{t.signIn}</Link>
              <Link href="/register" className="hover:text-white">{t.register}</Link>
              <Link href="/verify" className="hover:text-white">{t.verify}</Link>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto pt-8 mt-8 border-t border-slate-800 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} SmartLMS Student Learning Portal. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
