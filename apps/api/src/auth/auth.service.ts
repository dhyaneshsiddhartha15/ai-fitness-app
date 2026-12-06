import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { createHash, createHmac, randomBytes, randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import { loadEnv } from '../config/env';
import { MailService } from '../mail/mail.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { RefreshToken } from './schemas/refresh-token.schema';
import { RegisterDto, TokenPair } from './dto/auth.dto';

const BCRYPT_ROUNDS = 12;
const RESET_TTL_MS = 30 * 60 * 1000;
/** Used to keep login timing similar when the email does not exist. */
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', 4);

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(RefreshToken.name) private readonly tokens: Model<RefreshToken>,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
  ) {}

  private hashRefresh(raw: string): string {
    return createHmac('sha256', loadEnv().JWT_REFRESH_SECRET).update(raw).digest('hex');
  }

  async register(dto: RegisterDto, userAgent = ''): Promise<TokenPair & { userId: string }> {
    const email = dto.email.toLowerCase().trim();
    if (await this.users.exists({ email })) throw new ConflictException('Email already registered');
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.users.create({
      email,
      passwordHash,
      name: dto.name ?? '',
      language: dto.language ?? 'en',
    });
    const pair = await this.issue(user, randomUUID(), userAgent);
    return { ...pair, userId: String(user._id) };
  }

  async login(emailRaw: string, password: string, userAgent = ''): Promise<TokenPair> {
    const email = emailRaw.toLowerCase().trim();
    const user = await this.users.findOne({ email }).select('+passwordHash');
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedException('Invalid email or password');
    return this.issue(user, randomUUID(), userAgent);
  }

  /** Rotates a refresh token. Reusing an already-rotated token revokes the whole family. */
  async refresh(raw: string, userAgent = ''): Promise<TokenPair> {
    const doc = await this.tokens.findOne({ tokenHash: this.hashRefresh(raw) });
    if (!doc) throw new UnauthorizedException('Invalid refresh token');
    if (doc.revokedAt) {
      await this.tokens.updateMany(
        { family: doc.family, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      throw new UnauthorizedException('Refresh token reuse detected');
    }
    if (doc.expiresAt.getTime() < Date.now())
      throw new UnauthorizedException('Refresh token expired');
    const user = await this.users.findById(doc.userId);
    if (!user) throw new UnauthorizedException('User not found');
    // Atomic revoke so two concurrent refreshes cannot both succeed.
    const res = await this.tokens.updateOne(
      { _id: doc._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    if (res.modifiedCount !== 1) throw new UnauthorizedException('Refresh token already used');
    return this.issue(user, doc.family, userAgent);
  }

  async logout(raw: string): Promise<void> {
    await this.tokens.updateOne(
      { tokenHash: this.hashRefresh(raw), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }

  async changePassword(userId: string, current: string, next: string): Promise<void> {
    const user = await this.users.findById(userId).select('+passwordHash');
    if (!user || !(await bcrypt.compare(current, user.passwordHash)))
      throw new BadRequestException('Current password is incorrect');
    user.passwordHash = await bcrypt.hash(next, BCRYPT_ROUNDS);
    await user.save();
    await this.revokeAll(userId);
  }

  /** Always resolves (no account enumeration). Sends a single-use, 30-minute token. */
  async forgotPassword(emailRaw: string): Promise<void> {
    const email = emailRaw.toLowerCase().trim();
    const user = await this.users.findOne({ email });
    if (!user) return;
    const token = randomBytes(32).toString('hex');
    await this.users.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordResetHash: createHash('sha256').update(token).digest('hex'),
          passwordResetExpires: new Date(Date.now() + RESET_TTL_MS),
        },
      },
    );
    const link = `${loadEnv().APP_RESET_URL}?token=${token}`;
    await this.mail.send({
      to: email,
      subject: 'Reset your FitDream password',
      text: `Use this link (valid for 30 minutes) to reset your password:\n${link}\n\nOr paste this code in the app: ${token}\n\nIf you did not request this, you can ignore this email.`,
    });
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const hash = createHash('sha256').update(token).digest('hex');
    const user = await this.users
      .findOne({ passwordResetHash: hash, passwordResetExpires: { $gt: new Date() } })
      .select('+passwordResetHash +passwordResetExpires');
    if (!user) throw new BadRequestException('Reset link is invalid or has expired');
    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.passwordResetHash = null;
    user.passwordResetExpires = null;
    await user.save();
    await this.revokeAll(String(user._id));
  }

  async revokeAll(userId: string): Promise<void> {
    await this.tokens.updateMany(
      { userId: new Types.ObjectId(userId), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }

  private async issue(user: UserDocument, family: string, userAgent: string): Promise<TokenPair> {
    const env = loadEnv();
    const accessToken = await this.jwt.signAsync(
      { sub: String(user._id), email: user.email, typ: 'access' },
      { secret: env.JWT_ACCESS_SECRET, expiresIn: env.JWT_ACCESS_TTL_SEC },
    );
    const refreshToken = randomBytes(48).toString('base64url');
    await this.tokens.create({
      userId: user._id,
      tokenHash: this.hashRefresh(refreshToken),
      family,
      expiresAt: new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 86_400_000),
      userAgent: userAgent.slice(0, 200),
    });
    return { accessToken, refreshToken, accessExpiresIn: env.JWT_ACCESS_TTL_SEC };
  }
}
