import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApprovalStatus, Prisma, SubmissionMode, TrainingTaskType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { AuditService } from '../../common/common.module';
import { CurrentUser, RequestUser, RequirePerm } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../database/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.module';
import {
  arePriorRequiredTasksApproved,
  computeDeadlineVn,
  computeLateMinutes,
  extendDeadlineVn,
  formatDateTimeVn,
  formatDateVn,
  resolveTaskSequenceState,
} from './training-deadline.helper';

export class TrainingRubricItemDto {
  @IsString()
  @MinLength(1)
  id!: string;

  @IsString()
  @MinLength(1)
  label!: string;
}

export class CreateTrainingTaskDto {
  @IsInt()
  @Min(1)
  @Max(3)
  level!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  orderIndex?: number;

  @IsEnum(TrainingTaskType)
  taskType!: TrainingTaskType;

  @IsString()
  @MinLength(2)
  title!: string;

  @IsString()
  @MinLength(2)
  description!: string;

  @IsOptional()
  @IsString()
  @Matches(/^$|^https?:\/\/.+/, { message: 'Link tài liệu hướng dẫn phải bắt đầu bằng https://' })
  docsUrl?: string;

  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(180)
  defaultDurationDays?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TrainingRubricItemDto)
  rubric?: TrainingRubricItemDto[];
}

export class UpdateTrainingTaskDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3)
  level?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  orderIndex?: number;

  @IsOptional()
  @IsEnum(TrainingTaskType)
  taskType?: TrainingTaskType;

  @IsOptional()
  @IsString()
  @MinLength(2)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  description?: string;

  @IsOptional()
  @IsString()
  @Matches(/^$|^https?:\/\/.+/, { message: 'Link tài liệu hướng dẫn phải bắt đầu bằng https://' })
  docsUrl?: string;

  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(180)
  defaultDurationDays?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TrainingRubricItemDto)
  rubric?: TrainingRubricItemDto[];
}

export class UpsertAssignmentDto {
  @IsString()
  @MinLength(1)
  traineeId!: string;

  @IsString()
  @MinLength(1)
  taskId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(180)
  durationDays?: number;

  @IsOptional()
  @IsString()
  assignedAtIso?: string;

  @IsOptional()
  @IsString()
  customDueAtIso?: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class SubmitTrainingTaskDto {
  @IsEnum(SubmissionMode)
  mode!: SubmissionMode;

  @IsOptional()
  @IsString()
  @Matches(/^$|^https?:\/\/.+/, { message: 'Link GitHub PR/Repo phải bắt đầu bằng https://' })
  githubUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(/^$|^https?:\/\/.+/, { message: 'Link Demo live phải bắt đầu bằng https://' })
  demoUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(/^$|^https?:\/\/.+/, { message: 'Link tài liệu/ảnh minh chứng phải bắt đầu bằng https://' })
  artifactUrl?: string;

  @IsString()
  @MinLength(2)
  note!: string;

  @IsArray()
  @IsString({ each: true })
  selfCheckedIds!: string[];
}

export class ReviewSubmissionDto {
  @IsEnum(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  reviewerNote?: string;

  @IsArray()
  @IsString({ each: true })
  passedRubricIds!: string[];

  @IsOptional()
  @IsBoolean()
  autoAssignNextTask?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(180)
  nextTaskDurationDays?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(90)
  extendDays?: number;
}

function formatAssignmentInfo(assignment: {
  id: string;
  assignedAt: Date;
  durationDays: number;
  dueAt: Date;
  note: string | null;
  assignedBy?: { fullName: string } | null;
}) {
  return {
    id: assignment.id,
    assignedAt: formatDateVn(assignment.assignedAt),
    assignedAtIso: assignment.assignedAt.toISOString(),
    assignedByName: assignment.assignedBy?.fullName || 'Leader',
    durationDays: assignment.durationDays,
    dueAtIso: assignment.dueAt.toISOString(),
    dueAtLabel: formatDateTimeVn(assignment.dueAt),
    note: assignment.note || undefined,
  };
}

@Injectable()
export class TrainingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly realtime: RealtimeGateway,
  ) {}

  private async notifyTrainee(traineeId: string, title: string, message: string, route: string) {
    const notif = await this.prisma.notification.create({
      data: {
        userId: traineeId,
        title,
        message,
        type: 'EVENT',
        route,
      },
    });

    this.realtime.emitToUsers([traineeId], 'notification:new', {
      id: notif.id,
      title: notif.title,
      message: notif.message,
      type: notif.type,
      createdAt: 'Vừa xong',
      isRead: false,
      route: notif.route || route,
    });
  }

