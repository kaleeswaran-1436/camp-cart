import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../../src/lib/auth';

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}

export function basicAuthMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = req.cookies?.token || req.headers.authorization?.split(' ')[1];

  if (!token) {
    res.status(401).json({ error: 'Unauthorized: No token provided' });
    return;
  }

  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
    return;
  }
}

export function tenantMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = req.cookies?.token || req.headers.authorization?.split(' ')[1];

  if (!token) {
    res.status(401).json({ error: 'Unauthorized: No token provided' });
    return;
  }

  try {
    const decoded = verifyToken(token);
    req.user = decoded;

    // Strict tenant isolation check
    if (!decoded.collegeId) {
      res.status(403).json({ error: 'Forbidden: User is not associated with a college' });
      return;
    }
    
    if (!decoded.isVerified) {
      res.status(403).json({ error: 'Forbidden: User is not verified' });
      return;
    }

    next();
  } catch (error) {
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
    return;
  }
}
