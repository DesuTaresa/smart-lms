import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export interface AuditInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId || null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId || null,
        ipAddress: input.ipAddress || null,
        details: (input.details || {}) as Prisma.InputJsonValue
      }
    });
  } catch (err) {
    console.error('Audit log error:', err);
  }
}
