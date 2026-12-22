import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PREDEFINED_DEMO_EMAILS = [
  'abebegeta@student.dev',
  'chaltutolossa@student.dev',
  'dawitbekele@trainer.dev',
  'saratadesse@trainer.dev',
  'desalegntaresa@trainer.dev',
  'michaeltesfaye@admin.dev'
];

async function main() {
  console.log('Running safe cleanup for legacy demo accounts...');

  const targets = await prisma.user.findMany({
    where: {
      email: { in: PREDEFINED_DEMO_EMAILS }
    },
    include: { role: true }
  });

  if (targets.length === 0) {
    console.log('No legacy predefined demo accounts found.');
    return;
  }

  await prisma.$transaction(async (tx) => {
    const deleted = await tx.user.deleteMany({
      where: {
        id: { in: targets.map((t) => t.id) },
        role: { code: { not: 'SUPER_ADMIN' } }
      }
    });
    console.log(`Safely removed ${deleted.count} legacy account(s): ${targets.map((t) => t.email).join(', ')}`);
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
