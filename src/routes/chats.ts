import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { tenantMiddleware, AuthenticatedRequest } from '../../prisma/middleware/tenant';

const router = Router();
router.use(tenantMiddleware);

// Create or get an existing chat for an item
router.post('/start', async (req: AuthenticatedRequest, res) => {
  try {
    const { itemId, sellerId } = req.body;
    const buyerId = req.user!.userId;

    if (!itemId || !sellerId) {
      res.status(400).json({ error: 'Item ID and Seller ID are required' });
      return;
    }

    if (buyerId === sellerId) {
      res.status(400).json({ error: 'You cannot chat with yourself' });
      return;
    }

    // Check if item exists and is available
    const item = await prisma.item.findUnique({ where: { id: itemId } });
    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    if (item.status !== 'AVAILABLE') {
      res.status(400).json({ error: 'Item is no longer available' });
      return;
    }

    // Check if a chat already exists between these two users for this item
    let chat = await prisma.chat.findFirst({
      where: {
        itemId,
        buyerId,
        sellerId,
        isActive: true
      }
    });

    // If not, create a new one
    if (!chat) {
      chat = await prisma.chat.create({
        data: {
          itemId,
          buyerId,
          sellerId,
          isActive: true
        }
      });
    }

    res.json({ chat });
  } catch (error) {
    console.error('Error starting chat:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all active chats for the current user
router.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.userId;

    const chats = await prisma.chat.findMany({
      where: {
        OR: [
          { buyerId: userId },
          { sellerId: userId }
        ],
        isActive: true
      },
      include: {
        item: {
          select: {
            title: true,
            imageUrl: true,
            price: true
          }
        },
        buyer: {
          select: {
            email: true
          }
        },
        seller: {
          select: {
            email: true
          }
        }
      },
      orderBy: {
        updatedAt: 'desc'
      }
    });

    res.json(chats);
  } catch (error) {
    console.error('Error fetching chats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get messages for a specific chat
router.get('/:chatId/messages', async (req: AuthenticatedRequest, res) => {
  try {
    const { chatId } = req.params;
    const userId = req.user!.userId;

    // Verify user is part of the chat
    const chat = await prisma.chat.findUnique({
      where: { id: chatId }
    });

    if (!chat) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }

    if (chat.buyerId !== userId && chat.sellerId !== userId) {
      res.status(403).json({ error: 'You are not part of this chat' });
      return;
    }

    const messages = await prisma.message.findMany({
      where: { chatId },
      orderBy: { createdAt: 'asc' },
      include: {
        sender: {
          select: { email: true }
        }
      }
    });

    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Send a message in a specific chat
router.post('/:chatId/messages', async (req: AuthenticatedRequest, res) => {
  try {
    const { chatId } = req.params;
    const { content } = req.body;
    const userId = req.user!.userId;

    if (!content) {
      res.status(400).json({ error: 'Message content is required' });
      return;
    }

    // Verify user is part of the chat and it's active
    const chat = await prisma.chat.findUnique({
      where: { id: chatId },
      include: { item: true }
    });

    if (!chat) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }

    if (chat.buyerId !== userId && chat.sellerId !== userId) {
      res.status(403).json({ error: 'You are not part of this chat' });
      return;
    }

    if (!chat.isActive) {
      res.status(400).json({ error: 'This chat is no longer active' });
      return;
    }

    const message = await prisma.message.create({
      data: {
        content,
        chatId,
        senderId: userId
      },
      include: {
        sender: {
          select: { email: true }
        }
      }
    });

    // Update chat's updatedAt
    await prisma.chat.update({
      where: { id: chatId },
      data: { updatedAt: new Date() }
    });

    // Emit socket event to the recipient
    const io = req.app.get('io');
    const recipientId = chat.buyerId === userId ? chat.sellerId : chat.buyerId;

    // Create notification for recipient
    await prisma.notification.create({
      data: {
        userId: recipientId,
        type: 'MESSAGE',
        title: 'New Message',
        content: `You have a new message about ${chat.item.title}`,
        link: `/chats/${chatId}`
      }
    });

    if (io) {
      io.to(`user_${recipientId}`).emit('new_message', {
        chatId,
        message,
        chatDetails: chat
      });
      io.to(`user_${recipientId}`).emit('notification', {
        type: 'MESSAGE',
        title: 'New Message',
        content: `You have a new message about ${chat.item.title}`
      });
    }

    res.json(message);
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
