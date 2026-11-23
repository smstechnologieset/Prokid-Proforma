import nodemailer from "nodemailer";
import type { SettingsMap } from "./settings";

export function smtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transporter: nodemailer.Transporter | null = null;

function getTransport() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 465),
      secure: String(process.env.SMTP_SECURE ?? "true") === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export function renderTemplate(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? "");
}

export function appUrl(path = "") {
  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

export async function sendMail(options: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  attachments?: { filename: string; content: Buffer; contentType?: string }[];
}) {
  if (!smtpConfigured()) {
    throw new Error(
      "Email is not configured yet. Add SMTP_HOST, SMTP_USER and SMTP_PASS to the server environment, or download the PDF and send it manually.",
    );
  }

  const fromAddress = process.env.SMTP_USER as string;
  const company = "ProKidTek Computer Technology";

  return getTransport().sendMail({
    from: `"${company}" <${fromAddress}>`,
    to: options.to,
    replyTo: options.replyTo,
    subject: options.subject,
    text: options.text,
    attachments: options.attachments,
  });
}

export function inviteEmail(input: {
  name: string;
  company: string;
  inviteUrl: string;
  settings: SettingsMap;
}) {
  const sender = input.settings["company.name"] || "ProKidTek Computer Technology";
  return {
    subject: `Your ${sender} client portal invite`,
    text: [
      `Dear ${input.name},`,
      "",
      `${input.company} has invited you to the ${sender} client portal, where you can view the proformas issued to your organisation and download them as PDF.`,
      "",
      `Set your password here: ${input.inviteUrl}`,
      "",
      "This link expires in 14 days.",
      "",
      `Best Regards,`,
      input.settings["company.signatureName"] || "",
      input.settings["company.signatureTitle"] || "",
      sender,
    ].join("\n"),
  };
}
