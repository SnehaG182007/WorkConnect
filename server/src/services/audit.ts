import { type DbClient, insertAndGetId } from '../db/index.js';

export async function createNotification(
  db: DbClient,
  params: {
    userId: number;
    type: string;
    title: string;
    message: string;
    relatedJobId?: number | null;
  }
): Promise<number> {
  return insertAndGetId(
    db,
    `INSERT INTO notifications (user_id, type, title, message, related_job_id)
     VALUES ($1, $2, $3, $4, $5)`,
    [params.userId, params.type, params.title, params.message, params.relatedJobId ?? null]
  );
}

export async function logAudit(
  db: DbClient,
  params: {
    actorId?: number | null;
    action: string;
    entityType: string;
    entityId?: number | null;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  await db.execute(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      params.actorId ?? null,
      params.action,
      params.entityType,
      params.entityId ?? null,
      JSON.stringify(params.details ?? {}),
    ]
  );
}
