import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { RequestUser } from '../../common/decorators/auth.decorators';
import { computeDeadlineVn, extendDeadlineVn } from './training-deadline.helper';
import { TrainingService } from './training.module';

interface MockTask {
  id: string;
  level: number;
  orderIndex: number;
  taskType: 'CODE' | 'QA_FILE';
  title: string;
  description: string;
  docsUrl: string;
  isRequired: boolean;
  defaultDurationDays: number;
  rubricJson: Array<{ id: string; label: string }>;
  createdAt: Date;
  updatedAt: Date;
}

interface MockAssignment {
  id: string;
  traineeId: string;
  taskId: string;
  assignedById: string;
  assignedAt: Date;
  durationDays: number;
  dueAt: Date;
  note: string | null;
  updatedAt: Date;
}

interface MockSubmission {
  id: string;
  taskId: string;
  traineeId: string;
  attemptNumber: number;
  mode: 'GITHUB' | 'EXTERNAL_LINK';
  githubUrl: string | null;
  demoUrl: string | null;
  artifactUrl: string | null;
  note: string;
  selfCheckedIds: string[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewerId: string | null;
  reviewerNote: string | null;
  passedRubricIds: string[];
  dueAtSnapshot: Date | null;
  lateMinutes: number;
  submittedAt: Date;
  reviewedAt: Date | null;
}

interface MockUser {
  id: string;
  email: string;
  fullName: string;
  role: 'TRAINEE' | 'MEMBER' | 'TEAM_LEAD' | 'LAB_MANAGER' | 'DEVELOPER';
  status: 'ACTIVE';
  teamName: string;
  trainingLevel: number;
  attendanceRate: number;
}

function createHarness() {
  const users: MockUser[] = [
    {
      id: 'u-an',
      email: 'an@fpt.edu.vn',
      fullName: 'Nguyen Van An',
      role: 'TRAINEE',
      status: 'ACTIVE',
      teamName: 'Ban Dao tao',
      trainingLevel: 1,
      attendanceRate: 95,
    },
    {
      id: 'u-son',
      email: 'son@fpt.edu.vn',
      fullName: 'Dao Son',
      role: 'TEAM_LEAD',
      status: 'ACTIVE',
      teamName: 'Ban Ky thuat',
      trainingLevel: 3,
      attendanceRate: 100,
    },
  ];

  const tasks: MockTask[] = [];
  const assignments: MockAssignment[] = [];
  const submissions: MockSubmission[] = [];
  const notifications: Array<Record<string, unknown>> = [];
  const emittedEvents: Array<{ userIds: string[]; event: string; payload: unknown }> = [];
  const auditLogs: Array<{ actor: string; action: string; target: string; detail: string }> = [];

  let seqId = 1;
  const nextId = (prefix: string) => `${prefix}-${seqId++}`;

  const sortTasks = (list: MockTask[]) =>
    [...list].sort((a, b) => {
      if (a.level !== b.level) return a.level - b.level;
      if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });

  const prismaMock = {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        users.find((u) => u.id === where.id) ?? null,
      findMany: async ({ where }: { where?: { role?: string; status?: string } } = {}) =>
        users.filter((u) => {
          if (where?.role && u.role !== where.role) return false;
          if (where?.status && u.status !== where.status) return false;
          return true;
        }),
    },
    trainingTask: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        tasks.find((t) => t.id === where.id) ?? null,
      findMany: async (args?: { where?: { level?: number }; include?: Record<string, unknown> }) => {
        const filtered = tasks.filter((t) => {
          if (args?.where?.level !== undefined && t.level !== args.where.level) return false;
          return true;
        });
        const sorted = sortTasks(filtered);
        if (!args?.include) return sorted;
        return sorted.map((t) => {
          const subsWhere = (args.include?.submissions as { where?: { traineeId?: string } } | undefined)?.where;
          const assignWhere = (args.include?.assignments as { where?: { traineeId?: string } } | undefined)?.where;
          const taskSubs = submissions
            .filter((s) => s.taskId === t.id && (!subsWhere?.traineeId || s.traineeId === subsWhere.traineeId))
            .sort((a, b) => b.attemptNumber - a.attemptNumber)
            .map((s) => ({
              ...s,
              reviewer: s.reviewerId ? users.find((u) => u.id === s.reviewerId) ?? null : null,
            }));
          const taskAssigns = assignments
            .filter((a) => a.taskId === t.id && (!assignWhere?.traineeId || a.traineeId === assignWhere.traineeId))
            .map((a) => ({
              ...a,
              assignedBy: users.find((u) => u.id === a.assignedById) ?? null,
            }));
          return {
            ...t,
            submissions: taskSubs,
            assignments: taskAssigns,
          };
        });
      },
      create: async ({ data }: { data: Partial<MockTask> }) => {
        const now = new Date();
        const created: MockTask = {
          id: data.id ?? nextId('task'),
          level: data.level ?? 1,
          orderIndex: data.orderIndex ?? 1,
          taskType: data.taskType ?? 'CODE',
          title: data.title ?? 'Untitled',
          description: data.description ?? '',
          docsUrl: data.docsUrl ?? '',
          isRequired: data.isRequired ?? true,
          defaultDurationDays: data.defaultDurationDays ?? 7,
          rubricJson: data.rubricJson ?? [],
          createdAt: now,
          updatedAt: now,
        };
        tasks.push(created);
        return created;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<MockTask> }) => {
        const found = tasks.find((t) => t.id === where.id);
        if (!found) throw new Error('Task not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return found;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = tasks.findIndex((t) => t.id === where.id);
        if (idx === -1) throw new Error('Task not found');
        const [removed] = tasks.splice(idx, 1);
        return removed;
      },
    },
    traineeTaskAssignment: {
      findUnique: async ({
        where,
      }: {
        where: { traineeId_taskId?: { traineeId: string; taskId: string }; id?: string };
      }) => {
        const found = assignments.find((a) => {
          if (where.traineeId_taskId) {
            return a.traineeId === where.traineeId_taskId.traineeId && a.taskId === where.traineeId_taskId.taskId;
          }
          if (where.id) return a.id === where.id;
          return false;
        });
        if (!found) return null;
        return {
          ...found,
          assignedBy: users.find((u) => u.id === found.assignedById) ?? null,
        };
      },
      findMany: async (args?: { where?: { traineeId?: { in: string[] } | string } }) => {
        return assignments
          .filter((a) => {
            if (!args?.where?.traineeId) return true;
            if (typeof args.where.traineeId === 'string') return a.traineeId === args.where.traineeId;
            return args.where.traineeId.in.includes(a.traineeId);
          })
          .map((a) => ({
            ...a,
            assignedBy: users.find((u) => u.id === a.assignedById) ?? null,
          }));
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { traineeId_taskId: { traineeId: string; taskId: string } };
        create: Partial<MockAssignment>;
        update: Partial<MockAssignment>;
      }) => {
        const existing = assignments.find(
          (a) => a.traineeId === where.traineeId_taskId.traineeId && a.taskId === where.traineeId_taskId.taskId,
        );
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return {
            ...existing,
            assignedBy: users.find((u) => u.id === existing.assignedById) ?? null,
          };
        }
        const created: MockAssignment = {
          id: nextId('assign'),
          traineeId: create.traineeId!,
          taskId: create.taskId!,
          assignedById: create.assignedById!,
          assignedAt: create.assignedAt ?? new Date(),
          durationDays: create.durationDays ?? 7,
          dueAt: create.dueAt!,
          note: create.note ?? null,
          updatedAt: new Date(),
        };
        assignments.push(created);
        return {
          ...created,
          assignedBy: users.find((u) => u.id === created.assignedById) ?? null,
        };
      },
    },
    trainingSubmission: {
      count: async ({ where }: { where: { taskId?: string } }) =>
        submissions.filter((s) => (where.taskId ? s.taskId === where.taskId : true)).length,
      findFirst: async ({ where }: { where: { taskId?: string; traineeId?: string } }) => {
        const matches = submissions
          .filter((s) => (!where.taskId || s.taskId === where.taskId) && (!where.traineeId || s.traineeId === where.traineeId))
          .sort((a, b) => b.attemptNumber - a.attemptNumber);
        return matches[0] ?? null;
      },
      findMany: async (args?: { where?: { traineeId?: string | { in: string[] }; taskId?: { in: string[] } } }) => {
        return submissions
          .filter((s) => {
            if (args?.where?.traineeId) {
              if (typeof args.where.traineeId === 'string' && s.traineeId !== args.where.traineeId) return false;
              if (typeof args.where.traineeId === 'object' && !args.where.traineeId.in.includes(s.traineeId)) return false;
            }
            if (args?.where?.taskId && !args.where.taskId.in.includes(s.taskId)) return false;
            return true;
          })
          .sort((a, b) => b.attemptNumber - a.attemptNumber)
          .map((s) => ({
            ...s,
            task: tasks.find((t) => t.id === s.taskId)!,
            trainee: users.find((u) => u.id === s.traineeId)!,
          }));
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const found = submissions.find((s) => s.id === where.id);
        if (!found) return null;
        return {
          ...found,
          task: tasks.find((t) => t.id === found.taskId)!,
          trainee: users.find((u) => u.id === found.traineeId)!,
        };
      },
      create: async ({ data }: { data: Partial<MockSubmission> }) => {
        const created: MockSubmission = {
          id: nextId('sub'),
          taskId: data.taskId!,
          traineeId: data.traineeId!,
          attemptNumber: data.attemptNumber ?? 1,
          mode: data.mode ?? 'GITHUB',
          githubUrl: data.githubUrl ?? null,
          demoUrl: data.demoUrl ?? null,
          artifactUrl: data.artifactUrl ?? null,
          note: data.note ?? '',
          selfCheckedIds: data.selfCheckedIds ?? [],
          status: data.status ?? 'PENDING',
          reviewerId: null,
          reviewerNote: null,
          passedRubricIds: [],
          dueAtSnapshot: data.dueAtSnapshot ?? null,
          lateMinutes: data.lateMinutes ?? 0,
          submittedAt: data.submittedAt ?? new Date(),
          reviewedAt: null,
        };
        submissions.push(created);
        return created;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<MockSubmission> }) => {
        const found = submissions.find((s) => s.id === where.id);
        if (!found) throw new Error('Submission not found');
        Object.assign(found, data);
        return found;
      },
    },
    notification: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = { id: nextId('notif'), createdAt: new Date(), isRead: false, ...data };
        notifications.push(created);
        return created;
      },
    },
  };

  const auditMock = {
    log: async (actor: string, action: string, target: string, detail: string) => {
      auditLogs.push({ actor, action, target, detail });
    },
  };

  const realtimeMock = {
    emitToUsers: (userIds: string[], event: string, payload: unknown) => {
      emittedEvents.push({ userIds, event, payload });
    },
  };

  const service = new TrainingService(prismaMock as never, auditMock as never, realtimeMock as never);

  const traineeUser: RequestUser = {
    id: 'u-an',
    email: 'an@fpt.edu.vn',
    fullName: 'Nguyen Van An',
    role: 'TRAINEE',
    status: 'ACTIVE',
    positions: ['FRONTEND'],
    teamName: 'Ban Dao tao',
    githubUsername: 'an-dev',
    trainingLevel: 1,
    tokenVersion: 0,
  };

  const leaderUser: RequestUser = {
    id: 'u-son',
    email: 'son@fpt.edu.vn',
    fullName: 'Dao Son',
    role: 'TEAM_LEAD',
    status: 'ACTIVE',
    positions: ['FULLSTACK'],
    teamName: 'Ban Ky thuat',
    githubUsername: 'son-lead',
    trainingLevel: 3,
    tokenVersion: 0,
  };

  return {
    service,
    tasks,
    assignments,
    submissions,
    notifications,
    emittedEvents,
    auditLogs,
    traineeUser,
    leaderUser,
  };
}

