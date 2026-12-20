import { Router } from 'express';
import { z } from 'zod';
import { getDb, insertAndGetId } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createNotification, logAudit } from '../services/audit.js';

const router = Router();

const createReviewSchema = z.object({
  jobId: z.coerce.number().int().positive(),
  revieweeId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1, 'Rating must be between 1 and 5.').max(5),
  comment: z.string().trim().max(500).optional().default(''),
});

router.post('/', requireAuth, validateBody(createReviewSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof createReviewSchema>;
    const reviewerId = req.user!.id;

    if (reviewerId === body.revieweeId) {
      res.status(400).json({ error: 'You cannot review yourself.' });
      return;
    }

    const db = getDb();

    const reviewId = await db.transaction(async (tx) => {
      const eligible = await tx.queryOne<{
        id: number;
        job_title: string;
        worker_id: number;
        employer_id: number;
      }>(
        `SELECT a.id, j.title AS job_title, a.worker_id, j.employer_id
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE a.job_id = $1
           AND a.application_status = 'completed'
           AND (
             (a.worker_id = $2 AND j.employer_id = $3) OR
             (j.employer_id = $2 AND a.worker_id = $3)
           )`,
        [body.jobId, reviewerId, body.revieweeId]
      );

      if (!eligible) {
        const err = new Error(
          'Reviews are only allowed for completed jobs in which both users participated.'
        ) as Error & { status?: number };
        err.status = 403;
        throw err;
      }

      const duplicate = await tx.queryOne<{ id: number }>(
        'SELECT id FROM reviews WHERE job_id = $1 AND reviewer_id = $2 AND reviewee_id = $3',
        [body.jobId, reviewerId, body.revieweeId]
      );
      if (duplicate) {
        const err = new Error('You have already submitted a review for this user on this job.') as Error & {
          status?: number;
        };
        err.status = 409;
        throw err;
      }

      const id = await insertAndGetId(
        tx,
        `INSERT INTO reviews (job_id, reviewer_id, reviewee_id, rating, comment)
         VALUES ($1, $2, $3, $4, $5)`,
        [body.jobId, reviewerId, body.revieweeId, body.rating, body.comment]
      );

      const agg = await tx.queryOne<{ avg_rating: number | string; cnt: number | string }>(
        'SELECT AVG(rating) AS avg_rating, COUNT(*) AS cnt FROM reviews WHERE reviewee_id = $1',
        [body.revieweeId]
      );
      const avgRating = Math.round(Number(agg?.avg_rating ?? 0) * 100) / 100;
      const reviewCount = Number(agg?.cnt ?? 0);

      if (body.revieweeId === Number(eligible.worker_id)) {
        await tx.execute(
          'UPDATE worker_profiles SET average_rating = $1, review_count = $2 WHERE user_id = $3',
          [avgRating, reviewCount, body.revieweeId]
        );
      } else {
        await tx.execute(
          'UPDATE employer_profiles SET average_rating = $1, review_count = $2 WHERE user_id = $3',
          [avgRating, reviewCount, body.revieweeId]
        );
      }

      await createNotification(tx, {
        userId: body.revieweeId,
        type: 'new_review',
        title: 'New Rating Received',
        message: `${req.user!.fullName} rated you ${body.rating}/5 for "${eligible.job_title}".`,
        relatedJobId: body.jobId,
      });

      await logAudit(tx, {
        actorId: reviewerId,
        action: 'create_review',
        entityType: 'review',
        entityId: id,
        details: { jobId: body.jobId, revieweeId: body.revieweeId, rating: body.rating },
      });

      return id;
    });

    res.status(201).json({ message: 'Review submitted successfully.', reviewId });
  } catch (err) {
    next(err);
  }
});

router.get('/user/:userId', async (req, res, next) => {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }

    const db = getDb();
    const rows = await db.query<Record<string, unknown>>(
      `SELECT r.id, r.job_id, r.rating, r.comment, r.created_at,
              u.full_name AS reviewer_name, j.title AS job_title
       FROM reviews r
       JOIN users u ON u.id = r.reviewer_id
       JOIN jobs j ON j.id = r.job_id
       WHERE r.reviewee_id = $1
       ORDER BY r.created_at DESC`,
      [userId]
    );

    res.json({
      reviews: rows.map((r) => ({
        id: Number(r.id),
        jobId: Number(r.job_id),
        jobTitle: String(r.job_title),
        reviewerName: String(r.reviewer_name),
        rating: Number(r.rating),
        comment: String(r.comment || ''),
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
