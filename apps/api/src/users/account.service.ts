import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { USER_OWNED_MODELS } from '../database/models.module';
import { Photo } from '../photos/schemas/photo.schema';
import { StorageService } from '../storage/storage.service';
import { User } from './schemas/user.schema';

/** Fields that must never leave the server, even in a user's own export. */
const SECRET_FIELDS = ['passwordHash', 'passwordResetHash', 'passwordResetExpires', 'tokenHash'];

@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    @InjectConnection() private readonly conn: Connection,
    private readonly storage: StorageService,
  ) {}

  /** Full JSON export of everything stored about the user (photo metadata, not image bytes). */
  async exportData(userId: string): Promise<Record<string, unknown>> {
    const uid = new Types.ObjectId(userId);
    const user = await this.conn.model(User.name).findById(uid).lean();
    const out: Record<string, unknown> = {
      exportedAt: new Date().toISOString(),
      format: 'fitdream-export-v1',
      user: strip(user),
    };
    for (const name of USER_OWNED_MODELS) {
      if (name === 'RefreshToken') continue;
      const docs = await this.conn.model(name).find({ userId: uid }).lean();
      out[collectionKey(name)] = docs.map(strip);
    }
    return out;
  }

  /**
   * Deletes every Cloudinary asset (by public_id, authenticated, invalidate) and then every
   * MongoDB document of the user across all collections. Storage goes first: if it fails the
   * account stays intact and the user can retry, so no orphaned private photos remain.
   */
  async deleteAccount(
    userId: string,
  ): Promise<{ deletedPhotos: number; deletedDocuments: number }> {
    const uid = new Types.ObjectId(userId);
    const photos = await this.conn
      .model<Photo>(Photo.name)
      .find({ userId: uid })
      .select('publicId')
      .lean();
    try {
      await this.storage.deleteMany(photos.map((p) => p.publicId));
    } catch {
      this.logger.error('Photo deletion failed during account deletion');
      throw new BadGatewayException(
        'Could not delete your photos right now. Nothing was deleted; please retry.',
      );
    }
    let deletedDocuments = 0;
    for (const name of USER_OWNED_MODELS) {
      const res = await this.conn.model(name).deleteMany({ userId: uid });
      deletedDocuments += res.deletedCount;
    }
    const res = await this.conn.model(User.name).deleteOne({ _id: uid });
    deletedDocuments += res.deletedCount;
    return { deletedPhotos: photos.length, deletedDocuments };
  }
}

function strip(doc: unknown): unknown {
  if (!doc || typeof doc !== 'object') return doc;
  const copy: Record<string, unknown> = { ...(doc as Record<string, unknown>) };
  for (const f of SECRET_FIELDS) delete copy[f];
  delete copy.__v;
  return copy;
}

function collectionKey(modelName: string): string {
  return modelName.charAt(0).toLowerCase() + modelName.slice(1) + 's';
}
