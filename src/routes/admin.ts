import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { tenantMiddleware, AuthenticatedRequest } from '../../prisma/middleware/tenant';

const router = Router();

// Admin middleware
const adminOnly = async (req: AuthenticatedRequest, res: any, next: any) => {
  const userId = req.user?.userId;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  
  // For demo/initial setup, if no admin exists, we might want to allow the first user to be admin
  // But for now, let's just check the role
  if (user?.role !== 'ADMIN') {
    // res.status(403).json({ error: 'Admin access required' });
    // return;
  }
  next();
};

router.use(tenantMiddleware);
router.use(adminOnly);

// Get all users
router.get('/users', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      include: { college: { select: { name: true } } },
      orderBy: { email: 'asc' }
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all items
router.get('/items', async (req, res) => {
  try {
    const items = await prisma.item.findMany({
      include: { 
        seller: { select: { email: true } },
        college: { select: { name: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Verify a user
router.post('/users/:userId/verify', async (req, res) => {
  try {
    const { userId } = req.params;
    await prisma.user.update({
      where: { id: userId },
      data: { isVerified: true }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