  async getStagesAndTasks(user: RequestUser) {
    const tasks = await this.prisma.trainingTask.findMany({
      orderBy: [{ level: 'asc' }, { orderIndex: 'asc' }, { createdAt: 'asc' }],
      include: {
        submissions: {
          where: { traineeId: user.id },
          include: { reviewer: true },
          orderBy: { attemptNumber: 'desc' },
        },
        assignments: {
          where: { traineeId: user.id },
          include: { assignedBy: true },
        },
      },
    });

    const visibleTasks = tasks.filter((t) => !(user.role === 'TRAINEE' && t.level > user.trainingLevel));
    const tasksByLevel = new Map<number, typeof visibleTasks>();
    const approvedTaskIds = new Set<string>();

    for (const t of visibleTasks) {
      const bucket = tasksByLevel.get(t.level) || [];
      bucket.push(t);
      tasksByLevel.set(t.level, bucket);
      if (t.submissions.some((s) => s.status === 'APPROVED')) {
        approvedTaskIds.add(t.id);
      }
    }

    return visibleTasks.map((t) => {
      const latest = t.submissions[0];
      const assignment = t.assignments[0];
      const levelTasks = tasksByLevel.get(t.level) || [];
      const priorRequiredTasksApproved = arePriorRequiredTasksApproved(levelTasks, t.id, approvedTaskIds);
      const sequenceState = resolveTaskSequenceState({
        taskLevel: t.level,
        traineeLevel: user.trainingLevel,
        userRole: user.role,
        priorRequiredTasksApproved,
        hasAssignment: Boolean(assignment),
        latestSubmissionStatus: latest?.status ?? null,
        hasAnySubmission: t.submissions.length > 0,
      });

      return {
        id: t.id,
        level: t.level as 1 | 2 | 3,
        orderIndex: t.orderIndex,
        defaultDurationDays: t.defaultDurationDays,
        taskType: t.taskType,
        title: t.title,
        description: t.description,
        docsUrl: t.docsUrl,
        isRequired: t.isRequired,
        status: latest ? latest.status : 'NOT_SUBMITTED',
        sequenceState,
        assignment: assignment ? formatAssignmentInfo(assignment) : undefined,
        submissionLink: latest ? latest.githubUrl || latest.artifactUrl || latest.demoUrl || undefined : undefined,
        reviewerNote: latest?.reviewerNote || undefined,
        rubric: (t.rubricJson as Array<{ id: string; label: string }>) || [],
        submissions: t.submissions.map((s) => ({
          id: s.id,
          attemptNumber: s.attemptNumber,
          submittedAt: formatDateTimeVn(s.submittedAt),
          mode: s.mode === 'GITHUB' ? 'GITHUB' : 'FILE_LINK',
          githubUrl: s.githubUrl || undefined,
          demoUrl: s.demoUrl || undefined,
          artifactUrl: s.artifactUrl || undefined,
          note: s.note,
          selfCheckedIds: s.selfCheckedIds,
          status: s.status,
          reviewerName: s.reviewer?.fullName || undefined,
          reviewerNote: s.reviewerNote || undefined,
          passedRubricIds: s.passedRubricIds,
          reviewedAt: s.reviewedAt ? formatDateTimeVn(s.reviewedAt) : undefined,
          dueAtSnapshotIso: s.dueAtSnapshot ? s.dueAtSnapshot.toISOString() : undefined,
          lateMinutes: s.lateMinutes ?? 0,
        })),
      };
    });
  }

