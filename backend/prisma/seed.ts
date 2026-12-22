import { PrismaClient, RoleType, LanguageCode } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { ACHIEVEMENTS, COURSE_CATALOG, LEARNING_PATHS } from './curriculum-catalog';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { code: 'MANAGE_STUDENTS', name: 'Manage Students', description: 'View, activate/deactivate, and correct student accounts', category: 'USERS' },
  { code: 'MANAGE_TRAINERS', name: 'Manage Trainers', description: 'Approve, activate/deactivate, and review trainer accounts', category: 'USERS' },
  { code: 'ASSIGN_TRAINERS', name: 'Assign Trainers', description: 'Assign trainers to courses and students based on skills', category: 'TRAINING' },
  { code: 'MANAGE_COURSES', name: 'Manage Courses', description: 'Create, update, and publish courses, lessons, videos, and paths', category: 'TRAINING' },
  { code: 'UPLOAD_MODULES', name: 'Upload Modules', description: 'Upload and manage learning modules and files', category: 'TRAINING' },
  { code: 'MANAGE_ATTENDANCE', name: 'Manage QR Attendance & Live Classes', description: 'Create/manage sessions, display QR codes, monitor and export attendance', category: 'TRAINING' },
  { code: 'REVIEW_CERTIFICATES', name: 'Review Certificates', description: 'Manage, approve, verify, or revoke student certificates', category: 'CERTIFICATES' },
  { code: 'GENERATE_QR', name: 'Manage QR Codes', description: 'Generate and regenerate student verification QR codes', category: 'CERTIFICATES' },
  { code: 'SEND_NOTIFICATIONS', name: 'Send Notifications', description: 'Send announcements and alerts to users', category: 'COMMUNICATIONS' },
  { code: 'VIEW_REPORTS', name: 'View Reports & Analytics', description: 'Access reports, completion metrics, and verification logs', category: 'ANALYTICS' },
  { code: 'MANAGE_SKILLS', name: 'Manage Skill Categories', description: 'Create and update trainer skill categories and technical skills', category: 'SYSTEM' },
  { code: 'MANAGE_SETTINGS', name: 'Manage System Settings', description: 'Update platform language and operational settings', category: 'SYSTEM' },
  { code: 'MANAGE_ADMINS', name: 'Manage Admins & Permissions', description: 'Create admin accounts and modify permissions (Super Admin)', category: 'SECURITY' }
];

const SKILL_CATEGORIES = [
  {
    name: 'Frontend Development',
    slug: 'frontend-development',
    sortOrder: 1,
    skills: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React.js', 'Angular', 'Vue.js', 'Next.js', 'Responsive Web Design', 'UI/UX Design']
  },
  {
    name: 'Backend Development',
    slug: 'backend-development',
    sortOrder: 2,
    skills: ['Node.js', 'Express.js', 'Python', 'Django', 'Flask', 'PHP', 'Laravel', 'Java', 'Spring Boot', 'REST API Development', 'GraphQL']
  },
  {
    name: 'Database Management',
    slug: 'database-management',
    sortOrder: 3,
    skills: ['MySQL', 'PostgreSQL', 'MongoDB', 'Firebase', 'SQLite']
  },
  {
    name: 'Other Technical Skills',
    slug: 'other-technical-skills',
    sortOrder: 4,
    skills: ['Git and GitHub', 'DevOps', 'Docker', 'Cloud Computing', 'Cybersecurity', 'Software Testing', 'System Design']
  }
];

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function extractKeywords(text: string): string {
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 3);
  return Array.from(new Set(words)).slice(0, 25).join(',');
}

