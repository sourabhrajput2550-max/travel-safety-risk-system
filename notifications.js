const nodemailer = require('nodemailer');
const { getDb, save, nextId } = require('../db');

let transporter = null;
if (process.env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
}

async function sendEmail(to, subject, text) {
  if (!transporter) return 'skipped';
  try {
    await transporter.sendMail({ from: process.env.SMTP_FROM, to, subject, text });
    return 'sent';
  } catch (err) {
    console.error('Email failed:', err.message);
    return 'failed';
  }
}

// Notify every user subscribed to this destination/category. Each delivery is recorded.
async function broadcastAlert(alert) {
  const db = getDb();
  const subs = db.subscriptions.filter(
    (s) => s.active && s.destinationId === alert.destinationId && (s.category === 'all' || s.category === alert.category)
  );
  for (const sub of subs) {
    const user = db.users.find((u) => u.id === sub.userId);
    if (!user) continue;
    const subject = `[${alert.severityLabel}] ${alert.category} alert: ${alert.destinationName}`;
    const emailStatus = await sendEmail(user.email, subject, alert.description);
    db.notifications.push({
      id: nextId('notification'),
      alertId: alert.id,
      userId: user.id,
      subject,
      body: alert.description,
      channel: emailStatus === 'sent' ? 'email+in-app' : 'in-app',
      emailStatus,
      read: false,
      status: 'delivered',
      timestamp: new Date().toISOString(),
    });
  }
  save();
  return subs.length;
}

module.exports = { broadcastAlert, sendEmail };
