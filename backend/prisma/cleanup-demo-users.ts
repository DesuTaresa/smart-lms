import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PREDEFINED_DEMO_EMAILS = [
  'abebegeta@student.dev',
  'chaltutolossa@student.dev',
  'dawitbekele@trainer.dev',
  'saratadesse@trainer.dev'
];

async function main() {
  console.log('Running safe cleanup for predefined demo Student and Trainer seed accounts...');

  const targets = await prisma.user.findMany({
    where: {
      email: { in: PREDEFINED_DEMO_EMAILS },
      role: { code: { in: ['STUDENT', 'TRAINER'] } }
    },
    include: { role: true }
  });

  if (targets.length === 0) {
    console.log('No predefined demo student or trainer accounts found. Database is clean.');
    return;
  }

  await prisma.$transaction(async (tx) => {
    const targetIds = targets.map((t) => t.id);
    // Cascading deletes safely clean up StudentProfile, TrainerProfile, Enrollments, Assignments, QRs, etc.
    // Preserves ALL Super Admin, Admin, Courses, Modules, Skills, and real registered users!
    const deleted = await tx.user.deleteMany({
      where: {
        id: { in: targetIds },
        role: { code: { in: ['STUDENT', 'TRAINER'] } }
      }
    });
    console.log(`Safely removed ${deleted.count} predefined demo account(s): ${targets.map((t) => t.email).join(', ')}`);
  });
}

main()
  .catch((err) => {
    console.error('Cleanup failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
