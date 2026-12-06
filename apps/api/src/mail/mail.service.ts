import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { Transporter } from 'nodemailer';
import { loadEnv } from '../config/env';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Sends transactional email. The `console` driver (development only, refused in production
 * by env validation) prints the message so password reset works without an SMTP account.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;
  /** Last message sent by the console driver; used by e2e tests. */
  lastMessage: MailMessage | null = null;

  async send(msg: MailMessage): Promise<void> {
    const env = loadEnv();
    if (env.MAIL_DRIVER === 'console') {
      this.lastMessage = msg;
      if (env.NODE_ENV !== 'test') this.logger.log(`[dev-mail] ${msg.subject}\n${msg.text}`);
      return;
    }
    if (!this.transporter) this.transporter = nodemailer.createTransport(env.SMTP_URL);
    await this.transporter.sendMail({ from: env.MAIL_FROM, ...msg });
  }
}
