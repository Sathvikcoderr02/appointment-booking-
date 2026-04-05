import { Notification } from '../models/Notification.js';

export async function createNotification(userId, { type = 'general', title, body = '', meta }) {
  return Notification.create({
    userId,
    type,
    title: String(title).slice(0, 120),
    body: String(body).slice(0, 500),
    read: false,
    meta: meta && typeof meta === 'object' ? meta : undefined,
  });
}
