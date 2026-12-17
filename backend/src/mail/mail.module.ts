import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('SMTP_HOST');
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASS');
    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port: Number(this.config.get<string>('SMTP_PORT') || 587),
        secure: false,
        auth: { user, pass },
      });
    }
  }

  async sendSelectiveAlert(recipients: string[], subject: string, htmlBody: string): Promise<boolean> {
    if (recipients.length === 0) return false;
    if (!this.transporter) {
      this.logger.log(
        `[SMTP_SKIPPED_DEV] Chưa cấu hình SMTP_HOST/USER/PASS. Sẽ gửi "${subject}" tới ${recipients.length} email khi lên server.`,
      );
      return false;
    }

    try {
      const from = this.config.get<string>('SMTP_FROM') || 'PolyFactory P407 <no-reply@polyfactory.fpt.edu.vn>';
      await this.transporter.sendMail({
        from,
        bcc: recipients,
        subject: `[PolyFactory P407] ${subject}`,
        html: htmlBody,
      });
      return true;
    } catch (err) {
      this.logger.warn(`Gửi email SMTP thất bại: ${(err as Error).message}`);
      return false;
    }
  }
}

@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
