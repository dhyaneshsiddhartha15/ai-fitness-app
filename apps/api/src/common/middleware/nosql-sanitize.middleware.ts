import { BadRequestException, Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/** Returns the first forbidden key path found, or null. Forbidden: keys starting with `$` or containing `.`. */
export function findForbiddenKey(value: unknown, path = '', depth = 0): string | null {
  if (depth > 20) return path || '(too deep)';
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findForbiddenKey(value[i], `${path}[${i}]`, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const p = path ? `${path}.${key}` : key;
      if (key.startsWith('$') || key.includes('.')) return p;
      const hit = findForbiddenKey(child, p, depth + 1);
      if (hit) return hit;
    }
  }
  return null;
}

/** Rejects requests carrying MongoDB operator-injection shaped keys in body, query or params. */
@Injectable()
export class NoSqlSanitizeMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    for (const part of [req.body, req.query, req.params] as unknown[]) {
      const hit = findForbiddenKey(part);
      if (hit) throw new BadRequestException(`Forbidden key in request: ${hit}`);
    }
    next();
  }
}
