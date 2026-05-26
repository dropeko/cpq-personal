import jwt from 'jsonwebtoken';
import User from '../models/userModel.js';
import bcrypt from 'bcrypt';
import 'dotenv/config';
import nodemailer from 'nodemailer';

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.office365.com';
const SMTP_PORT = process.env.SMTP_PORT || 587;
const EMAIL_DOMAIN = process.env.EMAIL_DOMAIN || 'isqbrasil.com.br';
const REFERENCE_EMAIL = process.env.REFERENCE_EMAIL || null;

export async function createToken(userId) {
  const expiresIn = process.env.JWT_EXPIRES_IN || '8h';
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn });
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export async function checkUserExists(email) {
  const user = await User.findOne({ email });
  return user;
}

export async function checkPassword(password, hashedPassword) {
  return bcrypt.compare(password, hashedPassword);
}

export async function checkEmailDomain(email) {
  const domain = email.split('@')[1];
  return domain === EMAIL_DOMAIN;
}

function createTransporter() {
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function sendConfirmationEmail(email, code) {
  const transporter = createTransporter();

  let text = `O seu código de confirmação é: ${code}`;
  if (REFERENCE_EMAIL) {
    email = REFERENCE_EMAIL;
    text = `O código de confirmação do email ${email} é: ${code}`;
  }

  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to: email,
    subject: 'Confirmação de e-mail',
    text: text,
  });
}

export async function sendResetEmail(email, resetToken) {
  const transporter = createTransporter();

  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to: email,
    subject: 'Redefinição de Senha',
    text: `Para redefinir sua senha, clique no link a seguir: ${resetToken}`,
  });
}

export function resolveFrontendAppUrl(req, pathname = '/') {
  const configuredBase = String(process.env.FRONTEND_PUBLIC_URL || process.env.FRONTEND_URL || '').trim();
  const fallbackBase = req ? `${req.protocol}://${req.get('host')}` : '';
  const rawBase = configuredBase || fallbackBase;

  if (!rawBase) {
    return pathname;
  }

  const normalizedBase = rawBase.replace(/\/+$/, '');
  const normalizedPath = String(pathname || '/');
  const safePath = normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`;

  try {
    return new URL(safePath, `${normalizedBase}/`).toString();
  } catch (_) {
    return `${normalizedBase}${safePath}`;
  }
}