  async createTask(actor: RequestUser, dto: CreateTrainingTaskDto) {
    let orderIndex = dto.orderIndex;
    if (orderIndex === undefined) {
      const sameLevelTasks = await this.prisma.trainingTask.findMany({
        where: { level: dto.level },
        orderBy: [{ orderIndex: 'desc' }],
      });
      const maxOrder = sameLevelTasks.reduce((acc, t) => Math.max(acc, t.orderIndex), 0);
      orderIndex = maxOrder + 1;
    }

    const rubric = (dto.rubric || []).map((r, idx) => ({
      id: r.id?.trim() || `rubric-${idx + 1}`,
      label: r.label.trim(),
    }));

    const created = await this.prisma.trainingTask.create({
      data: {
        level: dto.level,
        orderIndex,
        taskType: dto.taskType,
        title: dto.title.trim(),
        description: dto.description.trim(),
        docsUrl: dto.docsUrl?.trim() || '',
        isRequired: dto.isRequired ?? true,
        defaultDurationDays: dto.defaultDurationDays ?? 7,
        rubricJson: rubric as unknown as Prisma.InputJsonValue,
      },
    });

    await this.auditService.log(
      actor.email,
      'TRAINING_TASK_CREATE',
      created.title,
      `Tạo bài tập Bậc ${created.level} (thứ tự ${created.orderIndex}, hạn mặc định ${created.defaultDurationDays} ngày)`,
    );

    return {
      id: created.id,
      level: created.level as 1 | 2 | 3,
      orderIndex: created.orderIndex,
      taskType: created.taskType,
      title: created.title,
      description: created.description,
      docsUrl: created.docsUrl,
      isRequired: created.isRequired,
      defaultDurationDays: created.defaultDurationDays,
      rubric: (created.rubricJson as Array<{ id: string; label: string }>) || [],
    };
  }

  async updateTask(actor: RequestUser, taskId: string, dto: UpdateTrainingTaskDto) {
    const existing = await this.prisma.trainingTask.findUnique({ where: { id: taskId } });
    if (!existing) throw new NotFoundException('Không tìm thấy bài tập Training.');

    const data: Prisma.TrainingTaskUpdateInput = {};
    if (dto.level !== undefined) data.level = dto.level;
    if (dto.orderIndex !== undefined) data.orderIndex = dto.orderIndex;
    if (dto.taskType !== undefined) data.taskType = dto.taskType;
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.description !== undefined) data.description = dto.description.trim();
    if (dto.docsUrl !== undefined) data.docsUrl = dto.docsUrl.trim();
    if (dto.isRequired !== undefined) data.isRequired = dto.isRequired;
    if (dto.defaultDurationDays !== undefined) data.defaultDurationDays = dto.defaultDurationDays;
    if (dto.rubric !== undefined) {
      const normalized = dto.rubric.map((r, idx) => ({
        id: r.id?.trim() || `rubric-${idx + 1}`,
        label: r.label.trim(),
      }));
      data.rubricJson = normalized as unknown as Prisma.InputJsonValue;
    }

    const updated = await this.prisma.trainingTask.update({
      where: { id: taskId },
      data,
    });

    await this.auditService.log(
      actor.email,
      'TRAINING_TASK_UPDATE',
      updated.title,
      `Cập nhật bài tập Bậc ${updated.level} (thứ tự ${updated.orderIndex})`,
    );

