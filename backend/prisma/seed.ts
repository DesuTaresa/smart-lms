import { PrismaClient, RoleType, LanguageCode } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { code: 'MANAGE_STUDENTS', name: 'Manage Students', description: 'View, activate/deactivate, and correct student accounts', category: 'USERS' },
  { code: 'MANAGE_TRAINERS', name: 'Manage Trainers', description: 'Approve, activate/deactivate, and review trainer accounts', category: 'USERS' },
  { code: 'ASSIGN_TRAINERS', name: 'Assign Trainers', description: 'Assign trainers to courses and students based on skills', category: 'TRAINING' },
  { code: 'MANAGE_COURSES', name: 'Manage Courses', description: 'Create, update, and publish courses and skill requirements', category: 'TRAINING' },
  { code: 'UPLOAD_MODULES', name: 'Upload Modules', description: 'Upload and manage learning modules and files', category: 'TRAINING' },
  { code: 'MANAGE_ATTENDANCE', name: 'Manage QR Attendance & Live Classes', description: 'Create/manage sessions, display QR codes, monitor and export attendance', category: 'TRAINING' },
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
  console.log('Seeding SmartLMS core roles, permissions, skills, courses, and administrative accounts...');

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
    if (permCode !== 'MANAGE_ADMINS') {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: roles.ADMIN, permissionId: permissionMap[permCode] } },
        update: {},
        create: { roleId: roles.ADMIN, permissionId: permissionMap[permCode] }
      });
    }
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

  // Preserve ONLY Super Admin and Admin seed accounts (students & trainers register via the UI)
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
    }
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

  // Courses & starter modules (no fake student or trainer users seeded)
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
          'Never trust frontend role checks alone. Enforce email format validation with Zod on registration and enforce privilege separation.',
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
          uploadedById: adminUser.id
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
        aiRagEnabled: true,
        externalSearchEnabled: true,
        liveMeetingProvider: 'JITSI'
      },
      description: 'Core SmartLMS platform behavior and localization configuration'
    }
  });

  console.log('Seed complete! Only Super Admin and Admin accounts were seeded.');
  console.log('Students and Trainers should register through their respective portals.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
