const express = require('express');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { getVapidPublicKey } = require('../services/notificationService');
const { processRemindersTick } = require('../services/reminderScheduler');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const notifications = await Notification.find({ recipientId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50);
    const unreadCount = await Notification.countDocuments({
      recipientId: req.user._id,
      read: false
    });

    return res.json({ notifications, unreadCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

router.put('/read-all', requireAuth, async (req, res) => {
  await Notification.updateMany(
    { recipientId: req.user._id, read: false },
    { $set: { read: true, readAt: new Date() } }
  );
  return res.json({ message: 'All notifications marked as read.' });
});

router.put('/:id/read', requireAuth, async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipientId: req.user._id },
    { $set: { read: true, readAt: new Date() } },
    { new: true }
  );
  if (!notification) return res.status(404).json({ error: 'Notification not found.' });
  return res.json({ notification });
});

router.get('/vapid-public-key', requireAuth, (req, res) => {
  return res.json({ publicKey: getVapidPublicKey() });
});

router.post('/push-subscribe', requireAuth, async (req, res) => {
  try {
    const sub = req.body?.subscription;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return res.status(400).json({ error: 'Invalid Web Push subscription payload.' });
    }

    await User.updateOne(
      { _id: req.user._id },
      { $pull: { pushSubscriptions: { endpoint: sub.endpoint } } }
    );
    await User.updateOne(
      { _id: req.user._id },
      {
        $push: {
          pushSubscriptions: {
            endpoint: sub.endpoint,
            keys: sub.keys,
            userAgent: req.headers['user-agent'] || ''
          }
        }
      }
    );

    return res.status(201).json({ message: 'Push notifications enabled for this browser.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to store push subscription.' });
  }
});

router.post('/push-unsubscribe', requireAuth, async (req, res) => {
  const endpoint = req.body?.endpoint;
  if (endpoint) {
    await User.updateOne(
      { _id: req.user._id },
      { $pull: { pushSubscriptions: { endpoint } } }
    );
  }
  return res.json({ message: 'Push subscription removed.' });
});

// Trigger reminder check on demand (helpful for manual sync or testing)
router.post('/sync-reminders', requireAuth, async (req, res) => {
  try {
    await processRemindersTick(new Date());
    const unreadCount = await Notification.countDocuments({
      recipientId: req.user._id,
      read: false
    });
    return res.json({ message: 'Reminders synchronized.', unreadCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to synchronize reminders.' });
  }
});

module.exports = router;