    return {
      id: updated.id,
      level: updated.level as 1 | 2 | 3,
      orderIndex: updated.orderIndex,
      taskType: updated.taskType,
      title: updated.title,
      description: updated.description,
      docsUrl: updated.docsUrl,
      isRequired: updated.isRequired,
      defaultDurationDays: updated.defaultDurationDays,
      rubric: (updated.rubricJson as Array<{ id: string; label: string }>) || [],
    };
  }

  async deleteTask(actor: RequestUser, taskId: string) {
    const existing = await this.prisma.trainingTask.findUnique({ where: { id: taskId } });
    if (!existing) throw new NotFoundException('Không tìm thấy bài tập Training.');

    const submissionCount = await this.prisma.trainingSubmission.count({ where: { taskId } });
    if (submissionCount > 0) {
      throw new BadRequestException(
        'Không thể xóa bài tập đã có bài nộp của thực tập sinh để bảo toàn lịch sử chấm bài.',
      );
    }

    await this.prisma.trainingTask.delete({ where: { id: taskId } });
    await this.auditService.log(
      actor.email,
      'TRAINING_TASK_DELETE',
      existing.title,
      `Xóa bài tập Bậc ${existing.level}`,
    );

    return { deleted: true, id: taskId };
  }

  async listAssignments() {
    const [trainees, tasks] = await Promise.all([
      this.prisma.user.findMany({
        where: { role: 'TRAINEE', status: 'ACTIVE' },
        orderBy: [{ trainingLevel: 'asc' }, { fullName: 'asc' }],
      }),
      this.prisma.trainingTask.findMany({
        orderBy: [{ level: 'asc' }, { orderIndex: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);

    if (trainees.length === 0) return [];
    const traineeIds = trainees.map((u) => u.id);

    const [assignments, submissions] = await Promise.all([
      this.prisma.traineeTaskAssignment.findMany({
        where: { traineeId: { in: traineeIds } },
        include: { assignedBy: true },
      }),
      this.prisma.trainingSubmission.findMany({
        where: { traineeId: { in: traineeIds } },
        orderBy: { attemptNumber: 'desc' },
      }),
    ]);

    const tasksByLevel = new Map<number, typeof tasks>();
    for (const t of tasks) {
      const bucket = tasksByLevel.get(t.level) || [];
      bucket.push(t);
      tasksByLevel.set(t.level, bucket);
    }

    const assignmentMap = new Map<string, (typeof assignments)[number]>();
    for (const a of assignments) {
      assignmentMap.set(`${a.traineeId}:${a.taskId}`, a);
    }

    const subsByTraineeTask = new Map<string, typeof submissions>();
    for (const s of submissions) {
      const key = `${s.traineeId}:${s.taskId}`;
      const list = subsByTraineeTask.get(key) || [];
      list.push(s);
      subsByTraineeTask.set(key, list);
    }

    return trainees.map((trainee) => {
      const approvedTaskIds = new Set<string>();
      for (const t of tasks) {
        const taskSubs = subsByTraineeTask.get(`${trainee.id}:${t.id}`) || [];
        if (taskSubs.some((s) => s.status === 'APPROVED')) {
          approvedTaskIds.add(t.id);
        }
      }

      const taskRows = tasks.map((task) => {
        const key = `${trainee.id}:${task.id}`;
        const assignment = assignmentMap.get(key);
        const taskSubs = subsByTraineeTask.get(key) || [];
        const latest = taskSubs[0];
        const levelTasks = tasksByLevel.get(task.level) || [];
        const priorRequiredTasksApproved = arePriorRequiredTasksApproved(levelTasks, task.id, approvedTaskIds);

        const sequenceState = resolveTaskSequenceState({
          taskLevel: task.level,
          traineeLevel: trainee.trainingLevel,
          userRole: trainee.role,
          priorRequiredTasksApproved,
          hasAssignment: Boolean(assignment),
          latestSubmissionStatus: latest?.status ?? null,
          hasAnySubmission: taskSubs.length > 0,
        });

        return {
          taskId: task.id,
          level: task.level as 1 | 2 | 3,
          orderIndex: task.orderIndex,
          title: task.title,
          isRequired: task.isRequired,
          defaultDurationDays: task.defaultDurationDays,
          sequenceState,
          assignment: assignment ? formatAssignmentInfo(assignment) : undefined,
          latestSubmissionStatus: latest ? latest.status : undefined,
          lateMinutes: latest ? latest.lateMinutes ?? 0 : 0,
        };
      });

      const normalizedLevel =
        trainee.trainingLevel === 1 || trainee.trainingLevel === 2 || trainee.trainingLevel === 3
          ? trainee.trainingLevel
          : 1;

      return {
        traineeId: trainee.id,
        fullName: trainee.fullName,
        email: trainee.email,
        teamName: trainee.teamName,
        trainingLevel: normalizedLevel as 1 | 2 | 3,
        tasks: taskRows,
      };
    });
  }

  async upsertAssignment(actor: RequestUser, dto: UpsertAssignmentDto) {
    const [trainee, task] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: dto.traineeId } }),
      this.prisma.trainingTask.findUnique({ where: { id: dto.taskId } }),
    ]);
    if (!trainee) throw new NotFoundException('Không tìm thấy thực tập sinh.');
    if (!task) throw new NotFoundException('Không tìm thấy bài tập Training.');

    const assignedAt = dto.assignedAtIso?.trim() ? new Date(dto.assignedAtIso) : new Date();
    if (Number.isNaN(assignedAt.getTime())) {
      throw new BadRequestException('Ngày giao bài không hợp lệ.');
    }

    const durationDays = dto.durationDays ?? task.defaultDurationDays ?? 7;
    let dueAt: Date;
    if (dto.customDueAtIso?.trim()) {
      dueAt = new Date(dto.customDueAtIso);
      if (Number.isNaN(dueAt.getTime())) {
        throw new BadRequestException('Mốc hạn nộp tùy chỉnh không hợp lệ.');
      }
    } else {
      dueAt = computeDeadlineVn(assignedAt, durationDays);
    }

    const existing = await this.prisma.traineeTaskAssignment.findUnique({
      where: { traineeId_taskId: { traineeId: trainee.id, taskId: task.id } },
    });

    const saved = await this.prisma.traineeTaskAssignment.upsert({
      where: { traineeId_taskId: { traineeId: trainee.id, taskId: task.id } },
      create: {
        traineeId: trainee.id,
        taskId: task.id,
        assignedById: actor.id,
        assignedAt,
        durationDays,
        dueAt,
        note: dto.note?.trim() || null,
      },
      update: {
        assignedById: actor.id,
        assignedAt,
        durationDays,
        dueAt,
        note: dto.note !== undefined ? dto.note.trim() || null : existing?.note ?? null,
      },
      include: { assignedBy: true },
    });

    const dueLabel = formatDateTimeVn(saved.dueAt);
    const notifTitle = existing
      ? 'Cập nhật hạn nộp bài tập Training'
      : 'Bạn vừa được giao bài tập Training mới';
    const noteSuffix = saved.note ? ` · Ghi chú: ${saved.note}` : '';
    const notifMessage = `"${task.title}" (Bậc ${task.level}) — Hạn chót: ${dueLabel}${noteSuffix}`;

    await this.notifyTrainee(trainee.id, notifTitle, notifMessage, `/training/lv${task.level}`);

    await this.auditService.log(
      actor.email,
      'TRAINING_ASSIGN',
      trainee.email,
      `${existing ? 'Cập nhật hạn' : 'Giao bài'} "${task.title}" — hạn ${dueLabel}`,
    );

    return formatAssignmentInfo(saved);
  }

  async submitTask(user: RequestUser, taskId: string, dto: SubmitTrainingTaskDto) {
    const task = await this.prisma.trainingTask.findUnique({ where: { id: taskId } });
    if (!task) throw new NotFoundException('Không tìm thấy bài tập Training.');

    if (user.role === 'TRAINEE') {
      if (task.level > user.trainingLevel) {
        throw new ForbiddenException(`Bạn chưa được mở khóa Training Bậc ${task.level}.`);
      }

      const levelTasks = await this.prisma.trainingTask.findMany({
        where: { level: task.level },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
      });
      const levelTaskIds = levelTasks.map((t) => t.id);
      const levelSubs = await this.prisma.trainingSubmission.findMany({
        where: { traineeId: user.id, taskId: { in: levelTaskIds } },
      });
      const approvedTaskIds = new Set(
        levelSubs.filter((s) => s.status === 'APPROVED').map((s) => s.taskId),
      );
      if (!arePriorRequiredTasksApproved(levelTasks, task.id, approvedTaskIds)) {
        throw new ForbiddenException(
          'Bạn cần hoàn thành và được duyệt các bài tập bắt buộc trước đó trong cùng Bậc trước khi nộp bài này.',
        );
      }
    }

    const [assignment, lastAttempt] = await Promise.all([
      this.prisma.traineeTaskAssignment.findUnique({
        where: { traineeId_taskId: { traineeId: user.id, taskId } },
      }),
      this.prisma.trainingSubmission.findFirst({
        where: { taskId, traineeId: user.id },
        orderBy: { attemptNumber: 'desc' },
      }),
    ]);

    if (user.role === 'TRAINEE' && !assignment && !lastAttempt) {
      throw new BadRequestException('Bài tập này chưa được Leader giao đề và đặt hạn nộp.');
    }

    if (dto.mode === 'GITHUB' && !dto.githubUrl?.trim()) {
      throw new BadRequestException('Vui lòng dán link GitHub PR hoặc Repository hợp lệ.');
    }
    if (dto.mode === 'EXTERNAL_LINK' && !dto.artifactUrl?.trim()) {
      throw new BadRequestException('Vui lòng dán link tài liệu hoặc ảnh minh chứng ngoài (Google Drive / Figma / Loom).');
    }

    const nextAttempt = (lastAttempt?.attemptNumber || 0) + 1;
    const submittedAt = new Date();
    const dueAtSnapshot = assignment?.dueAt ?? null;
    const lateMinutes = computeLateMinutes(submittedAt, dueAtSnapshot);

    const sub = await this.prisma.trainingSubmission.create({
      data: {
        taskId,
        traineeId: user.id,
        attemptNumber: nextAttempt,
        mode: dto.mode,
        githubUrl: dto.githubUrl?.trim() || null,
        demoUrl: dto.demoUrl?.trim() || null,
        artifactUrl: dto.artifactUrl?.trim() || null,
        note: dto.note.trim(),
        selfCheckedIds: dto.selfCheckedIds || [],
        status: 'PENDING',
        dueAtSnapshot,
        lateMinutes,
        submittedAt,
      },
    });

    const lateDetail = lateMinutes > 0 ? ` (nộp muộn ${lateMinutes} phút)` : ' (đúng hạn)';
    await this.auditService.log(
      user.email,
      'TRAINING_SUBMIT',
      task.title,
      `Nộp bài lần ${nextAttempt}${lateDetail}`,
    );

    return {
      id: sub.id,
      attemptNumber: sub.attemptNumber,
      status: sub.status,
      submittedAt: formatDateTimeVn(sub.submittedAt),
      lateMinutes: sub.lateMinutes,
      dueAtSnapshotIso: sub.dueAtSnapshot ? sub.dueAtSnapshot.toISOString() : undefined,
    };
  }

  async listReviews() {
    const subs = await this.prisma.trainingSubmission.findMany({
      include: { task: true, trainee: true },
      orderBy: { submittedAt: 'desc' },
    });

    const traineeIds = Array.from(new Set(subs.map((s) => s.traineeId)));
    const assignments =
      traineeIds.length > 0
        ? await this.prisma.traineeTaskAssignment.findMany({
            where: { traineeId: { in: traineeIds } },
          })
        : [];
    const assignmentByKey = new Map(assignments.map((a) => [`${a.traineeId}:${a.taskId}`, a]));

    return subs.map((s) => {
      const effectiveDueAt = s.dueAtSnapshot ?? assignmentByKey.get(`${s.traineeId}:${s.taskId}`)?.dueAt ?? null;
      return {
        id: s.id,
        taskId: s.taskId,
        traineeId: s.traineeId,
        traineeName: s.trainee.fullName,
        traineeEmail: s.trainee.email,
        taskTitle: s.task.title,
        level: s.task.level as 1 | 2 | 3,
        mode: s.mode === 'GITHUB' ? 'GITHUB' : 'FILE_LINK',
        submissionLink: s.githubUrl || s.artifactUrl || s.demoUrl || '',
        demoUrl: s.demoUrl || undefined,
        note: s.note,
        rubric: (s.task.rubricJson as Array<{ id: string; label: string }>) || [],
        passedRubricIds: s.passedRubricIds,
        reviewerNote: s.reviewerNote || undefined,
        attemptNumber: s.attemptNumber,
        submittedAt: formatDateTimeVn(s.submittedAt),
        status: s.status,
        attendancePercent: s.trainee.attendanceRate,
        completedRequiredPercent: 100,
        lateMinutes: s.lateMinutes ?? 0,
        dueAtLabel: effectiveDueAt ? formatDateTimeVn(effectiveDueAt) : undefined,
        dueAtSnapshotIso: effectiveDueAt ? effectiveDueAt.toISOString() : undefined,
      };
    });
  }

  async reviewSubmission(actor: RequestUser, subId: string, dto: ReviewSubmissionDto) {
    const sub = await this.prisma.trainingSubmission.findUnique({
      where: { id: subId },
      include: { trainee: true, task: true },
    });
    if (!sub) throw new NotFoundException('Không tìm thấy bài nộp cần chấm.');
    if (sub.traineeId === actor.id) {
      throw new ForbiddenException('Vi phạm luật 4 mắt: Bạn không thể tự chấm bài nộp của chính mình.');
    }
    if (dto.decision === 'REJECTED' && (!dto.reviewerNote || dto.reviewerNote.trim().length < 5)) {
      throw new BadRequestException('Vui lòng nhập nhận xét cụ thể khi yêu cầu học viên sửa lại.');
    }

    const updated = await this.prisma.trainingSubmission.update({
      where: { id: subId },
      data: {
        status: dto.decision as ApprovalStatus,
        reviewerId: actor.id,
        reviewerNote: dto.reviewerNote?.trim() || null,
        passedRubricIds: dto.passedRubricIds || [],
        reviewedAt: new Date(),
      },
    });

    let autoAssignedNextTaskId: string | undefined;
    let extendedDueAtIso: string | undefined;

    if (dto.decision === 'APPROVED' && dto.autoAssignNextTask) {
      const levelTasks = await this.prisma.trainingTask.findMany({
        where: { level: sub.task.level },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
      });
      const currentIdx = levelTasks.findIndex((t) => t.id === sub.taskId);
      const nextTask = currentIdx >= 0 ? levelTasks[currentIdx + 1] : undefined;

      if (nextTask) {
        const now = new Date();
        const durationDays = dto.nextTaskDurationDays ?? nextTask.defaultDurationDays ?? 7;
        const dueAt = computeDeadlineVn(now, durationDays);

        await this.prisma.traineeTaskAssignment.upsert({
          where: { traineeId_taskId: { traineeId: sub.traineeId, taskId: nextTask.id } },
          create: {
            traineeId: sub.traineeId,
            taskId: nextTask.id,
            assignedById: actor.id,
            assignedAt: now,
            durationDays,
            dueAt,
            note: `Tự động giao sau khi đạt "${sub.task.title}"`,
          },
          update: {
            assignedById: actor.id,
            assignedAt: now,
            durationDays,
            dueAt,
            note: `Tự động giao sau khi đạt "${sub.task.title}"`,
          },
        });

        autoAssignedNextTaskId = nextTask.id;
        await this.notifyTrainee(
          sub.traineeId,
          'Đạt bài Training & mở bài tiếp theo!',
          `Bạn đã đạt "${sub.task.title}". Bài tiếp theo "${nextTask.title}" đã được giao — hạn chót: ${formatDateTimeVn(dueAt)}.`,
          `/training/lv${nextTask.level}`,
        );
      }
    }

    if (dto.decision === 'REJECTED' && dto.extendDays && dto.extendDays > 0) {
      const existingAssignment = await this.prisma.traineeTaskAssignment.findUnique({
        where: { traineeId_taskId: { traineeId: sub.traineeId, taskId: sub.taskId } },
      });
      const now = new Date();
      const newDueAt = extendDeadlineVn(existingAssignment?.dueAt, dto.extendDays, now);
      const newDurationDays = existingAssignment
        ? existingAssignment.durationDays + dto.extendDays
        : dto.extendDays;

      await this.prisma.traineeTaskAssignment.upsert({
        where: { traineeId_taskId: { traineeId: sub.traineeId, taskId: sub.taskId } },
        create: {
          traineeId: sub.traineeId,
          taskId: sub.taskId,
          assignedById: actor.id,
          assignedAt: now,
          durationDays: newDurationDays,
          dueAt: newDueAt,
          note: `Gia hạn thêm ${dto.extendDays} ngày khi yêu cầu sửa lại`,
        },
        update: {
          assignedById: actor.id,
          durationDays: newDurationDays,
          dueAt: newDueAt,
        },
      });

      extendedDueAtIso = newDueAt.toISOString();
      await this.notifyTrainee(
        sub.traineeId,
        'Bài Training cần sửa lại (đã gia hạn)',
        `"${sub.task.title}" cần bổ sung và đã được gia hạn thêm ${dto.extendDays} ngày — hạn mới: ${formatDateTimeVn(newDueAt)}.`,
        `/training/lv${sub.task.level}`,
      );
    }

    await this.auditService.log(
      actor.email,
      'TRAINING_REVIEW',
      sub.trainee.email,
      `${dto.decision} "${sub.task.title}" (Lần ${sub.attemptNumber})`,
    );

    return {
      id: updated.id,
      status: updated.status,
      ...(autoAssignedNextTaskId ? { autoAssignedNextTaskId } : {}),
      ...(extendedDueAtIso ? { extendedDueAtIso } : {}),
    };
  }

  async advanceStage(actor: RequestUser, traineeId: string) {
    const target = await this.prisma.user.findUnique({ where: { id: traineeId } });
    if (!target) throw new NotFoundException('Không tìm thấy thực tập sinh.');
    const nextLv = Math.min(3, target.trainingLevel + 1);
    const updated = await this.prisma.user.update({
      where: { id: traineeId },
      data: { trainingLevel: nextLv },
    });
    await this.auditService.log(actor.email, 'TRAINING_UNLOCK', target.email, `Duyệt mở khóa Training Bậc ${nextLv}`);
    return { id: updated.id, trainingLevel: updated.trainingLevel };
  }

  async promoteToMember(actor: RequestUser, traineeId: string) {
    const trainee = await this.prisma.user.findUnique({ where: { id: traineeId } });
    if (!trainee) throw new NotFoundException('Không tìm thấy thực tập sinh.');
    if (trainee.trainingLevel < 3) {
      throw new BadRequestException('Cần hoàn thành và được duyệt tới Training Bậc 3 trước khi lên Thành viên chính thức.');
    }

    const updated = await this.prisma.user.update({
      where: { id: traineeId },
      data: {
        role: 'MEMBER',
        teamName: trainee.teamName === 'Ban Đào tạo' ? 'Ban Kỹ thuật' : trainee.teamName,
      },
    });

    await this.prisma.achievement.create({
      data: {
        userId: trainee.id,
        title: 'Tốt nghiệp Training nhập môn',
        category: 'TRAINING',
        detail: 'Hoàn thành xuất sắc Bậc 1–3 và được Chủ nhiệm xưởng duyệt lên Thành viên chính thức.',
        grantedById: actor.id,
      },
    });

    await this.prisma.notification.create({
      data: {
        userId: trainee.id,
        title: 'Chúc mừng bạn đã lên Thành viên chính thức!',
        message: 'Tài khoản của bạn đã mở khóa mục Dự án và Kiểm thử (Tester).',
        type: 'EVENT',
        route: '/projects',
      },
    });

    this.realtime.emitToUsers([trainee.id], 'notification:new', {
      id: `n-promo-${Date.now()}`,
      title: 'Chúc mừng bạn đã lên Thành viên chính thức!',
      message: 'Tài khoản của bạn đã mở khóa mục Dự án và Kiểm thử (Tester).',
      type: 'EVENT',
      createdAt: 'Vừa xong',
      isRead: false,
      route: '/projects',
    });

    await this.auditService.log(actor.email, 'PROMOTE_MEMBER', trainee.email, 'Duyệt tốt nghiệp đào tạo & lên vai trò Thành viên');
    return { id: updated.id, role: updated.role };
  }
}