function makeTask(overrides: Partial<MockTask> & { id: string }): MockTask {
  return {
    level: 1,
    orderIndex: 1,
    taskType: 'CODE',
    title: `Task ${overrides.id}`,
    description: 'Description',
    docsUrl: 'https://docs.example.com',
    isRequired: true,
    defaultDurationDays: 7,
    rubricJson: [{ id: 'r1', label: 'Clean code' }],
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    ...overrides,
  };
}

describe('TrainingService', () => {
  it('blocks submitting Task 2 when prior required Task 1 is not APPROVED (LOCKED_PREVIOUS)', async () => {
    const h = createHarness();
    h.tasks.push(
      makeTask({ id: 'tr-1', orderIndex: 1, isRequired: true }),
      makeTask({ id: 'tr-2', orderIndex: 2, isRequired: true }),
    );
    h.assignments.push({
      id: 'a-2',
      traineeId: 'u-an',
      taskId: 'tr-2',
      assignedById: 'u-son',
      assignedAt: new Date(),
      durationDays: 7,
      dueAt: new Date(Date.now() + 7 * 86400000),
      note: null,
      updatedAt: new Date(),
    });

    await assert.rejects(
      () =>
        h.service.submitTask(h.traineeUser, 'tr-2', {
          mode: 'GITHUB',
          githubUrl: 'https://github.com/org/repo/pull/2',
          note: 'Trying to skip task 1',
          selfCheckedIds: ['r1'],
        }),
      ForbiddenException,
    );
  });

  it('allows submitting Task 2 when prior Task 1 is optional (isRequired: false) and Task 2 is assigned', async () => {
    const h = createHarness();
    h.tasks.push(
      makeTask({ id: 'tr-opt', orderIndex: 1, isRequired: false }),
      makeTask({ id: 'tr-req', orderIndex: 2, isRequired: true }),
    );
    h.assignments.push({
      id: 'a-req',
      traineeId: 'u-an',
      taskId: 'tr-req',
      assignedById: 'u-son',
      assignedAt: new Date(),
      durationDays: 7,
      dueAt: new Date(Date.now() + 7 * 86400000),
      note: null,
      updatedAt: new Date(),
    });

    const result = await h.service.submitTask(h.traineeUser, 'tr-req', {
      mode: 'GITHUB',
      githubUrl: 'https://github.com/org/repo/pull/3',
      note: 'Completed required task after optional task',
      selfCheckedIds: ['r1'],
    });

    assert.equal(result.attemptNumber, 1);
    assert.equal(result.status, 'PENDING');
    assert.equal(result.lateMinutes, 0);
  });

  it('blocks submitting an UNASSIGNED task with zero prior submissions', async () => {
    const h = createHarness();
    h.tasks.push(makeTask({ id: 'tr-1', orderIndex: 1, isRequired: true }));

    await assert.rejects(
      () =>
        h.service.submitTask(h.traineeUser, 'tr-1', {
          mode: 'GITHUB',
          githubUrl: 'https://github.com/org/repo/pull/1',
          note: 'Submitting without assignment',
          selfCheckedIds: ['r1'],
        }),
      BadRequestException,
    );
  });

  it('allows late submission past assignment.dueAt and records positive lateMinutes + dueAtSnapshot', async () => {
    const h = createHarness();
    h.tasks.push(makeTask({ id: 'tr-1', orderIndex: 1, isRequired: true }));
    const pastDueAt = new Date(Date.now() - 95 * 60 * 1000); // 95 minutes ago
    h.assignments.push({
      id: 'a-1',
      traineeId: 'u-an',
      taskId: 'tr-1',
      assignedById: 'u-son',
      assignedAt: new Date(Date.now() - 10 * 86400000),
      durationDays: 7,
      dueAt: pastDueAt,
      note: null,
      updatedAt: new Date(),
    });

    const result = await h.service.submitTask(h.traineeUser, 'tr-1', {
      mode: 'GITHUB',
      githubUrl: 'https://github.com/org/repo/pull/10',
      note: 'Late submission should still be allowed',
      selfCheckedIds: ['r1'],
    });

    assert.equal(result.status, 'PENDING');
    assert.ok(result.lateMinutes >= 95 && result.lateMinutes <= 97);
    assert.equal(h.submissions[0].dueAtSnapshot?.toISOString(), pastDueAt.toISOString());
    assert.equal(h.submissions[0].lateMinutes, result.lateMinutes);
  });

  it('deleteTask throws BadRequestException when submissions > 0, and succeeds when 0', async () => {
    const h = createHarness();
    h.tasks.push(
      makeTask({ id: 'tr-used', orderIndex: 1 }),
      makeTask({ id: 'tr-empty', orderIndex: 2 }),
    );
    h.submissions.push({
      id: 'sub-1',
      taskId: 'tr-used',
      traineeId: 'u-an',
      attemptNumber: 1,
      mode: 'GITHUB',
      githubUrl: 'https://github.com/org/repo/pull/1',
      demoUrl: null,
      artifactUrl: null,
      note: 'Attempt 1',
      selfCheckedIds: [],
      status: 'PENDING',
      reviewerId: null,
      reviewerNote: null,
      passedRubricIds: [],
      dueAtSnapshot: null,
      lateMinutes: 0,
      submittedAt: new Date(),
      reviewedAt: null,
    });

    await assert.rejects(() => h.service.deleteTask(h.leaderUser, 'tr-used'), BadRequestException);
    assert.equal(h.tasks.length, 2);

    const res = await h.service.deleteTask(h.leaderUser, 'tr-empty');
    assert.equal(res.deleted, true);
    assert.equal(h.tasks.length, 1);
  });

  it('reviewSubmission APPROVED + autoAssignNextTask creates next-task assignment using computeDeadlineVn and notifies trainee', async () => {
    const h = createHarness();
    h.tasks.push(
      makeTask({ id: 'tr-1', level: 1, orderIndex: 1, defaultDurationDays: 3 }),
      makeTask({ id: 'tr-2', level: 1, orderIndex: 2, defaultDurationDays: 5 }),
    );
    h.submissions.push({
      id: 'sub-1',
      taskId: 'tr-1',
      traineeId: 'u-an',
      attemptNumber: 1,
      mode: 'GITHUB',
      githubUrl: 'https://github.com/org/repo/pull/1',
      demoUrl: null,
      artifactUrl: null,
      note: 'Done task 1',
      selfCheckedIds: ['r1'],
      status: 'PENDING',
      reviewerId: null,
      reviewerNote: null,
      passedRubricIds: [],
      dueAtSnapshot: null,
      lateMinutes: 0,
      submittedAt: new Date(),
      reviewedAt: null,
    });

    const before = new Date();
    const res = await h.service.reviewSubmission(h.leaderUser, 'sub-1', {
      decision: 'APPROVED',
      reviewerNote: 'Good job!',
      passedRubricIds: ['r1'],
      autoAssignNextTask: true,
      nextTaskDurationDays: 6,
    });

    assert.equal(res.status, 'APPROVED');
    const nextAssignment = h.assignments.find((a) => a.traineeId === 'u-an' && a.taskId === 'tr-2');
    assert.ok(nextAssignment, 'expected next task assignment to be created');
    assert.equal(nextAssignment.durationDays, 6);
    assert.equal(nextAssignment.dueAt.toISOString(), computeDeadlineVn(before, 6).toISOString());
    assert.equal(h.notifications.length, 1);
    assert.equal(h.emittedEvents.length, 1);
    assert.equal(h.emittedEvents[0].event, 'notification:new');
    assert.deepEqual(h.emittedEvents[0].userIds, ['u-an']);
  });

  it('reviewSubmission REJECTED + extendDays shifts assignment.dueAt forward and notifies trainee', async () => {
    const h = createHarness();
    h.tasks.push(makeTask({ id: 'tr-1', level: 1, orderIndex: 1 }));
    const futureDueAt = new Date(Date.now() + 3 * 86400000);
    h.assignments.push({
      id: 'a-1',
      traineeId: 'u-an',
      taskId: 'tr-1',
      assignedById: 'u-son',
      assignedAt: new Date(),
      durationDays: 7,
      dueAt: futureDueAt,
      note: null,
      updatedAt: new Date(),
    });
    h.submissions.push({
      id: 'sub-1',
      taskId: 'tr-1',
      traineeId: 'u-an',
      attemptNumber: 1,
      mode: 'GITHUB',
      githubUrl: 'https://github.com/org/repo/pull/1',
      demoUrl: null,
      artifactUrl: null,
      note: 'Attempt 1',
      selfCheckedIds: ['r1'],
      status: 'PENDING',
      reviewerId: null,
      reviewerNote: null,
      passedRubricIds: [],
      dueAtSnapshot: futureDueAt,
      lateMinutes: 0,
      submittedAt: new Date(),
      reviewedAt: null,
    });

    const expectedExtended = extendDeadlineVn(futureDueAt, 2);
    const res = await h.service.reviewSubmission(h.leaderUser, 'sub-1', {
      decision: 'REJECTED',
      reviewerNote: 'Please fix validation and resubmit',
      passedRubricIds: [],
      extendDays: 2,
    });

    assert.equal(res.status, 'REJECTED');
    assert.equal(h.assignments[0].dueAt.toISOString(), expectedExtended.toISOString());
    assert.equal(h.notifications.length, 1);
    assert.equal(h.emittedEvents.length, 1);
    assert.equal(h.emittedEvents[0].event, 'notification:new');
    assert.deepEqual(h.emittedEvents[0].userIds, ['u-an']);
  });

  it('upsertAssignment persists assignment, creates Notification, and emits realtime notification:new', async () => {
    const h = createHarness();
    h.tasks.push(makeTask({ id: 'tr-1', level: 1, orderIndex: 1, defaultDurationDays: 7 }));

    const assignedAtIso = '2026-12-18T01:00:00+07:00';
    const result = await h.service.upsertAssignment(h.leaderUser, {
      traineeId: 'u-an',
      taskId: 'tr-1',
      durationDays: 7,
      assignedAtIso,
      note: 'Focus on clean architecture',
    });

    assert.equal(result.durationDays, 7);
    assert.equal(result.dueAtIso, new Date('2026-12-26T23:59:59+07:00').toISOString());
    assert.equal(result.dueAtLabel, '26/12/2026 23:59');
    assert.equal(result.note, 'Focus on clean architecture');
    assert.equal(h.notifications.length, 1);
    assert.equal(h.emittedEvents.length, 1);
    assert.equal(h.emittedEvents[0].event, 'notification:new');
    assert.deepEqual(h.emittedEvents[0].userIds, ['u-an']);
  });

  it('resubmission after REJECTED past dueAt with extendDays = 2 records lateMinutes = 0 on Attempt 2', async () => {
    const h = createHarness();
    h.tasks.push(makeTask({ id: 'tr-1', level: 1, orderIndex: 1 }));
    const expiredDueAt = new Date(Date.now() - 2 * 86400000); // 2 days ago
    h.assignments.push({
      id: 'a-1',
      traineeId: 'u-an',
      taskId: 'tr-1',
      assignedById: 'u-son',
      assignedAt: new Date(Date.now() - 10 * 86400000),
      durationDays: 7,
      dueAt: expiredDueAt,
      note: null,
      updatedAt: new Date(),
    });
    // Attempt 1 was submitted on time before expiredDueAt
    h.submissions.push({
      id: 'sub-1',
      taskId: 'tr-1',
      traineeId: 'u-an',
      attemptNumber: 1,
      mode: 'GITHUB',
      githubUrl: 'https://github.com/org/repo/pull/1',
      demoUrl: null,
      artifactUrl: null,
      note: 'Attempt 1 on time',
      selfCheckedIds: ['r1'],
      status: 'PENDING',
      reviewerId: null,
      reviewerNote: null,
      passedRubricIds: [],
      dueAtSnapshot: expiredDueAt,
      lateMinutes: 0,
      submittedAt: new Date(expiredDueAt.getTime() - 3600000),
      reviewedAt: null,
    });

    await h.service.reviewSubmission(h.leaderUser, 'sub-1', {
      decision: 'REJECTED',
      reviewerNote: 'Needs better unit tests and error handling',
      passedRubricIds: [],
      extendDays: 2,
    });

    assert.ok(h.assignments[0].dueAt.getTime() > Date.now(), 'extended deadline should be in the future');

    const attempt2 = await h.service.submitTask(h.traineeUser, 'tr-1', {
      mode: 'GITHUB',
      githubUrl: 'https://github.com/org/repo/pull/2',
      note: 'Fixed all feedback within extended deadline',
      selfCheckedIds: ['r1'],
    });

    assert.equal(attempt2.attemptNumber, 2);
    assert.equal(attempt2.lateMinutes, 0);
  });

  it('supports createTask, updateTask, getStagesAndTasks, listAssignments, and listReviews with sequence & late metadata', async () => {
    const h = createHarness();
    const created1 = await h.service.createTask(h.leaderUser, {
      level: 1,
      taskType: 'CODE',
      title: 'Setup Repo & Lint',
      description: 'Initialize project cleanly',
      docsUrl: 'https://docs.example.com/setup',
      isRequired: true,
      defaultDurationDays: 3,
      rubric: [{ id: 'r1', label: 'Passes lint' }],
    });
    assert.equal(created1.orderIndex, 1);

    const created2 = await h.service.createTask(h.leaderUser, {
      level: 1,
      taskType: 'QA_FILE',
      title: 'Write Test Plan',
      description: 'Create smoke test cases',
      isRequired: true,
      defaultDurationDays: 5,
    });
    assert.equal(created2.orderIndex, 2);

    const updated2 = await h.service.updateTask(h.leaderUser, created2.id, {
      defaultDurationDays: 6,
      title: 'Write QA Test Plan',
    });
    assert.equal(updated2.defaultDurationDays, 6);
    assert.equal(updated2.title, 'Write QA Test Plan');

    await h.service.upsertAssignment(h.leaderUser, {
      traineeId: 'u-an',
      taskId: created1.id,
      customDueAtIso: new Date(Date.now() - 65 * 60 * 1000).toISOString(),
    });

    const stagesBefore = await h.service.getStagesAndTasks(h.traineeUser);
    assert.equal(stagesBefore.length, 2);
    assert.equal(stagesBefore[0].sequenceState, 'ACTIVE');
    assert.ok(stagesBefore[0].assignment);
    assert.equal(stagesBefore[1].sequenceState, 'LOCKED_PREVIOUS');

    await h.service.submitTask(h.traineeUser, created1.id, {
      mode: 'GITHUB',
      githubUrl: 'https://github.com/org/repo/pull/99',
      note: 'Submitted slightly late',
      selfCheckedIds: ['r1'],
    });

    const reviews = await h.service.listReviews();
    assert.equal(reviews.length, 1);
    assert.ok(reviews[0].lateMinutes >= 65);
    assert.ok(reviews[0].dueAtLabel);

    const overview = await h.service.listAssignments();
    assert.equal(overview.length, 1);
    assert.equal(overview[0].traineeId, 'u-an');
    assert.equal(overview[0].tasks[0].sequenceState, 'SUBMITTED_PENDING');
    assert.ok(overview[0].tasks[0].lateMinutes >= 65);
    assert.equal(overview[0].tasks[1].sequenceState, 'LOCKED_PREVIOUS');
  });
});
