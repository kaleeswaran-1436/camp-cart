import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file:./prisma/dev.db',
    },
  },
});

async function main() {
  try {
    console.log('Testing Prisma connection...');
    const userCount = await prisma.user.count();
    console.log('User count:', userCount);
    
    console.log('Testing findUnique...');
    const user = await prisma.user.findUnique({ where: { email: 'nonexistent@example.com' } });
    console.log('User found:', user);
    
    console.log('Prisma test successful');
  } catch (error) {
    console.error('Prisma test failed:');
    console.error(error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
