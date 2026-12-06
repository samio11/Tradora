import nodemailer from "nodemailer";
import config from "../../app/config/index.js";
import { logger } from "../../app/config/logger.js";

const isSmtpConfigured = Boolean(config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASS);

const transporter = isSmtpConfigured
  ? nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_SECURE,
      auth: {
        user: config.SMTP_USER,
        pass: config.SMTP_PASS,
      },
    })
  : null;

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export const sendEmail = async (payload: EmailPayload): Promise<{ sent: boolean; mocked: boolean }> => {
  if (!transporter) {
    logger.info(
      { to: payload.to, subject: payload.subject },
      "SMTP not configured — email logged instead of dispatched"
    );
    return { sent: false, mocked: true };
  }

  try {
    const info = await transporter.sendMail({
      from: config.SMTP_FROM,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    });
    logger.info({ messageId: info.messageId, to: payload.to }, "Email dispatched");
    return { sent: true, mocked: false };
  } catch (err) {
    logger.error({ err, to: payload.to }, "Failed to send email");
    return { sent: false, mocked: false };
  }
};

export const sendVerificationEmail = async (to: string, name: string, url: string) => {
  return sendEmail({
    to,
    subject: "Verify your Tradora account",
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #0F172A;">Verify your email address</h2>
        <p style="color: #475569;">Hello ${name},</p>
        <p style="color: #475569;">Click the button below to verify your email address for Tradora:</p>
        <p style="margin: 24px 0;">
          <a href="${url}" style="background: #2563EB; color: #FFFFFF; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Verify Email
          </a>
        </p>
        <p style="color: #64748B; font-size: 13px;">If you did not create a Tradora account, you can safely ignore this email.</p>
      </div>
    `,
    text: `Hello ${name}, verify your Tradora email here: ${url}`,
  });
};

export const sendResetPasswordEmail = async (to: string, name: string, url: string) => {
  return sendEmail({
    to,
    subject: "Reset your Tradora password",
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #0F172A;">Reset your password</h2>
        <p style="color: #475569;">Hello ${name},</p>
        <p style="color: #475569;">We received a request to reset your Tradora password:</p>
        <p style="margin: 24px 0;">
          <a href="${url}" style="background: #2563EB; color: #FFFFFF; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="color: #64748B; font-size: 13px;">This link will expire shortly. If you didn't request a reset, ignore this email.</p>
      </div>
    `,
    text: `Hello ${name}, reset your Tradora password here: ${url}`,
  });
};

export const sendOrganizationInvitationEmail = async (params: {
  to: string;
  organizationName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
}) => {
  return sendEmail({
    to: params.to,
    subject: `You're invited to join ${params.organizationName} on Tradora`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #0F172A;">Team Invitation — ${params.organizationName}</h2>
        <p style="color: #475569;">${params.inviterName} invited you to join <strong>${params.organizationName}</strong> as <strong>${params.role}</strong>.</p>
        <p style="margin: 24px 0;">
          <a href="${params.inviteUrl}" style="background: #2563EB; color: #FFFFFF; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Accept Invitation
          </a>
        </p>
      </div>
    `,
    text: `${params.inviterName} invited you to join ${params.organizationName} as ${params.role}: ${params.inviteUrl}`,
  });
};