@Controller('training')
export class TrainingController {
  constructor(private readonly trainingService: TrainingService) {}

  @Get('stages')
  getStages(@CurrentUser() user: RequestUser) {
    return this.trainingService.getStagesAndTasks(user);
  }

  @RequirePerm('training.task.review')
  @Post('tasks')
  createTask(@CurrentUser() user: RequestUser, @Body() dto: CreateTrainingTaskDto) {
    return this.trainingService.createTask(user, dto);
  }

  @RequirePerm('training.task.review')
  @Patch('tasks/:taskId')
  updateTask(
    @CurrentUser() user: RequestUser,
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTrainingTaskDto,
  ) {
    return this.trainingService.updateTask(user, taskId, dto);
  }

  @RequirePerm('training.task.review')
  @Delete('tasks/:taskId')
  deleteTask(@CurrentUser() user: RequestUser, @Param('taskId') taskId: string) {
    return this.trainingService.deleteTask(user, taskId);
  }

  @RequirePerm('training.task.review')
  @Get('assignments')
  listAssignments() {
    return this.trainingService.listAssignments();
  }

  @RequirePerm('training.task.review')
  @Put('assignments')
  upsertAssignment(@CurrentUser() user: RequestUser, @Body() dto: UpsertAssignmentDto) {
    return this.trainingService.upsertAssignment(user, dto);
  }

