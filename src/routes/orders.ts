import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { tenantMiddleware } from '../../prisma/middleware/tenant';

const router = Router();

router.post('/', tenantMiddleware, async (req: any, res) => {
  try {
    const { items } = req.body;
    const buyerId = req.user.userId;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }

    // Calculate total and verify items
    let total = 0;
    const itemIds = items.map((i: any) => i.id);
    
    const dbItems = await prisma.item.findMany({
      where: {
        id: { in: itemIds },
        status: 'AVAILABLE'
      }
    });

    if (dbItems.length !== items.length) {
      return res.status(400).json({ error: 'Some items are no longer available' });
    }

    for (const item of dbItems) {
      total += item.price;
    }

    // Create order and update items in a transaction
    const order = await prisma.$transaction(async (tx) => {
      // Create order
      const newOrder = await tx.order.create({
        data: {
          buyerId,
          total,
          status: 'COMPLETED', // Auto-complete for now, or PENDING if payment is needed
          items: {
            create: dbItems.map(item => ({
              itemId: item.id,
              price: item.price
            }))
          }
        }
      });

      // Update items to BOOKED and set buyerId
      await tx.item.updateMany({
        where: { id: { in: itemIds } },
        data: {
          status: 'BOOKED',
          buyerId
        }
      });

      // Create notifications for sellers
      for (const item of dbItems) {
        await tx.notification.create({
          data: {
            userId: item.sellerId,
            type: 'ITEM_BOOKED',
            title: 'Item Booked!',
            content: `Your item "${item.title}" has been booked.`,
            link: `/profile`
          }
        });
      }

      return newOrder;
    });

    res.json(order);
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

export default router;
