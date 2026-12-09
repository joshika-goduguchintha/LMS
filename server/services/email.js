import nodemailer from 'nodemailer';

let transporter = null;

function getTransporter() {
  if (!transporter && process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_PORT === '465',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export async function sendEmail(to, subject, html) {
  const t = getTransporter();
  if (!t) {
    console.log(`[Email Skipped] To: ${to}, Subject: ${subject}`);
    return null;
  }
  try {
    const info = await t.sendMail({
      from: process.env.SMTP_FROM || 'Library <noreply@library.com>',
      to,
      subject,
      html,
    });
    console.log(`[Email Sent] To: ${to}, MessageId: ${info.messageId}`);
    return info;
  } catch (err) {
    console.error('[Email Error]', err.message);
    return null;
  }
}

export async function sendVerificationOtp(email, otp) {
  return sendEmail(email, 'Your Library System OTP Verification Code', `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 20px;">
        <span style="font-size: 40px;">📚</span>
        <h2 style="color: #1e3a8a; margin: 8px 0 0;">Library Management System</h2>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Institutional Account Verification</p>
      </div>
      <p style="color: #334155; font-size: 15px;">Hello,</p>
      <p style="color: #334155; font-size: 15px; line-height: 1.5;">Please use the following 6-digit One-Time Password (OTP) to complete your verification:</p>
      <div style="background: #f0fdf4; border: 1px dashed #22c55e; border-radius: 8px; padding: 16px; text-align: center; margin: 24px 0;">
        <span style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #15803d; font-family: monospace;">${otp}</span>
      </div>
      <p style="color: #64748b; font-size: 13px; line-height: 1.4;">This code is strictly confidential and valid for <strong>10 minutes</strong>. If you did not request this verification, you can safely ignore this email.</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0 16px;" />
      <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">Automated message from Library Management System • Do not reply directly.</p>
    </div>
  `);
}

export async function sendDueReminder(email, name, bookTitle, dueDate) {
  return sendEmail(email, 'Book Due Reminder', `
    <h2>Due Date Reminder</h2>
    <p>Dear ${name},</p>
    <p>This is a reminder that <strong>${bookTitle}</strong> is due on <strong>${new Date(dueDate).toLocaleDateString()}</strong>.</p>
    <p>Please return or renew the book before the due date to avoid fines.</p>
    <p>— Library Management System</p>
  `);
}

export async function sendOverdueNotice(email, name, bookTitle, daysOverdue, fineAmount) {
  return sendEmail(email, 'Overdue Book Notice', `
    <h2>Overdue Notice</h2>
    <p>Dear ${name},</p>
    <p><strong>${bookTitle}</strong> is <strong>${daysOverdue} days</strong> overdue.</p>
    <p>Current fine: <strong>₹${fineAmount}</strong></p>
    <p>Please return the book as soon as possible.</p>
    <p>— Library Management System</p>
  `);
}

export async function sendReservationReady(email, name, bookTitle) {
  return sendEmail(email, 'Reserved Book Available', `
    <h2>Your Reserved Book is Ready!</h2>
    <p>Dear ${name},</p>
    <p><strong>${bookTitle}</strong> is now available for pickup.</p>
    <p>Please collect it within 48 hours or the reservation will expire.</p>
    <p>— Library Management System</p>
  `);
}
