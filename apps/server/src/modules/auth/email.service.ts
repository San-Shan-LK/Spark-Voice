import { Injectable } from "@nestjs/common";
import nodemailer from "nodemailer";
import { log } from "../common/logger";

@Injectable()
export class EmailService {
  private readonly resendApiKey = process.env.RESEND_API_KEY ?? "";
  private readonly fromEmail = process.env.AUTH_FROM_EMAIL ?? "no-reply@sparkvoice.local";
  private readonly smtpHost = process.env.SMTP_HOST ?? "";
  private readonly smtpPort = Number(process.env.SMTP_PORT ?? 587);
  private readonly smtpSecure = (process.env.SMTP_SECURE ?? "false") === "true";
  private readonly smtpUser = process.env.SMTP_USER ?? "";
  private readonly smtpPass = process.env.SMTP_PASS ?? "";

  async sendVerificationCode(email: string, code: string): Promise<void> {
    const subject = "SparkVoice 注册验证码";
    const text = `你的验证码是 ${code}，10 分钟内有效。`;

    if (this.resendApiKey) {
      await this.sendViaResend(email, subject, text);
      return;
    }
    if (this.smtpHost) {
      await this.sendViaSmtp(email, subject, text);
      return;
    }
    // 未配置邮件通道时回退到日志，仅供开发环境联调。
    log("warn", "email_fallback_to_log", { email, code, reason: "mailer_not_configured" });
  }

  hasProductionMailerConfig(): boolean {
    return Boolean(this.resendApiKey || this.smtpHost);
  }

  private async sendViaResend(toEmail: string, subject: string, text: string): Promise<void> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.resendApiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: this.fromEmail,
        to: [toEmail],
        subject,
        text
      })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "unknown");
      throw new Error(`RESEND_SEND_FAILED:${detail}`);
    }
  }

  private async sendViaSmtp(toEmail: string, subject: string, text: string): Promise<void> {
    const transporter = nodemailer.createTransport({
      host: this.smtpHost,
      port: this.smtpPort,
      secure: this.smtpSecure,
      auth: this.smtpUser ? { user: this.smtpUser, pass: this.smtpPass } : undefined
    });
    await transporter.sendMail({
      from: this.fromEmail,
      to: toEmail,
      subject,
      text
    });
  }
}
