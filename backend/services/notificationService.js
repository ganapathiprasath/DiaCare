const webpush = require('web-push');
const Notification = require('../models/Notification');
const User = require('../models/User');

let vapidConfigured = false;

function initWebPush() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:support@diacare.local';

  if (publicKey && privateKey) {
    try {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      vapidConfigured = true;
    } catch {
      vapidConfigured = false;
    }
  }
}

initWebPush();

function getVapidPublicKey() {
  return process.env.VAPID_PUBLIC_KEY || '';
}

async function createAndDispatchNotification({
  recipientId,
  patientId,
  type,
  title,
  message,
  severity = 'info',
  dedupeKey = null,
  actionUrl = '/dashboard'
}) {
  if (dedupeKey) {
    const existing = await Notification.findOne({ dedupeKey });
    if (existing) {
      return { notification: existing, deduplicated: true };
    }
  }

  const recipient = await User.findById(recipientId);
  if (!recipient) return { notification: null, deduplicated: false };

  let notification;
  try {
    notification = await Notification.create({
      recipientId,
      patientId,
      type,
      title,
      message,
      severity,
      dedupeKey: dedupeKey || undefined,
      deliveryChannel: recipient.notificationPreferences?.webPush ? 'both' : 'in_app',
      pushDelivered: false,
      actionUrl
    });
  } catch (err) {
    if (err.code === 11000 && dedupeKey) {
      const existing = await Notification.findOne({ dedupeKey });
      return { notification: existing, deduplicated: true };
    }
    throw err;
  }

  // Send Web Push when configured and user has subscribed devices
  if (
    vapidConfigured &&
    recipient.notificationPreferences?.webPush !== false &&
    Array.isArray(recipient.pushSubscriptions) &&
    recipient.pushSubscriptions.length > 0
  ) {
    const payload = JSON.stringify({
      title,
      body: message,
      severity,
      url: actionUrl,
      notificationId: notification._id.toString()
    });

    const staleEndpoints = [];
    let anySent = false;

    for (const sub of recipient.pushSubscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys
          },
          payload
        );
        anySent = true;
      } catch (pushErr) {
        if (pushErr?.statusCode === 404 || pushErr?.statusCode === 410) {
          staleEndpoints.push(sub.endpoint);
        }
      }
    }

    if (staleEndpoints.length > 0) {
      await User.updateOne(
        { _id: recipient._id },
        { $pull: { pushSubscriptions: { endpoint: { $in: staleEndpoints } } } }
      );
    }

    if (anySent) {
      notification.pushDelivered = true;
      await notification.save();
    }
  }

  return { notification, deduplicated: false };
}

module.exports = {
  createAndDispatchNotification,
  getVapidPublicKey
};
