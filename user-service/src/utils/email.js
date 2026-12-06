const sgMail = require('@sendgrid/mail');
const { config } = require('../config');

const escapeHtml = (value) => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sendEmail = async ({ to, subject, text, html }) => {
    if (!config.SENDGRID_API_KEY) {
        throw new Error('SENDGRID_API_KEY is not configured');
    }
    if (!config.SENDGRID_FROM_EMAIL) {
        throw new Error('SENDGRID_FROM_EMAIL is not configured');
    }

    sgMail.setApiKey(config.SENDGRID_API_KEY);
    await sgMail.send({
        to,
        from: config.SENDGRID_FROM_EMAIL,
        subject,
        text,
        html,
    });
};

const sendOtpEmail = async (email, otp) => {
    if (!email || !otp) {
        throw new TypeError('An email address and OTP are required');
    }

    const expiresInMinutes = Math.ceil(Number(config.OTP_TTL || 300) / 60);
    const subject = 'Your verification code';
    const text = `Your verification code is ${otp}. It expires in ${expiresInMinutes} minute(s). If you did not request this code, you can ignore this email.`;
    const html = `<p>Your verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${escapeHtml(otp)}</p><p>It expires in ${expiresInMinutes} minute(s). If you did not request this code, you can ignore this email.</p>`;

    await sendEmail({ to: email, subject, text, html });
};

const verifyOtpEmail = async (user) => {
    if (!user || !user.email) {
        throw new TypeError('A user with an email address is required');
    }

    const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
    const greeting = name ? `Hello ${name},` : 'Hello,';
    const safeGreeting = escapeHtml(greeting);
    const subject = 'Your email has been verified';
    const text = `${greeting}\n\nYour email address has been verified and your account is ready to use.`;
    const html = `<p>${safeGreeting}</p><p>Your email address has been verified and your account is ready to use.</p>`;

    await sendEmail({ to: user.email, subject, text, html });
};

module.exports = {
    sendOtpEmail,
    verifyOtpEmail,
};