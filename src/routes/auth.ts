import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { signToken } from '../lib/auth';

const router = Router();

router.post('/register', async (req, res) => {
  try {
    const { email, password, name, role, photoUrl } = req.body;
    
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      res.status(400).json({ error: 'Email already in use' });
      return;
    }

    const domain = email.split('@')[1];
    if (!domain) {
      res.status(400).json({ error: 'Invalid email format' });
      return;
    }
    
    let college = await prisma.college.findUnique({ where: { domain } });
    
    // If college doesn't exist, create a placeholder one for this domain
    if (!college) {
      const collegeName = domain.split('.')[0];
      college = await prisma.college.create({
        data: {
          name: collegeName ? collegeName.toUpperCase() : domain.toUpperCase(),
          domain: domain
        }
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: role || 'STUDENT',
        photoUrl,
        collegeId: college.id,
        isVerified: role === 'TEACHER' // Auto-verify teachers for now? Or maybe not.
      }
    });

    const token = signToken({
      userId: user.id,
      collegeId: user.collegeId,
      isVerified: user.isVerified
    });

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.status(201).json({ 
      message: 'User registered successfully', 
      token, 
      user: { 
        id: user.id, 
        email: user.email, 
        role: user.role,
        collegeId: user.collegeId,
        isVerified: user.isVerified
      } 
    });
  } catch (error: any) {
    console.error('Registration error details:', error);
    
    // Handle Prisma errors specifically
    if (error?.name === 'PrismaClientUnknownRequestError' || error?.message?.includes('database disk image is malformed')) {
      res.status(503).json({ 
        error: 'Database service is currently unavailable or corrupted. Please try again later or contact support.',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
      return;
    }
    
    if (error?.code === 'P2002') {
      res.status(400).json({ error: 'A user with this email already exists.' });
      return;
    }

    res.status(500).json({ 
      error: 'An unexpected error occurred during registration. Please try again.',
      details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
    });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await prisma.user.findUnique({ 
      where: { email },
      include: { college: true }
    });
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const token = signToken({
      userId: user.id,
      collegeId: user.collegeId,
      isVerified: user.isVerified
    });

    res.cookie('token', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.json({ 
      message: 'Login successful', 
      token, 
      user: { 
        id: user.id, 
        email: user.email, 
        collegeId: user.collegeId, 
        collegeName: user.college?.name,
        isVerified: user.isVerified 
      } 
    });
  } catch (error: any) {
    console.error('Login error:', error);
    
    // Handle Prisma errors specifically
    if (error?.name === 'PrismaClientUnknownRequestError' || error?.message?.includes('database disk image is malformed')) {
      res.status(503).json({ 
        error: 'Database service is currently unavailable or corrupted. Please try again later or contact support.',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
      return;
    }

    res.status(500).json({ 
      error: 'An unexpected error occurred during login. Please try again.',
      details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
    });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out successfully' });
});

export default router;
