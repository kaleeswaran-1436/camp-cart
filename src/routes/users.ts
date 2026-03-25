import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { tenantMiddleware, AuthenticatedRequest } from '../../prisma/middleware/tenant';

const router = Router();

router.use(tenantMiddleware);

// Get current user profile
router.get('/me', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.userId;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        bio: true,
        collegeId: true,
        isVerified: true,
        averageRating: true
      }
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json(user);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user profile
router.put('/me', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.userId;
    const { name, bio } = req.body;

    const user = await prisma.user.update({
      where: { id: userId },
      data: { name, bio },
      select: { id: true, email: true, name: true, bio: true }
    });

    res.json(user);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's items (listed and booked)
router.get('/me/items', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.userId;

    const listedItems = await prisma.item.findMany({
      where: { sellerId: userId },
      include: {
        buyer: { select: { id: true, email: true, name: true } },
        ratings: true
      },
      orderBy: { createdAt: 'desc' }
    });

    const bookedItems = await prisma.item.findMany({
      where: { buyerId: userId },
      include: {
        seller: { select: { id: true, email: true, name: true } },
        ratings: true
      },
      orderBy: { createdAt: 'desc' }
    });

    const wishlistItems = await prisma.item.findMany({
      where: { wishlistedBy: { some: { id: userId } } },
      include: {
        seller: { select: { id: true, email: true, name: true } },
        ratings: true
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ listedItems, bookedItems, wishlistItems });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Rate a user for a transaction
router.post('/rate', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.userId;
    const { itemId, revieweeId, score, comment } = req.body;

    if (!itemId || !revieweeId || !score || score < 1 || score > 5) {
      res.status(400).json({ error: 'Invalid rating data' });
      return;
    }

    const item = await prisma.item.findUnique({ where: { id: itemId } });
    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    // Check if transaction is completed (status is SOLD)
    if (item.status !== 'SOLD') {
      res.status(400).json({ error: 'Can only rate after transaction is completed' });
      return;
    }

    // Verify user was part of the transaction
    if (item.sellerId !== userId && item.buyerId !== userId) {
      res.status(403).json({ error: 'Not authorized to rate this transaction' });
      return;
    }

    // Verify reviewee was the other party
    if (revieweeId !== item.sellerId && revieweeId !== item.buyerId) {
      res.status(400).json({ error: 'Invalid reviewee' });
      return;
    }

    // Check if already rated
    const existingRating = await prisma.rating.findFirst({
      where: {
        itemId,
        reviewerId: userId,
        revieweeId
      }
    });

    if (existingRating) {
      res.status(400).json({ error: 'You have already rated this user for this transaction' });
      return;
    }

    const rating = await prisma.rating.create({
      data: {
        score,
        comment,
        reviewerId: userId,
        revieweeId,
        itemId
      }
    });

    // Update average rating for the reviewee
    const allRatings = await prisma.rating.findMany({
      where: { revieweeId },
      select: { score: true }
    });

    const averageRating = allRatings.reduce((acc, curr) => acc + curr.score, 0) / allRatings.length;

    await prisma.user.update({
      where: { id: revieweeId },
      data: { averageRating }
    });

    res.status(201).json(rating);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Submit feedback
router.post('/feedback', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.userId;
    const { content } = req.body;

    if (!content) {
      res.status(400).json({ error: 'Feedback content is required' });
      return;
    }

    const feedback = await prisma.feedback.create({
      data: {
        content,
        userId
      }
    });

    res.status(201).json(feedback);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
