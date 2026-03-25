import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { basicAuthMiddleware, AuthenticatedRequest } from '../../prisma/middleware/tenant';
import levenshtein from 'fast-levenshtein';
import { signToken } from '../lib/auth';

const router = Router();

router.post('/', basicAuthMiddleware, async (req: AuthenticatedRequest, res) => {
  try {
    const { extractedText } = req.body;
    const userId = req.user!.userId;

    if (!extractedText) {
      res.status(400).json({ error: 'Extracted text is required for verification' });
      return;
    }

    console.log('Extracted College Name:', extractedText);

    if (extractedText === 'UNKNOWN') {
      res.status(400).json({ error: 'Could not verify college from ID card.' });
      return;
    }

    // Fetch all colleges to run fuzzy matching against
    const colleges = await prisma.college.findMany();
    
    let bestMatch = null;
    let lowestDistance = Infinity;

    // Run Levenshtein distance fuzzy-match against the College table
    for (const college of colleges) {
      // Check if the exact name is in the text first (fast path)
      if (extractedText.toLowerCase().includes(college.name.toLowerCase()) || college.name.toLowerCase().includes(extractedText.toLowerCase())) {
        bestMatch = college;
        break;
      }

      // Otherwise, check words for fuzzy matching
      const words = extractedText.split(/\s+/);
      for (const word of words) {
        // Simple heuristic: compare word to college name parts
        const collegeWords = college.name.split(/\s+/);
        for (const cWord of collegeWords) {
          const distance = levenshtein.get(word.toLowerCase(), cWord.toLowerCase());
          if (distance < lowestDistance && distance <= 2) { // Threshold of 2 typos
            lowestDistance = distance;
            bestMatch = college;
          }
        }
      }
    }

    // If no match is found, let's create the college dynamically
    if (!bestMatch) {
      // Generate a domain name based on the college name
      const domain = extractedText.toLowerCase().replace(/[^a-z0-9]/g, '') + '.edu';
      
      bestMatch = await prisma.college.create({
        data: {
          name: extractedText,
          domain: domain,
        }
      });
    }

    // Update the User's collegeId and isVerified status
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        collegeId: bestMatch.id,
        isVerified: true,
      }
    });

    // Issue a new token with the updated payload
    const token = signToken({
      userId: updatedUser.id,
      collegeId: updatedUser.collegeId,
      isVerified: updatedUser.isVerified
    });

    res.cookie('token', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.json({ 
      message: 'Verification successful', 
      college: bestMatch.name,
      user: {
        id: updatedUser.id,
        isVerified: updatedUser.isVerified,
        collegeId: updatedUser.collegeId,
        collegeName: bestMatch.name
      }
    });

  } catch (error: any) {
    console.error('Verification error:', error);
    res.status(500).json({ error: 'Internal server error during verification: ' + error.message });
  }
});

export default router;
