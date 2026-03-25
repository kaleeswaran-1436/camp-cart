import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { tenantMiddleware, AuthenticatedRequest } from '../../prisma/middleware/tenant';
import jwt from 'jsonwebtoken';

const router = Router();
router.use(tenantMiddleware);

const QR_SECRET = process.env.JWT_SECRET || 'fallback_secret';

// Seller generates a QR token for an item
router.get('/qr/:itemId', async (req: AuthenticatedRequest, res) => {
  try {
    const { itemId } = req.params;
    const item = await prisma.item.findUnique({ where: { id: itemId } });
    
    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }
    
    if (item.sellerId !== req.user!.userId) {
      res.status(403).json({ error: 'Only the seller can generate a handover QR code' });
      return;
    }

    if (item.status !== 'AVAILABLE' && item.status !== 'BOOKED') {
      res.status(400).json({ error: 'Item is already sold or unavailable' });
      return;
    }

    const token = jwt.sign({ itemId, intent: 'handover' }, QR_SECRET, { expiresIn: '15m' });
    res.json({ token });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Buyer scans QR and confirms transaction
router.post('/confirm', async (req: AuthenticatedRequest, res) => {
  try {
    const { qrToken } = req.body;
    
    if (!qrToken) {
      res.status(400).json({ error: 'QR token is required' });
      return;
    }

    let decoded: any;
    try {
      decoded = jwt.verify(qrToken, QR_SECRET);
    } catch (e) {
      res.status(400).json({ error: 'Invalid or expired QR code' });
      return;
    }

    if (decoded.intent !== 'handover' || !decoded.itemId) {
      res.status(400).json({ error: 'Invalid QR code type' });
      return;
    }

    const item = await prisma.item.findUnique({ where: { id: decoded.itemId } });
    
    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    if (item.status !== 'AVAILABLE' && item.status !== 'BOOKED') {
      res.status(400).json({ error: 'Item is already sold' });
      return;
    }

    if (item.status === 'BOOKED' && item.buyerId !== req.user!.userId) {
      res.status(403).json({ error: 'This item is booked by someone else' });
      return;
    }

    if (item.sellerId === req.user!.userId) {
      res.status(400).json({ error: 'You cannot buy your own item' });
      return;
    }

    // Atomic transaction
    await prisma.$transaction([
      prisma.item.update({
        where: { id: decoded.itemId },
        data: { 
          status: 'SOLD', 
          buyerId: req.user!.userId 
        }
      }),
      prisma.chat.updateMany({
        where: { itemId: decoded.itemId },
        data: { isActive: false }
      })
    ]);

    res.json({ success: true, message: 'Transaction complete! Item marked as sold.' });
  } catch (error) {
    console.error('Transaction error:', error);
    res.status(500).json({ error: 'Internal server error during transaction' });
  }
});

export default router;
