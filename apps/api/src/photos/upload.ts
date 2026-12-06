import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { memoryStorage } from 'multer';
import { sniffFormat } from '../storage/storage.service';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

/** Multer: in-memory, single file, 5 MB, jpeg/png/webp only. */
export const imageUploadOptions: MulterOptions = {
  storage: memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 10 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.includes(file.mimetype))
      return cb(new BadRequestException('Only JPEG, PNG or WebP images are allowed'), false);
    cb(null, true);
  },
};

/** The declared mime type can be spoofed: verify the magic bytes too. */
export function assertImage(file: Express.Multer.File | undefined): Express.Multer.File {
  if (!file) throw new BadRequestException('An image file is required (field "file")');
  if (sniffFormat(file.buffer) === 'unknown')
    throw new BadRequestException('File content is not a valid JPEG, PNG or WebP image');
  return file;
}
