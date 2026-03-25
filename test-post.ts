import { prisma } from './src/lib/prisma';

async function test() {
  try {
    const user = await prisma.user.findFirst();
    if (!user) {
      console.log('No user found');
      return;
    }
    
    const item = await prisma.item.create({
      data: {
        title: 'Test Item',
        description: 'Test Description',
        price: 10.99,
        category: 'OTHER',
        sellerId: user.id,
        collegeId: user.collegeId!
      }
    });
    console.log('Item created:', item);
  } catch (e) {
    console.error('Error:', e);
  }
}

test();
