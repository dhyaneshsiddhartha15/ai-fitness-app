import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import { hasCloudinary, loadEnv } from '../config/env';

export interface StoredImage {
  publicId: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
}

export const SIGNED_URL_TTL_SEC = 600;
const LOCAL_ROOT = path.resolve(process.cwd(), '.uploads');

/**
 * Private image storage.
 * - Cloudinary driver: uploads with type "authenticated", serves time-limited signed
 *   download URLs, destroys with invalidate.
 * - Local driver (development only, when Cloudinary keys are empty): stores files under
 *   ./.uploads and serves them through an HMAC-signed, expiring API URL.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  readonly driver: 'cloudinary' | 'local';

  constructor() {
    const env = loadEnv();
    this.driver = hasCloudinary(env) ? 'cloudinary' : 'local';
    if (this.driver === 'cloudinary') {
      cloudinary.config({
        cloud_name: env.CLOUDINARY_CLOUD_NAME,
        api_key: env.CLOUDINARY_API_KEY,
        api_secret: env.CLOUDINARY_API_SECRET,
        secure: true,
      });
    } else if (env.NODE_ENV !== 'test') {
      this.logger.warn(
        'Cloudinary keys not set: using LOCAL dev storage (./.uploads). Not for production.',
      );
    }
  }

  async upload(buffer: Buffer, folder: string): Promise<StoredImage> {
    if (this.driver === 'cloudinary') return this.uploadCloudinary(buffer, folder);
    const id = `${folder}/${randomUUID()}`;
    const file = path.join(LOCAL_ROOT, `${id}.img`);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, buffer);
    return { publicId: id, format: sniffFormat(buffer), bytes: buffer.length, width: 0, height: 0 };
  }

  private uploadCloudinary(buffer: Buffer, folder: string): Promise<StoredImage> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { type: 'authenticated', resource_type: 'image', folder, overwrite: false },
        (err, res?: UploadApiResponse) => {
          if (err || !res) return reject(err ?? new Error('Upload failed'));
          resolve({
            publicId: res.public_id,
            format: res.format,
            bytes: res.bytes,
            width: res.width,
            height: res.height,
          });
        },
      );
      stream.end(buffer);
    });
  }

  /** Short-lived URL (~10 min). Caller MUST have verified ownership. */
  signedUrl(publicId: string, format: string): { url: string; expiresAt: number } {
    const expiresAt = Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SEC;
    if (this.driver === 'cloudinary') {
      const url = cloudinary.utils.private_download_url(publicId, format, {
        type: 'authenticated',
        resource_type: 'image',
        expires_at: expiresAt,
      });
      return { url, expiresAt };
    }
    const payload = Buffer.from(JSON.stringify({ p: publicId, e: expiresAt })).toString(
      'base64url',
    );
    const sig = this.localSig(payload);
    return { url: `${loadEnv().PUBLIC_API_URL}/api/v1/photos/local/${payload}.${sig}`, expiresAt };
  }

  /** Validates a local signed token and returns the file bytes. */
  async readLocal(token: string): Promise<Buffer> {
    const [payload, sig] = token.split('.');
    if (!payload || !sig) throw new NotFoundException();
    const expected = Buffer.from(this.localSig(payload));
    const given = Buffer.from(sig);
    if (expected.length !== given.length || !timingSafeEqual(expected, given))
      throw new NotFoundException();
    const { p, e } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
      p: string;
      e: number;
    };
    if (e < Date.now() / 1000) throw new NotFoundException();
    const file = path.resolve(LOCAL_ROOT, `${p}.img`);
    if (!file.startsWith(LOCAL_ROOT)) throw new NotFoundException();
    try {
      return await fs.readFile(file);
    } catch {
      throw new NotFoundException();
    }
  }

  /** Reads the original bytes (for sending to the AI as base64). */
  async read(publicId: string, format: string): Promise<Buffer> {
    if (this.driver === 'local') return fs.readFile(path.join(LOCAL_ROOT, `${publicId}.img`));
    const { url } = this.signedUrl(publicId, format);
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new NotFoundException('Image not available');
    return Buffer.from(await res.arrayBuffer());
  }

  /** Deletes images by public_id (batches of 100) with CDN invalidation. */
  async deleteMany(publicIds: string[]): Promise<void> {
    if (publicIds.length === 0) return;
    if (this.driver === 'local') {
      await Promise.all(
        publicIds.map((id) => fs.rm(path.join(LOCAL_ROOT, `${id}.img`), { force: true })),
      );
      return;
    }
    for (let i = 0; i < publicIds.length; i += 100) {
      await cloudinary.api.delete_resources(publicIds.slice(i, i + 100), {
        type: 'authenticated',
        resource_type: 'image',
        invalidate: true,
      });
    }
  }

  private localSig(payload: string): string {
    return createHmac('sha256', loadEnv().JWT_ACCESS_SECRET)
      .update(`img:${payload}`)
      .digest('base64url');
  }
}

export function sniffFormat(buf: Buffer): string {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return 'png';
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString() === 'RIFF' &&
    buf.subarray(8, 12).toString() === 'WEBP'
  )
    return 'webp';
  return 'unknown';
}

export function mediaTypeFor(format: string): 'image/jpeg' | 'image/png' | 'image/webp' {
  if (format === 'png') return 'image/png';
  if (format === 'webp') return 'image/webp';
  return 'image/jpeg';
}