async function main() {
  console.log('Seeding SmartLMS core roles, permissions, Administrator (Desalegn Taresa), 20 courses & 8 learning paths...');

  const roles: Record<RoleType, string> = {
    STUDENT: '',
    TRAINER: '',
    ADMIN: '',
    SUPER_ADMIN: ''
  };

  for (const code of Object.keys(roles) as RoleType[]) {
    const role = await prisma.role.upsert({
      where: { code },
      update: {},
      create: {
        code,
        name: code.replace('_', ' '),
        description: `System role for ${code.toLowerCase().replace('_', ' ')} users`,
        isSystem: true
      }
    });
    roles[code] = role.id;
  }

  const permissionMap: Record<string, string> = {};
  for (const perm of PERMISSIONS) {
    const saved = await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, description: perm.description, category: perm.category },
      create: perm
    });
    permissionMap[perm.code] = saved.id;
  }

  for (const permCode of Object.keys(permissionMap)) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: roles.SUPER_ADMIN, permissionId: permissionMap[permCode] } },
      update: {},
      create: { roleId: roles.SUPER_ADMIN, permissionId: permissionMap[permCode] }
    });
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: roles.ADMIN, permissionId: permissionMap[permCode] } },
      update: {},
      create: { roleId: roles.ADMIN, permissionId: permissionMap[permCode] }
    });
  }

  const skillByName: Record<string, string> = {};
  for (const cat of SKILL_CATEGORIES) {
    const savedCat = await prisma.skillCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder },
      create: { name: cat.name, slug: cat.slug, sortOrder: cat.sortOrder }
    });
    for (const skillName of cat.skills) {
      const slug = slugify(skillName);
      const savedSkill = await prisma.skill.upsert({
        where: { slug },
        update: { name: skillName, categoryId: savedCat.id },
        create: { name: skillName, slug, categoryId: savedCat.id }
      });
      skillByName[skillName] = savedSkill.id;
    }
  }

  const defaultPassHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || 'SmartLMS@2026', 12);

  // Super Admin
  const superAdminUser = await prisma.user.upsert({
    where: { email: 'johnabraham@superadmin.dev' },
    update: {},
    create: {
      email: 'johnabraham@superadmin.dev',
      passwordHash: defaultPassHash,
      fullName: 'John Abraham',
      phone: '+251911000001',
      roleId: roles.SUPER_ADMIN,
      superAdminProfile: { create: { title: 'Chief Platform Architect' } },
      languagePreference: { create: { language: LanguageCode.EN } }
    }
  });

  // Remove any stale legacy admin placeholder or accidental Trainer profile for Desalegn Taresa
  await prisma.trainerProfile.deleteMany({
    where: {
      OR: [
        { user: { email: 'desalegntaresa@admin.dev' } },
        { user: { fullName: { equals: 'Desalegn Taresa', mode: 'insensitive' } } }
      ]
    }
  });
  await prisma.user.deleteMany({
    where: {
      email: { in: ['michaeltesfaye@admin.dev', 'desalegntaresa@trainer.dev'] }
    }
  });

  // Primary Administrator: Desalegn Taresa (0915350261) — strictly ADMIN only, never Trainer
  const adminUser = await prisma.user.upsert({
    where: { email: 'desalegntaresa@admin.dev' },
    update: {
      fullName: 'Desalegn Taresa',
      phone: '0915350261',
      roleId: roles.ADMIN,
      isActive: true
    },
    create: {
      email: 'desalegntaresa@admin.dev',
      passwordHash: defaultPassHash,
      fullName: 'Desalegn Taresa',
      phone: '0915350261',
      roleId: roles.ADMIN,
      adminProfile: {
        create: {
          department: 'Platform Administration & Academic Operations',
          createdBySuperAdminId: superAdminUser.id
        }
      },
      languagePreference: { create: { language: LanguageCode.EN } }
    }
  });

  const adminProfile =
    (await prisma.adminProfile.findUnique({ where: { userId: adminUser.id } })) ||
    (await prisma.adminProfile.create({
      data: {
        userId: adminUser.id,
        department: 'Platform Administration & Academic Operations',
        createdBySuperAdminId: superAdminUser.id
      }
    }));

  for (const code of Object.keys(permissionMap)) {
    await prisma.adminPermission.upsert({
      where: { adminId_permissionId: { adminId: adminProfile.id, permissionId: permissionMap[code] } },
      update: {},
      create: { adminId: adminProfile.id, permissionId: permissionMap[code] }
    });
  }

  // Seed Achievements
  for (const ach of ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { code: ach.code },
      update: { title: ach.title, description: ach.description, badgeColor: ach.badgeColor },
      create: ach
    });
  }

  // Seed Full 20-Course Catalog (Modules, Interactive Lessons, Videos, Coding Challenges, Lesson Quizzes & Final Exams)
  const courseByCode: Record<string, string> = {};

  for (const item of COURSE_CATALOG) {
    const course = await prisma.course.upsert({
      where: { code: item.code },
      update: {
        title: item.title,
        description: item.description,
        overview: item.overview,
        category: item.category,
        difficulty: item.difficulty,
        languageTag: item.languageTag,
        objectives: item.objectives,
        prerequisites: item.prerequisites,
        durationHours: item.durationHours,
        passingScorePct: 70,
        minModulesRequired: 1,
        certificateAutoIssue: true,
        isPublished: true
      },
      create: {
        code: item.code,
        title: item.title,
        description: item.description,
        overview: item.overview,
        category: item.category,
        difficulty: item.difficulty,
        languageTag: item.languageTag,
        objectives: item.objectives,
        prerequisites: item.prerequisites,
        durationHours: item.durationHours,
        passingScorePct: 70,
        minModulesRequired: 1,
        certificateAutoIssue: true,
        isPublished: true
      }
    });
    courseByCode[item.code] = course.id;

    for (const skName of item.skills) {
      if (!skillByName[skName]) continue;
      await prisma.courseRequiredSkill.upsert({
        where: { courseId_skillId: { courseId: course.id, skillId: skillByName[skName] } },
        update: {},
        create: { courseId: course.id, skillId: skillByName[skName] }
      });
    }

    const existingLessonsCount = await prisma.lesson.count({
      where: { module: { courseId: course.id } }
    });

    if (existingLessonsCount === 0) {
      const moduleTiers = ['Module 1: Foundations', 'Module 2: Core Practice', 'Module 3: Applied Engineering'];
      for (let idx = 0; idx < item.lessonTopics.length; idx++) {
        const topic = item.lessonTopics[idx];
        const mod = await prisma.learningModule.create({
          data: {
            courseId: course.id,
            title: `${moduleTiers[idx] || `Module ${idx + 1}`}: ${topic.title}`,
            summary: topic.summary,
            contentMarkdown: topic.explanation,
            orderIndex: idx + 1,
            estimatedMins: 25,
            isPublished: true,
            uploadedById: adminUser.id
          }
        });

        await prisma.moduleChunk.create({
          data: {
            moduleId: mod.id,
            chunkIndex: 0,
            content: `${item.title} / ${topic.title} — ${topic.explanation}`,
            keywords: extractKeywords(`${item.title} ${topic.title} ${topic.explanation}`),
            tokenEstimate: Math.ceil(topic.explanation.length / 4)
          }
        });

        const lesson = await prisma.lesson.create({
          data: {
            moduleId: mod.id,
            title: topic.title,
            slug: topic.slug,
            orderIndex: 1,
            overview: topic.summary,
            explanationMarkdown: topic.explanation,
            starterCodeJson: item.starterCode,
            solutionCodeJson: item.starterCode,
            challengePrompt: item.challengePrompt,
            challengeLanguage: item.sandboxLang,
            challengeTestsJson: { expectedOutputContains: item.expectedOutputContains },
            estimatedMins: 25,
            isPublished: true
          }
        });

        await prisma.lessonVideo.create({
          data: {
            courseId: course.id,
            lessonId: lesson.id,
            title: `${item.videoTitle} — Part ${idx + 1}`,
            description: item.videoDescription,
            videoUrl: item.videoUrl,
            embedUrl: item.embedUrl,
            docsUrl: item.docsUrl,
            provider: 'YOUTUBE',
            durationLabel: '12:30',
            isEmbeddable: true
          }
        });

        // Automatic End-of-Lesson Quiz with diverse question types
        await prisma.quiz.create({
          data: {
            courseId: course.id,
            lessonId: lesson.id,
            title: `Lesson Quiz: ${topic.title}`,
            description: `Check your understanding of ${topic.title}.`,
            isFinalExam: false,
            passingScorePct: 70,
            status: 'PUBLISHED',
            questions: {
              create: [
                {
                  orderIndex: 1,
                  type: 'MULTIPLE_CHOICE',
                  prompt: `Which concept is the primary focus of "${topic.title}" in ${item.title}?`,
                  options: [topic.summary, 'Unrelated hardware wiring', 'Deprecated binary tape format', 'Manual paper ledger'],
                  correctAnswer: topic.summary,
                  explanation: `"${topic.title}" specifically teaches: ${topic.summary}`,
                  points: 40
                },
                {
                  orderIndex: 2,
                  type: 'TRUE_FALSE',
                  prompt: `True or False: ${item.languageTag} concepts in this lesson can be tested directly in the interactive SmartLMS playground.`,
                  options: ['True', 'False'],
                  correctAnswer: 'True',
                  explanation: 'SmartLMS includes an integrated coding playground to test and verify concepts interactively.',
                  points: 30
                },
                {
                  orderIndex: 3,
                  type: 'FILL_BLANK',
                  prompt: `Fill in the blank: The primary language or technology tag for this course (${item.code}) is ______.`,
                  correctAnswer: item.languageTag,
                  explanation: `This course focuses on ${item.languageTag}.`,
                  points: 30
                }
              ]
            }
          }
        });
      }

      // Final Course Examination
      const existingFinal = await prisma.quiz.findFirst({ where: { courseId: course.id, isFinalExam: true } });
      if (!existingFinal) {
        await prisma.quiz.create({
          data: {
            courseId: course.id,
            title: `Final Examination: ${item.title}`,
            description: `Comprehensive assessment required for automatic ${item.title} certificate issuance.`,
            isFinalExam: true,
            passingScorePct: 70,
            status: 'PUBLISHED',
            questions: {
              create: [
                {
                  orderIndex: 1,
                  type: 'MULTIPLE_CHOICE',
                  prompt: `What is the difficulty level classification of ${item.title}?`,
                  options: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'],
                  correctAnswer: item.difficulty,
                  explanation: `${item.title} is classified as ${item.difficulty}.`,
                  points: 25
                },
                {
                  orderIndex: 2,
                  type: 'TRUE_FALSE',
                  prompt: 'True or False: Passing this final exam alongside required lessons automatically unlocks your verifiable PDF certificate.',
                  options: ['True', 'False'],
                  correctAnswer: 'True',
                  explanation: 'Completing required lessons, lesson quizzes, and passing the final exam triggers automatic certificate generation.',
                  points: 25
                },
                {
                  orderIndex: 3,
                  type: 'SHORT_ANSWER',
                  prompt: `Name the course code for ${item.title}.`,
                  correctAnswer: item.code,
                  explanation: `The official course code is ${item.code}.`,
                  points: 25
                },
                {
                  orderIndex: 4,
                  type: 'CODE_CHALLENGE',
                  prompt: `Challenge check: Include a working ${item.languageTag} output containing "${item.expectedOutputContains}".`,
                  correctAnswer: item.expectedOutputContains,
                  starterCode: JSON.stringify(item.starterCode),
                  explanation: `Expected output or markup must contain "${item.expectedOutputContains}".`,
                  points: 25
                }
              ]
            }
          }
        });
      }
    }
  }

  // Seed all 8 Structured Personalized Learning Paths
  for (const p of LEARNING_PATHS) {
    const path = await prisma.learningPath.upsert({
      where: { slug: p.slug },
      update: {
        title: p.title,
        description: p.description,
        difficulty: p.difficulty,
        iconName: p.iconName,
        isPublished: true
      },
      create: {
        slug: p.slug,
        title: p.title,
        description: p.description,
        difficulty: p.difficulty,
        iconName: p.iconName,
        isPublished: true
      }
    });

    for (let idx = 0; idx < p.courseCodes.length; idx++) {
      const cId = courseByCode[p.courseCodes[idx]];
      if (!cId) continue;
      await prisma.learningPathCourse.upsert({
        where: { pathId_courseId: { pathId: path.id, courseId: cId } },
        update: { stepOrder: idx + 1 },
        create: {
          pathId: path.id,
          courseId: cId,
          stepOrder: idx + 1,
          isPrerequisite: idx > 0
        }
      });
    }
  }

  await prisma.certificateTemplate.upsert({
    where: { name: 'Official SmartLMS Certificate' },
    update: { signerName: 'Desalegn Taresa', signerTitle: 'Platform Administrator, SmartLMS' },
    create: {
      name: 'Official SmartLMS Certificate',
      headerTitle: 'CERTIFICATE OF COMPLETION & VERIFICATION',
      subtitle: 'This official credential confirms successful completion of coursework, assessments, and final examination.',
      signerName: 'Desalegn Taresa',
      signerTitle: 'Platform Administrator, SmartLMS',
      accentColor: '#1D4ED8',
      footerText: 'Verify authenticity anytime by scanning the embedded QR code or entering the Certificate ID.',
      isActive: true
    }
  });

  await prisma.systemSetting.upsert({
    where: { key: 'platform_config' },
    update: {
      value: {
        platformName: 'SmartLMS',
        administratorName: 'Desalegn Taresa',
        administratorPhone: '0915350261',
        defaultLanguage: 'EN',
        supportedLanguages: ['EN', 'OM', 'AM'],
        autoIssueCertificatesOnCompletion: true,
        aiRagEnabled: true,
        externalSearchEnabled: true,
        liveMeetingProvider: 'JITSI'
      }
    },
    create: {
      key: 'platform_config',
      value: {
        platformName: 'SmartLMS',
        administratorName: 'Desalegn Taresa',
        administratorPhone: '0915350261',
        defaultLanguage: 'EN',
        supportedLanguages: ['EN', 'OM', 'AM'],
        autoIssueCertificatesOnCompletion: true,
        aiRagEnabled: true,
        externalSearchEnabled: true,
        liveMeetingProvider: 'JITSI'
      },
      description: 'Core SmartLMS platform behavior and administrator configuration'
    }
  });

  console.log('Seed complete! Administrator Desalegn Taresa (0915350261), 20 courses, and 8 learning paths ready.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
