import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.calendar.findFirst({ where: { isDefault: true } });
  if (!existing) {
    await prisma.calendar.create({
      data: {
        name: 'My Calendar',
        description: 'Default calendar',
        color: '#4285F4',
        isDefault: true,
      },
    });
    console.log('Created default calendar');
  } else {
    console.log('Default calendar already exists');
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
