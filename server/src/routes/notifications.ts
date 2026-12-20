import { Router } from 'express';
import { getDb, toBool } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT id, type, title, message, related_job_id, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [req.user!.id]
    );

    const notifications = rows.map((r) => ({
      id: Number(r.id),
      type: String(r.type),
      title: String(r.title),
      message: String(r.message),
      relatedJobId: r.related_job_id !== null ? Number(r.related_job_id) : null,
      isRead: toBool(r.is_read),
      createdAt: String(r.created_at),
    }));

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    await db.execute('UPDATE notifications SET is_read = $1 WHERE user_id = $2', [true, req.user!.id]);
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }

    const db = getDb();
    const result = await db.execute(
      'UPDATE notifications SET is_read = $1 WHERE id = $2 AND user_id = $3',
      [true, id, req.user!.id]
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
});

export default router;
