import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { tenantMiddleware, AuthenticatedRequest } from '../../prisma/middleware/tenant';

const router = Router();

// Apply tenant middleware to all item routes
router.use(tenantMiddleware);

router.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const collegeId = req.user!.collegeId;
    const limit = parseInt(req.query.limit as string) || 10;
    const offset = parseInt(req.query.offset as string) || 0;
    const sortBy = (req.query.sortBy as string) || 'date_desc';
    const sellerEmail = req.query.sellerEmail as string;
    const search = req.query.search as string;
    const category = req.query.category as string;
    const status = req.query.status as string;
    const minPrice = parseFloat(req.query.minPrice as string);
    const maxPrice = parseFloat(req.query.maxPrice as string);
    const minRating = parseFloat(req.query.minRating as string);
    
    let orderBy: any = { createdAt: 'desc' };
    if (sortBy === 'price_asc') orderBy = { price: 'asc' };
    else if (sortBy === 'price_desc') orderBy = { price: 'desc' };
    else if (sortBy === 'date_asc') orderBy = { createdAt: 'asc' };
    else if (sortBy === 'date_desc') orderBy = { createdAt: 'desc' };
    else if (sortBy === 'rating_desc') orderBy = { seller: { averageRating: 'desc' } };
    else if (sortBy === 'rating_asc') orderBy = { seller: { averageRating: 'asc' } };

    const where: any = {
      collegeId: collegeId!,
    };

    if (status && status !== 'ALL') {
      where.status = status;
    } else {
      where.status = { in: ['AVAILABLE', 'BOOKED', 'SOLD'] };
    }

    if (category && category !== 'ALL') {
      where.category = category;
    }

    if (sellerEmail) {
      where.seller = { email: { contains: sellerEmail } };
    }

    if (search) {
      const searchLower = search.toLowerCase();
      where.OR = [
        { title: { contains: searchLower } },
        { description: { contains: searchLower } },
        { category: { contains: searchLower } },
        { seller: { email: { contains: searchLower } } },
        { seller: { name: { contains: searchLower } } }
      ];
    }

    if (!isNaN(minPrice) || !isNaN(maxPrice)) {
      where.price = {};
      if (!isNaN(minPrice)) where.price.gte = minPrice;
      if (!isNaN(maxPrice)) where.price.lte = maxPrice;
    }

    if (!isNaN(minRating)) {
      where.seller = {
        ...where.seller,
        averageRating: { gte: minRating }
      };
    }

    // Strict tenant isolation: Only fetch items for the user's college
    const items = await prisma.item.findMany({
      where,
      include: {
        seller: {
          select: { 
            id: true, 
            email: true,
            name: true,
            averageRating: true
          }
        },
        buyer: {
          select: { id: true, email: true, name: true }
        },
        wishlistedBy: {
          where: { id: req.user!.userId },
          select: { id: true }
        }
      },
      orderBy,
      take: limit,
      skip: offset
    });
    
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { title, price, description, category, imageUrl } = req.body;
    const userId = req.user!.userId;

    const item = await prisma.item.findUnique({
      where: { id },
      include: { wishlistedBy: { select: { id: true } } }
    });

    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    if (item.sellerId !== userId) {
      res.status(403).json({ error: 'Only the seller can update this item' });
      return;
    }

    const oldPrice = item.price;
    const newPrice = price !== undefined ? parseFloat(price) : oldPrice;

    const updatedItem = await prisma.item.update({
      where: { id },
      data: {
        title: title || item.title,
        price: newPrice,
        description: description !== undefined ? description : item.description,
        category: category || item.category,
        imageUrl: imageUrl !== undefined ? imageUrl : item.imageUrl
      }
    });

    // If price dropped, notify wishlist users
    if (newPrice < oldPrice) {
      const wishlistUsers = item.wishlistedBy;
      if (wishlistUsers.length > 0) {
        const io = req.app.get('io');
        
        await Promise.all(wishlistUsers.map(async (u) => {
          await prisma.notification.create({
            data: {
              userId: u.id,
              type: 'PRICE_DROP',
              title: 'Price Drop!',
              content: `The price of "${item.title}" has dropped from $${oldPrice} to $${newPrice}!`,
              link: `/feed?search=${encodeURIComponent(item.title)}`
            }
          });

          if (io) {
            io.to(`user_${u.id}`).emit('notification', {
              type: 'PRICE_DROP',
              title: 'Price Drop!',
              content: `The price of "${item.title}" has dropped to $${newPrice}!`
            });
          }
        }));
      }
    }

    res.json(updatedItem);
  } catch (error) {
    console.error('Error updating item:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/sold', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const item = await prisma.item.findUnique({ where: { id } });

    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    if (item.sellerId !== userId) {
      res.status(403).json({ error: 'Only the seller can mark an item as sold' });
      return;
    }

    const updatedItem = await prisma.item.update({
      where: { id },
      data: { status: 'SOLD' },
      include: {
        seller: { select: { id: true, email: true } },
        buyer: { select: { id: true, email: true } }
      }
    });

    res.json(updatedItem);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { title, price, description, category, imageUrl } = req.body;
    const userId = req.user!.userId;

    const item = await prisma.item.findUnique({
      where: { id },
      include: { wishlistedBy: { select: { id: true } } }
    });

    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    if (item.sellerId !== userId) {
      res.status(403).json({ error: 'You can only update your own items' });
      return;
    }

    const oldPrice = item.price;
    const newPrice = price !== undefined ? parseFloat(price) : oldPrice;

    const updatedItem = await prisma.item.update({
      where: { id },
      data: {
        title: title || item.title,
        price: newPrice,
        description: description !== undefined ? description : item.description,
        category: category || item.category,
        imageUrl: imageUrl !== undefined ? imageUrl : item.imageUrl
      }
    });

    // Price drop notification
    if (newPrice < oldPrice) {
      const wishlistedUsers = item.wishlistedBy;
      if (wishlistedUsers.length > 0) {
        const io = req.app.get('io');
        await Promise.all(wishlistedUsers.map(async (u) => {
          await prisma.notification.create({
            data: {
              userId: u.id,
              type: 'PRICE_DROP',
              title: 'Price Drop!',
              content: `The price of "${updatedItem.title}" has dropped to $${newPrice}!`,
              link: `/feed?search=${encodeURIComponent(updatedItem.title)}`
            }
          });

          if (io) {
            io.to(`user_${u.id}`).emit('notification', {
              type: 'PRICE_DROP',
              title: 'Price Drop!',
              content: `Price drop: ${updatedItem.title} is now $${newPrice}`
            });
          }
        }));
      }
    }

    res.json(updatedItem);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/sold', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const item = await prisma.item.findUnique({ where: { id } });

    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    if (item.sellerId !== userId) {
      res.status(403).json({ error: 'You can only mark your own items as sold' });
      return;
    }

    const updatedItem = await prisma.item.update({
      where: { id },
      data: { status: 'SOLD' },
      include: {
        seller: { select: { id: true, email: true } },
        buyer: { select: { id: true, email: true } }
      }
    });

    res.json(updatedItem);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res) => {
  try {
    const { title, price, imageUrl, category, description } = req.body;
    const userId = req.user!.userId;
    const collegeId = req.user!.collegeId;

    if (!title || price === undefined) {
      res.status(400).json({ error: 'Title and price are required' });
      return;
    }

    const item = await prisma.item.create({
      data: {
        title,
        description: description || null,
        price: parseFloat(price),
        imageUrl: imageUrl || null,
        category: category || 'OTHER',
        sellerId: userId,
        collegeId: collegeId!
      },
      include: {
        seller: {
          select: { id: true, email: true, name: true }
        },
        buyer: {
          select: { id: true, email: true }
        }
      }
    });

    // Notify other users in the same college
    const otherUsers = await prisma.user.findMany({
      where: {
        collegeId: collegeId!,
        id: { not: userId }
      },
      select: { id: true }
    });

    if (otherUsers.length > 0) {
      const io = req.app.get('io');
      await Promise.all(otherUsers.map(async (u) => {
        await prisma.notification.create({
          data: {
            userId: u.id,
            type: 'NEW_ITEM',
            title: 'New Item Listed!',
            content: `${item.seller.name || item.seller.email} just listed "${item.title}" in ${item.category}`,
            link: `/feed?search=${encodeURIComponent(item.title)}`
          }
        });

        if (io) {
          io.to(`user_${u.id}`).emit('notification', {
            type: 'NEW_ITEM',
            title: 'New Item Listed!',
            content: `New item in ${item.category}: ${item.title}`
          });
        }
      }));
    }

    res.status(201).json(item);
  } catch (error) {
    console.error('Error creating item:', error);
    res.status(500).json({ error: 'Internal server error', details: error instanceof Error ? error.message : String(error) });
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const item = await prisma.item.findUnique({ where: { id } });

    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    if (item.sellerId !== userId) {
      res.status(403).json({ error: 'You can only remove your own items' });
      return;
    }

    await prisma.item.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/book', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const item = await prisma.item.findUnique({ where: { id } });

    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    if (item.sellerId === userId) {
      res.status(400).json({ error: 'You cannot book your own item' });
      return;
    }

    if (item.status !== 'AVAILABLE') {
      res.status(400).json({ error: 'Item is not available for booking' });
      return;
    }

    const updatedItem = await prisma.item.update({
      where: { id },
      data: {
        status: 'BOOKED',
        buyerId: userId
      },
      include: {
        seller: { select: { id: true, email: true } },
        buyer: { select: { id: true, email: true } }
      }
    });

    res.json(updatedItem);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/wishlist', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const item = await prisma.item.findUnique({ where: { id } });
    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    await prisma.item.update({
      where: { id },
      data: {
        wishlistedBy: {
          connect: { id: userId }
        }
      }
    });

    res.json({ message: 'Added to wishlist' });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id/wishlist', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const item = await prisma.item.findUnique({ where: { id } });
    if (!item) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    await prisma.item.update({
      where: { id },
      data: {
        wishlistedBy: {
          disconnect: { id: userId }
        }
      }
    });

    res.json({ message: 'Removed from wishlist' });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