  @RequirePerm('training.task.submit')
  @Post('tasks/:taskId/submit')
  submitTask(
    @CurrentUser() user: RequestUser,
    @Param('taskId') taskId: string,
    @Body() dto: SubmitTrainingTaskDto,
  ) {
    return this.trainingService.submitTask(user, taskId, dto);
  }

  @RequirePerm('training.task.review')
  @Get('reviews')
  listReviews() {
    return this.trainingService.listReviews();
  }

  @RequirePerm('training.task.review')
  @Patch('reviews/:subId')
  reviewSubmission(
    @CurrentUser() user: RequestUser,
    @Param('subId') subId: string,
    @Body() dto: ReviewSubmissionDto,
  ) {
    return this.trainingService.reviewSubmission(user, subId, dto);
  }

  @RequirePerm('training.level.approve')
  @Post('trainees/:userId/advance-stage')
  advanceStage(@CurrentUser() user: RequestUser, @Param('userId') userId: string) {
    return this.trainingService.advanceStage(user, userId);
  }

  @RequirePerm('training.level.approve')
  @Post('trainees/:userId/promote-member')
  promoteMember(@CurrentUser() user: RequestUser, @Param('userId') userId: string) {
    return this.trainingService.promoteToMember(user, userId);
  }
}

@Module({
  controllers: [TrainingController],
  providers: [TrainingService],
  exports: [TrainingService],
})
export class TrainingModule {}
