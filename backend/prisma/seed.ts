import { PrismaClient, RoleType, LanguageCode } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { code: 'MANAGE_STUDENTS', name: 'Manage Students', description: 'View, activate/deactivate, and edit student accounts', category: 'USERS' },
  { code: 'MANAGE_TRAINERS', name: 'Manage Trainers', description: 'Approve, activate/deactivate, and review trainer accounts', category: 'USERS' },
  { code: 'ASSIGN_TRAINERS', name: 'Assign Trainers', description: 'Assign trainers to courses and students based on skills', category: 'TRAINING' },
  { code: 'MANAGE_COURSES', name: 'Manage Courses', description: 'Create, update, and publish courses and skill requirements', category: 'TRAINING' },
  { code: 'UPLOAD_MODULES', name: 'Upload Modules', description: 'Upload and manage learning modules and files', category: 'TRAINING' },
  { code: 'MANAGE_ATTENDANCE', name: 'Manage QR Attendance', description: 'Create training sessions, display QR codes, monitor and export attendance', category: 'TRAINING' },
  { code: 'REVIEW_CERTIFICATES', name: 'Review Certificates', description: 'Approve or reject student certificate verification requests', category: 'CERTIFICATES' },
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
  console.log('Seeding SmartLMS database...');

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

  // Grant all permissions to SUPER_ADMIN role and default operational permissions to ADMIN role
  for (const permCode of Object.keys(permissionMap)) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: roles.SUPER_ADMIN, permissionId: permissionMap[permCode] } },
      update: {},
      create: { roleId: roles.SUPER_ADMIN, permissionId: permissionMap[permCode] }
    });
    if (permCode !== 'MANAGE_ADMINS') {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: roles.ADMIN, permissionId: permissionMap[permCode] } },
        update: {},
        create: { roleId: roles.ADMIN, permissionId: permissionMap[permCode] }
      });
    }
  }

  // Skill categories & technical skills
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

  const defaultPassHash = await bcrypt.hash('SmartLMS@2026', 12);

  // 1. Super Admin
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

  // 2. Admin (created by Super Admin, granted operational permissions)
  const adminUser = await prisma.user.upsert({
    where: { email: 'michaeltesfaye@admin.dev' },
    update: {},
    create: {
      email: 'michaeltesfaye@admin.dev',
      passwordHash: defaultPassHash,
      fullName: 'Michael Tesfaye',
      phone: '+251911000002',
      roleId: roles.ADMIN,
      adminProfile: {
        create: {
          department: 'Academic & Certification Operations',
          createdBySuperAdminId: superAdminUser.id
        }
      },
      languagePreference: { create: { language: LanguageCode.EN } }
    },
    include: { adminProfile: true }
  });

  const adminProfile = await prisma.adminProfile.findUnique({ where: { userId: adminUser.id } });
  if (adminProfile) {
    for (const code of Object.keys(permissionMap)) {
      if (code === 'MANAGE_ADMINS') continue;
      await prisma.adminPermission.upsert({
        where: { adminId_permissionId: { adminId: adminProfile.id, permissionId: permissionMap[code] } },
        update: {},
        create: { adminId: adminProfile.id, permissionId: permissionMap[code] }
      });
    }
  }

  // 3. Trainers
  const trainer1 = await prisma.user.upsert({
    where: { email: 'dawitbekele@trainer.dev' },
    update: {},
    create: {
      email: 'dawitbekele@trainer.dev',
      passwordHash: defaultPassHash,
      fullName: 'Dawit Bekele',
      phone: '+251911000003',
      roleId: roles.TRAINER,
      trainerProfile: {
        create: {
          experienceYears: 6,
          specialization: 'Full-Stack Web Engineering (React, Next.js, Node.js, PostgreSQL)',
          bio: 'Senior software engineer and technical mentor specializing in TypeScript web architectures, REST APIs, and PostgreSQL optimization.',
          isAvailable: true,
          maxWorkload: 8,
          profileApproved: true
        }
      },
      languagePreference: { create: { language: LanguageCode.EN } }
    },
    include: { trainerProfile: true }
  });

  const trainer1Profile = await prisma.trainerProfile.findUnique({ where: { userId: trainer1.id } });
  if (trainer1Profile) {
    for (const skillName of ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React.js', 'Next.js', 'Node.js', 'Express.js', 'REST API Development', 'PostgreSQL', 'Git and GitHub', 'Docker']) {
      if (!skillByName[skillName]) continue;
      await prisma.trainerSkill.upsert({
        where: { trainerId_skillId: { trainerId: trainer1Profile.id, skillId: skillByName[skillName] } },
        update: {},
        create: { trainerId: trainer1Profile.id, skillId: skillByName[skillName], proficiencyLevel: 'EXPERT', yearsUsed: 5 }
      });
    }
  }

  const trainer2 = await prisma.user.upsert({
    where: { email: 'saratadesse@trainer.dev' },
    update: {},
    create: {
      email: 'saratadesse@trainer.dev',
      passwordHash: defaultPassHash,
      fullName: 'Sara Tadesse',
      phone: '+251911000004',
      roleId: roles.TRAINER,
      trainerProfile: {
        create: {
          experienceYears: 5,
          specialization: 'Python Backend, AI Systems & Cloud Security',
          bio: 'Backend and cybersecurity instructor focused on Python, Django, REST APIs, Docker, and secure deployment pipelines.',
          isAvailable: true,
          maxWorkload: 6,
          profileApproved: true
        }
      },
      languagePreference: { create: { language: LanguageCode.EN } }
    },
    include: { trainerProfile: true }
  });

  const trainer2Profile = await prisma.trainerProfile.findUnique({ where: { userId: trainer2.id } });
  if (trainer2Profile) {
    for (const skillName of ['Python', 'Django', 'Flask', 'PostgreSQL', 'MongoDB', 'Cybersecurity', 'Docker', 'Cloud Computing', 'Software Testing']) {
      if (!skillByName[skillName]) continue;
      await prisma.trainerSkill.upsert({
        where: { trainerId_skillId: { trainerId: trainer2Profile.id, skillId: skillByName[skillName] } },
        update: {},
        create: { trainerId: trainer2Profile.id, skillId: skillByName[skillName], proficiencyLevel: 'ADVANCED', yearsUsed: 4 }
      });
    }
  }

  // 4. Students
  const student1 = await prisma.user.upsert({
    where: { email: 'abebegeta@student.dev' },
    update: {},
    create: {
      email: 'abebegeta@student.dev',
      passwordHash: defaultPassHash,
      fullName: 'Abebe Geta',
      phone: '+251911000005',
      roleId: roles.STUDENT,
      studentProfile: {
        create: {
          studentCode: 'STU-2026-001',
          cohortName: 'Cohort 2026-A',
          bio: 'Aspiring full-stack software engineer.'
        }
      },
      languagePreference: { create: { language: LanguageCode.EN } }
    }
  });

  const student2 = await prisma.user.upsert({
    where: { email: 'chaltutolossa@student.dev' },
    update: {},
    create: {
      email: 'chaltutolossa@student.dev',
      passwordHash: defaultPassHash,
      fullName: 'Chaltu Tolossa',
      phone: '+251911000006',
      roleId: roles.STUDENT,
      studentProfile: {
        create: {
          studentCode: 'STU-2026-002',
          cohortName: 'Cohort 2026-A',
          bio: 'Learning cloud-native backend development and AI.'
        }
      },
      languagePreference: { create: { language: LanguageCode.OM } }
    }
  });

  const student1Profile = await prisma.studentProfile.findUnique({ where: { userId: student1.id } });
  const student2Profile = await prisma.studentProfile.findUnique({ where: { userId: student2.id } });

  if (student1Profile) {
    const token = 'STU-QR-' + crypto.createHash('sha256').update(student1Profile.id).digest('hex').slice(0, 16).toUpperCase();
    await prisma.qrCodeRecord.upsert({
      where: { token },
      update: {},
      create: {
        token,
        type: 'STUDENT_IDENTITY',
        studentId: student1Profile.id,
        payloadUrl: `http://localhost:3000/verify/${token}`,
        generatedById: adminUser.id
      }
    });
  }

  // 5. Courses & Modules (with pre-indexed RAG chunks)
  const course1 = await prisma.course.upsert({
    where: { code: 'FSW-101' },
    update: {},
    create: {
      code: 'FSW-101',
      title: 'Modern Full-Stack Web Engineering',
      description: 'Comprehensive bootcamp training covering React, Next.js, TypeScript, Node.js, Express REST APIs, and PostgreSQL schema architecture.',
      durationHours: 120,
      passingScorePct: 75,
      minModulesRequired: 3,
      isPublished: true
    }
  });

  for (const s of ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React.js', 'Next.js', 'Node.js', 'Express.js', 'PostgreSQL', 'REST API Development']) {
    if (!skillByName[s]) continue;
    await prisma.courseRequiredSkill.upsert({
      where: { courseId_skillId: { courseId: course1.id, skillId: skillByName[s] } },
      update: {},
      create: { courseId: course1.id, skillId: skillByName[s] }
    });
  }

  const course2 = await prisma.course.upsert({
    where: { code: 'PYSEC-201' },
    update: {},
    create: {
      code: 'PYSEC-201',
      title: 'Python Backend & Application Security',
      description: 'Secure backend design with Python, Django, Docker containers, OWASP security hardening, and automated software testing.',
      durationHours: 90,
      passingScorePct: 75,
      minModulesRequired: 2,
      isPublished: true
    }
  });

  for (const s of ['Python', 'Django', 'Cybersecurity', 'Docker', 'PostgreSQL', 'Software Testing']) {
    if (!skillByName[s]) continue;
    await prisma.courseRequiredSkill.upsert({
      where: { courseId_skillId: { courseId: course2.id, skillId: skillByName[s] } },
      update: {},
      create: { courseId: course2.id, skillId: skillByName[s] }
    });
  }

  const existingModules = await prisma.learningModule.count({ where: { courseId: course1.id } });
  if (existingModules === 0) {
    const modulesData = [
      {
        title: 'Module 1: TypeScript & React Component Architecture',
        summary: 'Learn strong typing in TypeScript, reusable React functional components, hooks (useState, useEffect), and responsive Tailwind layouts.',
        orderIndex: 1,
        estimatedMins: 60,
        contentMarkdown: [
          '# TypeScript & React Component Architecture',
          'TypeScript adds static types on top of JavaScript so bugs are caught during compilation rather than at runtime.',
          'Key concepts: Interfaces vs Types, Generic Components, React Props validation, and Unidirectional Data Flow.',
          'Example React hook pattern: const [items, setItems] = useState<Course[]>([]);',
          'Best practices: Keep UI components small and single-purpose, avoid prop drilling by grouping domain state cleanly, and validate API inputs.'
        ].join('\n\n')
      },
      {
        title: 'Module 2: Node.js, Express REST APIs & JWT RBAC Security',
        summary: 'Build structured REST endpoints with Express, Zod validation, bcrypt password hashing, JWT authentication, and Role-Based Access Control (RBAC).',
        orderIndex: 2,
        estimatedMins: 75,
        contentMarkdown: [
          '# Node.js, Express REST APIs & JWT RBAC Security',
          'Every API route modifying state must authenticate the JWT token and verify the user role and granular permissions on the backend.',
          'Never trust frontend role checks alone. Enforce email format validation with Zod on POST /api/auth/register and enforce privilege separation.',
          'Passwords must always be hashed using bcrypt or Argon2id with sufficient work factor, and password reset tokens must be stored hashed and single-use.'
        ].join('\n\n')
      },
      {
        title: 'Module 3: PostgreSQL Normalization, Prisma & Certificate Verification',
        summary: 'Design 3NF relational tables with foreign keys and indexes in Prisma, and implement human-verified certificate issuance workflows.',
        orderIndex: 3,
        estimatedMins: 65,
        contentMarkdown: [
          '# PostgreSQL Normalization & Certificate Verification',
          'Use proper primary keys, foreign keys, unique constraints, and B-tree indexes on high-traffic filter columns such as userId, courseId, and status.',
          'Certificates in SmartLMS are NEVER issued automatically upon completion. Students submit a verification request after completing all required modules; an Admin reviews eligibility and explicitly approves or rejects with a reason. Once approved, a PDF with a signed cryptographic QR verification URL is issued.'
        ].join('\n\n')
      }
    ];

    for (const m of modulesData) {
      const mod = await prisma.learningModule.create({
        data: {
          courseId: course1.id,
          title: m.title,
          summary: m.summary,
          contentMarkdown: m.contentMarkdown,
          orderIndex: m.orderIndex,
          estimatedMins: m.estimatedMins,
          uploadedById: trainer1.id
        }
      });

      const paragraphs = m.contentMarkdown.split(/\n\n+/);
      for (let idx = 0; idx < paragraphs.length; idx++) {
        await prisma.moduleChunk.create({
          data: {
            moduleId: mod.id,
            chunkIndex: idx,
            content: `${m.title} — ${paragraphs[idx]}`,
            keywords: extractKeywords(paragraphs[idx]),
            tokenEstimate: Math.ceil(paragraphs[idx].length / 4)
          }
        });
      }
    }
  }

  // Assign Trainer 1 to Course 1
  if (trainer1Profile) {
    const existingAssign = await prisma.trainerAssignment.findFirst({
      where: { courseId: course1.id, trainerId: trainer1Profile.id, studentId: null }
    });
    if (!existingAssign) {
      await prisma.trainerAssignment.create({
        data: {
          courseId: course1.id,
          trainerId: trainer1Profile.id,
          assignedById: adminUser.id,
          matchScorePct: 100,
          status: 'ACTIVE',
          notes: '10/10 course required skills matched'
        }
      });
    }
  }

  // Enroll Student 1 & Student 2 in Course 1
  if (student1Profile) {
    await prisma.studentEnrollment.upsert({
      where: { studentId_courseId: { studentId: student1Profile.id, courseId: course1.id } },
      update: {},
      create: { studentId: student1Profile.id, courseId: course1.id, status: 'ACTIVE', overallProgressPct: 0 }
    });
  }
  if (student2Profile) {
    await prisma.studentEnrollment.upsert({
      where: { studentId_courseId: { studentId: student2Profile.id, courseId: course1.id } },
      update: {},
      create: { studentId: student2Profile.id, courseId: course1.id, status: 'ACTIVE', overallProgressPct: 0 }
    });
  }

  // Certificate Template
  await prisma.certificateTemplate.upsert({
    where: { name: 'Official SmartLMS Certificate' },
    update: {},
    create: {
      name: 'Official SmartLMS Certificate',
      headerTitle: 'CERTIFICATE OF COMPLETION & VERIFICATION',
      subtitle: 'This official credential confirms successful completion and administrator verification.',
      signerName: 'Michael Tesfaye',
      signerTitle: 'Academic Administrator, SmartLMS',
      accentColor: '#1D4ED8',
      footerText: 'Verify authenticity anytime by scanning the embedded QR code or entering the Certificate ID.',
      isActive: true
    }
  });

  // System settings
  await prisma.systemSetting.upsert({
    where: { key: 'platform_config' },
    update: {},
    create: {
      key: 'platform_config',
      value: {
        platformName: 'SmartLMS',
        defaultLanguage: 'EN',
        supportedLanguages: ['EN', 'OM', 'AM'],
        requireAdminCertificateApproval: true,
        aiRagEnabled: true
      },
      description: 'Core SmartLMS platform behavior and localization configuration'
    }
  });

  // Sample Training Session with QR token for testing camera attendance
  if (trainer1Profile) {
    const existingSession = await prisma.trainingSession.findFirst({ where: { courseId: course1.id } });
    if (!existingSession) {
      const now = new Date();
      const startTime = new Date(now.getTime() - 2 * 60 * 1000); // started 2 mins ago -> Present window active!
      const endTime = new Date(now.getTime() + 4 * 60 * 60 * 1000); // open 4 hours
      const session = await prisma.trainingSession.create({
        data: {
          courseId: course1.id,
          trainerId: trainer1Profile.id,
          createdById: adminUser.id,
          title: 'Live Full-Stack React & TypeScript Workshop',
          description: 'Interactive session with QR attendance tracking (15-minute Present grace period).',
          sessionDate: now,
          startTime,
          endTime,
          gracePeriodMins: 15,
          status: 'ACTIVE'
        }
      });
      const qrToken = 'SES-QR-' + crypto.randomBytes(8).toString('hex').toUpperCase();
      await prisma.sessionQrToken.create({
        data: {
          sessionId: session.id,
          token: qrToken,
          payload: qrToken,
          isActive: true,
          expiresAt: endTime
        }
      });
    }
  }

  console.log('Seed complete! See DEV_CREDENTIALS.md for local development test accounts.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
