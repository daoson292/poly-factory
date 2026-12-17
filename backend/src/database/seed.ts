import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function computeDeadlineVn(assignedAt: Date, durationDays: number): Date {
  const vnDate = new Date(assignedAt.getTime() + VN_OFFSET_MS);
  const dueUtcMs =
    Date.UTC(
      vnDate.getUTCFullYear(),
      vnDate.getUTCMonth(),
      vnDate.getUTCDate() + 1 + Math.max(1, Math.floor(durationDays)),
      23,
      59,
      59,
      0,
    ) - VN_OFFSET_MS;
  return new Date(dueUtcMs);
}

function daysAgo(days: number, hoursOffset = 0): Date {
  return new Date(Date.now() - (days * 24 + hoursOffset) * 60 * 60 * 1000);
}

export const ROLE_ORDER: UserRole[] = ['TRAINEE', 'MEMBER', 'TEAM_LEAD', 'LAB_MANAGER', 'DEVELOPER'];

export const DEFAULT_ROLE_PERMS: Record<UserRole, string[]> = {
  TRAINEE: [
    'member.view',
    'room.status.view',
    'schedule.view',
    'schedule.register',
    'attendance.qr.scan',
    'ticket.create',
    'training.task.submit',
  ],
  MEMBER: [
    'project.view.private',
    'project.apply',
    'testing.run.execute',
    'testing.bug.report',
    'testing.bug.verify',
  ],
  TEAM_LEAD: [
    'member.create',
    'room.status.update',
    'schedule.assign',
    'attendance.qr.create',
    'attendance.qr.delegate',
    'attendance.manual.override',
    'ticket.review',
    'training.task.review',
    'project.create',
  ],
  LAB_MANAGER: [
    'member.status.manage',
    'training.level.approve',
    'project.complete',
    'reward.grant',
  ],
  DEVELOPER: ['system.config.manage'],
};

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log('Database already seeded. Skipping duplicate seed.');
    return;
  }

  console.log('Seeding PolyFactory v2 clean PostgreSQL database...');

  // 1. Seed PolyPerms matrix
  const permRows: { role: UserRole; nodeId: string }[] = [];
  for (const role of ROLE_ORDER) {
    for (const nodeId of DEFAULT_ROLE_PERMS[role]) {
      permRows.push({ role, nodeId });
    }
  }
  await prisma.rolePermission.createMany({ data: permRows, skipDuplicates: true });

  // 2. Seed Users
  const son = await prisma.user.create({
    data: {
      id: 'u-son',
      email: 'sondaopk@fpt.edu.vn',
      fullName: 'Đào Duy Sơn',
      role: 'TEAM_LEAD',
      status: 'ACTIVE',
      positions: ['FULLSTACK', 'BACKEND'],
      teamName: 'Ban Backend',
      githubUsername: 'sondao-fpt',
      trainingLevel: 2,
      streakWeeks: 5,
      attendanceRate: 87.5,
      isAvailable: true,
      emailAlertEnabled: true,
    },
  });

  const thao = await prisma.user.create({
    data: {
      id: 'u-thao',
      email: 'thaontp@fpt.edu.vn',
      fullName: 'Nguyễn Thị Phương Thảo',
      role: 'MEMBER',
      status: 'ACTIVE',
      positions: ['QA_QC', 'UI_UX'],
      teamName: 'Ban QA / Kiểm thử',
      githubUsername: 'thaontp-qa',
      trainingLevel: 3,
      streakWeeks: 7,
      attendanceRate: 94.0,
      isAvailable: false,
      emailAlertEnabled: true,
    },
  });

  const long = await prisma.user.create({
    data: {
      id: 'u-long',
      email: 'longlh@fpt.edu.vn',
      fullName: 'Lê Hoàng Long',
      role: 'TEAM_LEAD',
      status: 'ACTIVE',
      positions: ['FRONTEND', 'UI_UX'],
      teamName: 'Ban Frontend',
      githubUsername: 'longlh-dev',
      trainingLevel: 3,
      streakWeeks: 6,
      attendanceRate: 91.2,
      isAvailable: true,
      emailAlertEnabled: true,
    },
  });

  const tam = await prisma.user.create({
    data: {
      id: 'u-tam',
      email: 'tamtm@fpt.edu.vn',
      fullName: 'Trần Minh Tâm',
      role: 'MEMBER',
      status: 'ACTIVE',
      positions: ['BACKEND', 'DEVOPS'],
      teamName: 'Ban Backend',
      githubUsername: 'tamtm-ops',
      trainingLevel: 3,
      streakWeeks: 4,
      attendanceRate: 82.0,
      isAvailable: false,
      emailAlertEnabled: true,
    },
  });

  const minh = await prisma.user.create({
    data: {
      id: 'u-minh',
      email: 'minhhg@fpt.edu.vn',
      fullName: 'Hoàng Gia Minh',
      role: 'MEMBER',
      status: 'ACTIVE',
      positions: ['QA_QC'],
      teamName: 'Ban QA / Kiểm thử',
      githubUsername: 'minhhg-qa',
      trainingLevel: 3,
      streakWeeks: 5,
      attendanceRate: 88.0,
      isAvailable: true,
      emailAlertEnabled: true,
    },
  });

  const an = await prisma.user.create({
    data: {
      id: 'u-an',
      email: 'antv@fpt.edu.vn',
      fullName: 'Trần Văn An',
      role: 'TRAINEE',
      status: 'ACTIVE',
      positions: ['FRONTEND'],
      teamName: 'Ban Đào tạo',
      githubUsername: 'antv-fpt',
      trainingLevel: 1,
      streakWeeks: 2,
      attendanceRate: 76.5,
      isAvailable: true,
      emailAlertEnabled: true,
    },
  });

  const huy = await prisma.user.create({
    data: {
      id: 'u-huy',
      email: 'huyvq@fpt.edu.vn',
      fullName: 'Vũ Quốc Huy',
      role: 'LAB_MANAGER',
      status: 'ACTIVE',
      positions: ['FULLSTACK', 'DEVOPS'],
      teamName: 'Ban Chủ nhiệm',
      githubUsername: 'huyvq-lab',
      trainingLevel: 3,
      streakWeeks: 10,
      attendanceRate: 98.0,
      isAvailable: true,
      emailAlertEnabled: true,
    },
  });

  await prisma.user.create({
    data: {
      id: 'u-dev',
      email: 'dev@fpt.edu.vn',
      fullName: 'Kỹ sư Vận hành',
      role: 'DEVELOPER',
      status: 'ACTIVE',
      positions: ['FULLSTACK', 'DEVOPS'],
      teamName: 'Ban Hạ tầng',
      githubUsername: 'polyfactory-ops',
      trainingLevel: 3,
      streakWeeks: 8,
      attendanceRate: 95.0,
      isAvailable: false,
      emailAlertEnabled: true,
    },
  });

  await prisma.user.create({
    data: {
      id: 'u-pending',
      email: 'tanbinh@fpt.edu.vn',
      fullName: 'Tân binh P407',
      role: 'TRAINEE',
      status: 'PENDING_ACTIVATION',
      positions: ['FRONTEND'],
      teamName: 'Ban Đào tạo',
      trainingLevel: 1,
      streakWeeks: 0,
      attendanceRate: 100,
      isAvailable: true,
    },
  });

  // 3. Seed Achievements
  await prisma.achievement.createMany({
    data: [
      {
        id: 'ach-son-1',
        userId: son.id,
        title: 'Hoàn thành dự án Zalo Mini App điểm danh P407',
        category: 'PROJECT',
        projectCode: 'ZALO-QR',
        detail: 'Phụ trách Backend API xác thực QR động & kiểm tra tọa độ GPS.',
      },
      {
        id: 'ach-son-2',
        userId: son.id,
        title: 'Trưởng ca điều hành tiêu biểu tháng 10',
        category: 'LEADERSHIP',
        detail: 'Điều phối trực ca ổn định, hỗ trợ 3 thực tập sinh hoàn thành nhập môn.',
      },
      {
        id: 'ach-son-3',
        userId: son.id,
        title: 'Tốt nghiệp Training nhập môn',
        category: 'TRAINING',
        detail: 'Hoàn thành đầy đủ lộ trình Training xưởng P407.',
      },
      {
        id: 'ach-thao-1',
        userId: thao.id,
        title: 'Tester nòng cốt dự án Cổng vận hành PolyFactory',
        category: 'TESTING',
        projectCode: 'PF-PORTAL',
        detail: 'Lập 18 Test Case hồi quy và phát hiện sớm 9 lỗi nghiêm trọng trước release.',
      },
      {
        id: 'ach-long-1',
        userId: long.id,
        title: 'Trưởng nhóm dự án Zalo Mini App điểm danh P407',
        category: 'PROJECT',
        projectCode: 'ZALO-QR',
        detail: 'Điều phối Frontend Lead và bảo vệ thành công Cổng nghiệm thu 100%.',
      },
      {
        id: 'ach-minh-1',
        userId: minh.id,
        title: 'Kiểm thử luồng GPS & QR đa thiết bị',
        category: 'TESTING',
        projectCode: 'ZALO-QR',
        detail: 'Xác minh độ ổn định camera QR và GPS trên 12 dòng máy iOS/Android.',
      },
    ],
  });

  // 4. Seed Room State P407
  await prisma.roomState.create({
    data: {
      roomCode: 'P407',
      status: 'OPEN',
      note: 'Xưởng P407 mở cửa trực bình thường. Đủ 6 ca trực mỗi ngày.',
      updatedById: long.id,
    },
  });

  // 5. Seed Workshop Broadcasts & Notifications
  const bc1 = await prisma.workshopBroadcast.create({
    data: {
      id: 'bc-1',
      kind: 'EVENT',
      title: 'Họp tổng kết Sprint & Demo sản phẩm tuần 11',
      content: 'Các nhóm dự án chuẩn bị sẵn link Demo live và báo cáo tồn đọng trước 14:00. Tham gia trực tiếp tại xưởng hoặc qua Google Meet.',
      audienceType: 'ALL',
      eventTimeOrDue: 'Thứ Bảy, 14:00 – 15:30',
      location: 'Phòng P407',
      sendEmail: false,
      createdById: long.id,
    },
  });

  const bc2 = await prisma.workshopBroadcast.create({
    data: {
      id: 'bc-2',
      kind: 'TASK',
      title: 'Kiểm tra & dọn dẹp ổ cắm, thiết bị bàn Test trước ca tối',
      content: 'Nhờ Sơn và Phương Thảo kiểm tra lại 2 máy test Android và dán nhãn dây mạng bàn số 3 để ca chiều không bị nhầm.',
      audienceType: 'USERS',
      targetUserIds: [son.id, thao.id],
      eventTimeOrDue: 'Trước 17:00 hôm nay',
      location: 'Phòng P407 · Khu thiết bị QA',
      sendEmail: true,
      createdById: huy.id,
    },
  });

  const bc3 = await prisma.workshopBroadcast.create({
    data: {
      id: 'bc-3',
      kind: 'REMINDER',
      title: 'Mở đăng ký lịch trực tuần sau',
      content: 'Mọi người vào mục Lịch trực hoặc bấm "Sao chép lịch tuần trước" trước 21:00 Chủ nhật để chốt danh sách trưởng ca.',
      audienceType: 'ALL',
      eventTimeOrDue: 'Hạn 21:00 Chủ nhật',
      sendEmail: false,
      createdById: son.id,
    },
  });

  await prisma.broadcastAck.createMany({
    data: [
      { broadcastId: bc1.id, userId: long.id },
      { broadcastId: bc1.id, userId: tam.id },
      { broadcastId: bc3.id, userId: son.id },
      { broadcastId: bc3.id, userId: thao.id },
      { broadcastId: bc3.id, userId: long.id },
    ],
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: son.id,
        title: 'Đơn xin nghỉ mới cần duyệt',
        message: 'Nguyễn Thị Phương Thảo gửi đơn xin nghỉ Ca 1 hôm nay (trùng lịch thi).',
        type: 'EVENT',
        route: '/attendance?tab=tickets',
      },
      {
        userId: son.id,
        title: 'Lỗi BUG-14 đang chờ xác nhận đóng',
        message: 'Trần Minh Tâm đã cập nhật PR #40 sửa lỗi font Excel — cần thành viên khác kiểm tra lại.',
        type: 'SYSTEM',
        route: '/testing?project=proj-pf',
      },
      {
        userId: son.id,
        title: 'Nhắc giữ chuỗi 5 tuần chuyên cần',
        message: 'Ca 1 hôm nay tại phòng P407 bắt đầu lúc 07:15 — nhớ quét QR đúng giờ nhé!',
        type: 'URGENT',
        route: '/attendance',
      },
    ],
  });

  // 6. Seed Weekly Shifts (7 days x 6 shifts = 42 slots)
  const weekStartDate = '2026-11-02';
  const days = [
    { key: 'T2', dateStr: '02/11' },
    { key: 'T3', dateStr: '03/11' },
    { key: 'T4', dateStr: '04/11' },
    { key: 'T5', dateStr: '05/11' },
    { key: 'T6', dateStr: '06/11' },
    { key: 'T7', dateStr: '07/11' },
    { key: 'CN', dateStr: '08/11' },
  ];
  const slotDefs = [
    { num: 1, start: '07:15', end: '09:15', leadId: long.id },
    { num: 2, start: '09:30', end: '11:30', leadId: long.id },
    { num: 3, start: '12:30', end: '14:30', leadId: son.id },
    { num: 4, start: '14:45', end: '16:45', leadId: son.id },
    { num: 5, start: '17:00', end: '19:00', leadId: long.id },
    { num: 6, start: '19:15', end: '21:15', leadId: son.id },
  ];

  for (const d of days) {
    for (const s of slotDefs) {
      const slot = await prisma.shiftSlot.create({
        data: {
          weekStartDate,
          dayKey: d.key,
          dateStr: d.dateStr,
          shiftNumber: s.num,
          startTime: s.start,
          endTime: s.end,
          leadId: s.leadId,
          maxSlot: 12,
          totpSecret: `PF_${d.key}_CA${s.num}_SECRET`,
        },
      });

      if (d.key === 'T7' && (s.num === 1 || s.num === 3 || s.num === 4)) {
        await prisma.shiftRegistration.createMany({
          data: [
            {
              shiftId: slot.id,
              userId: son.id,
              isAssigned: s.num === 3,
              status: 'PENDING',
            },
            {
              shiftId: slot.id,
              userId: long.id,
              isAssigned: false,
              status: s.num === 1 ? 'CHECKED_IN' : 'PENDING',
              checkInTime: s.num === 1 ? new Date() : null,
              distanceMeters: s.num === 1 ? 12 : null,
              locationFlag: s.num === 1 ? 'VALID' : null,
            },
            {
              shiftId: slot.id,
              userId: thao.id,
              isAssigned: false,
              status: s.num === 1 ? 'EXCUSED' : 'CHECKED_IN',
              distanceMeters: s.num === 1 ? null : 18,
              locationFlag: s.num === 1 ? null : 'VALID',
            },
          ],
          skipDuplicates: true,
        });
      }
    }
  }

  await prisma.leaveTicket.createMany({
    data: [
      {
        userId: thao.id,
        shiftLabel: 'Ca 1 · Thứ 7, 07/11 (07:15 – 09:15)',
        type: 'LEAVE',
        reason: 'Trùng lịch thi kết thúc môn Cơ sở dữ liệu tại tòa P',
        status: 'PENDING',
      },
      {
        userId: an.id,
        shiftLabel: 'Ca 4 · Thứ 7, 07/11 (14:45 – 16:45)',
        type: 'LATE',
        reason: 'Xin phép đến muộn 20 phút do ca học thực hành kết thúc lúc 14:45',
        status: 'PENDING',
      },
    ],
  });

  // 7. Seed Training Tasks (Bậc 1–3) + Assignments + Submissions (External links only)
  const tr1 = await prisma.trainingTask.create({
    data: {
      id: 'tr-1',
      level: 1,
      orderIndex: 1,
      taskType: 'QA_FILE',
      title: 'Đọc và xác nhận nội quy vận hành phòng xưởng P407',
      description: 'Nắm quy định 6 ca trực, quy tắc đăng ký trước 2 tiếng và kỷ luật bảo quản thiết bị.',
      docsUrl: 'https://docs.google.com/document/d/noi-quy-xuong-p407',
      isRequired: true,
      defaultDurationDays: 3,
      rubricJson: [
        { id: 'r1-1', label: 'Đọc đủ quy định 6 ca trực và quy tắc hủy ca trước 4 tiếng' },
        { id: 'r1-2', label: 'Hoàn thành bản cam kết nội quy phòng P407 trên Google Docs' },
      ],
    },
  });

  const tr2 = await prisma.trainingTask.create({
    data: {
      id: 'tr-2',
      level: 1,
      orderIndex: 2,
      taskType: 'CODE',
      title: 'Cài đặt môi trường Git, Node.js, Docker và tạo Pull Request mẫu',
      description: 'Thực hành nhánh feat/, commit chuẩn và xử lý merge conflict cơ bản.',
      docsUrl: 'https://docs.google.com/document/d/huong-dan-git-docker-lv1',
      isRequired: true,
      defaultDurationDays: 7,
      rubricJson: [
        { id: 'r2-1', label: 'Đặt tên nhánh theo chuẩn feat/<ten-sinh-vien>' },
        { id: 'r2-2', label: 'Commit message rõ ràng, không đẩy node_modules/.env' },
        { id: 'r2-3', label: 'Có link ảnh chụp chạy Docker & server local thành công' },
      ],
    },
  });

  const tr3 = await prisma.trainingTask.create({
    data: {
      id: 'tr-3',
      level: 2,
      orderIndex: 1,
      taskType: 'CODE',
      title: 'Xây dựng màn hình danh sách có lọc & đủ trạng thái Loading / Empty / Error',
      description: 'Nộp link GitHub PR kèm link ảnh chụp màn hình kiểm tra cả Desktop và Mobile 375px.',
      docsUrl: 'https://docs.google.com/document/d/huong-dan-ui-states-lv2',
      isRequired: true,
      defaultDurationDays: 7,
      rubricJson: [
        { id: 'r3-1', label: 'Có trạng thái Loading Skeleton và Error retry rõ ràng' },
        { id: 'r3-2', label: 'Có Empty State kèm nút Xóa bộ lọc khi tìm không thấy' },
        { id: 'r3-3', label: 'Không tràn ngang ở màn hình Mobile 375px và không lỗi Console' },
      ],
    },
  });

  await prisma.trainingTask.create({
    data: {
      id: 'tr-4',
      level: 2,
      orderIndex: 2,
      taskType: 'QA_FILE',
      title: 'Viết 5 kịch bản kiểm thử (Test Case) và tạo 2 báo lỗi mẫu chuẩn 4 mắt',
      description: 'Ghi đủ điều kiện tiên quyết, các bước tái hiện và kết quả kỳ vọng.',
      docsUrl: 'https://docs.google.com/document/d/huong-dan-qa-lv2',
      isRequired: true,
      defaultDurationDays: 5,
      rubricJson: [
        { id: 'r4-1', label: 'Đủ tối thiểu 5 Test Case bao gồm luồng chuẩn và luồng lỗi' },
        { id: 'r4-2', label: 'Mỗi báo lỗi có đủ 3 phần: Các bước tái hiện, Kỳ vọng, Thực tế' },
        { id: 'r4-3', label: 'Đính kèm link ảnh chụp hoặc video minh chứng lỗi rõ ràng' },
      ],
    },
  });

  await prisma.trainingTask.create({
    data: {
      id: 'tr-5',
      level: 3,
      orderIndex: 1,
      taskType: 'CODE',
      title: 'Hoàn thành đồ án nhập môn & bảo vệ nghiệm thu trước Trưởng nhóm',
      description: 'Áp dụng đủ quy trình Git, kiểm thử Split-View và không còn lỗi mức Cao/Nghiêm trọng.',
      docsUrl: 'https://docs.google.com/document/d/huong-dan-do-an-lv3',
      isRequired: true,
      defaultDurationDays: 10,
      rubricJson: [
        { id: 'r5-1', label: 'Code sạch, pass TypeScript/Build và có README hướng dẫn chạy' },
        { id: 'r5-2', label: 'Đã chạy kiểm thử chéo và đóng hết lỗi mức Cao / Nghiêm trọng' },
        { id: 'r5-3', label: 'Có link Demo live hoặc video quay luồng chạy hoàn chỉnh' },
      ],
    },
  });

  const vnNow = new Date(Date.now() + VN_OFFSET_MS);
  const anAssignedAt = new Date(
    Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate() - 1, 9, 0, 0, 0) - VN_OFFSET_MS,
  );
  await prisma.traineeTaskAssignment.create({
    data: {
      traineeId: an.id,
      taskId: tr1.id,
      assignedById: long.id,
      assignedAt: anAssignedAt,
      durationDays: 7,
      dueAt: computeDeadlineVn(anAssignedAt, 7),
      note: 'Hoàn thành đọc nội quy xưởng P407 và nộp link bản cam kết trước hạn.',
    },
  });

  await prisma.trainingSubmission.createMany({
    data: [
      {
        taskId: tr1.id,
        traineeId: son.id,
        attemptNumber: 1,
        mode: 'EXTERNAL_LINK',
        artifactUrl: 'https://docs.google.com/document/d/noi-quy-p407',
        note: 'Đã đọc kỹ quy chế điểm danh GPS và ký xác nhận.',
        selfCheckedIds: ['r1-1', 'r1-2'],
        status: 'APPROVED',
        reviewerId: long.id,
        reviewerNote: 'Đạt yêu cầu nhập môn.',
        passedRubricIds: ['r1-1', 'r1-2'],
        reviewedAt: new Date(),
      },
      {
        taskId: tr2.id,
        traineeId: son.id,
        attemptNumber: 1,
        mode: 'GITHUB',
        githubUrl: 'https://github.com/fpt-polyfactory/onboarding/pull/1',
        note: 'Đã tạo PR #1 và xử lý conflict mẫu với nhánh main.',
        selfCheckedIds: ['r2-1', 'r2-2', 'r2-3'],
        status: 'APPROVED',
        reviewerId: long.id,
        reviewerNote: 'PR sạch, commit đúng chuẩn xưởng.',
        passedRubricIds: ['r2-1', 'r2-2', 'r2-3'],
        reviewedAt: new Date(),
      },
      {
        taskId: tr3.id,
        traineeId: son.id,
        attemptNumber: 1,
        mode: 'GITHUB',
        githubUrl: 'https://github.com/fpt-polyfactory/training-demo/pull/7',
        demoUrl: 'https://training-demo-lv2.vercel.app',
        note: 'Em đã làm phần danh sách, lọc theo từ khóa và responsive 375px.',
        selfCheckedIds: ['r3-1', 'r3-3'],
        status: 'REJECTED',
        reviewerId: long.id,
        reviewerNote: 'Thiếu trạng thái khi lọc không có kết quả và nút Xóa bộ lọc. Bạn bổ sung rồi nộp lại nhé.',
        passedRubricIds: ['r3-1', 'r3-3'],
        reviewedAt: new Date(),
      },
    ],
  });

  // 8. Seed Projects, Members, GitHub Activities, Test Cases, Test Runs, Bugs, Certificates
  const projPf = await prisma.project.create({
    data: {
      id: 'proj-pf',
      code: 'PF-PORTAL',
      name: 'Cổng Vận Hành Xưởng PolyFactory v2',
      description: 'Web Portal quản lý ca trực, điểm danh QR 15s, kiểm thử 4 mắt và đào tạo thành viên xưởng P407.',
      repoUrl: 'https://github.com/fpt-polyfactory/polyfactory-portal',
      status: 'IN_PROGRESS',
      leadId: long.id,
    },
  });

  const projZalo = await prisma.project.create({
    data: {
      id: 'proj-zalo',
      code: 'ZALO-QR',
      name: 'Zalo Mini App điểm danh nhanh P407',
      description: 'Mini App quét mã QR tại phòng P407 và kiểm tra tọa độ GPS cho sinh viên trên điện thoại.',
      repoUrl: 'https://github.com/fpt-polyfactory/zalo-checkin-miniapp',
      status: 'RELEASED',
      leadId: son.id,
      releasedAt: new Date(),
    },
  });

  await prisma.projectMember.createMany({
    data: [
      { projectId: projPf.id, userId: long.id, position: 'FRONTEND', canTest: true, isDeliverableVerified: true },
      { projectId: projPf.id, userId: son.id, position: 'BACKEND', canTest: true, isDeliverableVerified: true },
      { projectId: projPf.id, userId: thao.id, position: 'QA_QC', canTest: true, isDeliverableVerified: true },
      { projectId: projPf.id, userId: tam.id, position: 'DEVOPS', canTest: false, isDeliverableVerified: false },
      { projectId: projZalo.id, userId: son.id, position: 'BACKEND', canTest: true, isDeliverableVerified: true },
      { projectId: projZalo.id, userId: long.id, position: 'FRONTEND', canTest: true, isDeliverableVerified: true },
      { projectId: projZalo.id, userId: minh.id, position: 'QA_QC', canTest: true, isDeliverableVerified: true },
    ],
  });

  await prisma.projectGithubActivity.createMany({
    data: [
      // Last 7 days (week)
      {
        projectId: projPf.id,
        externalRef: 'PR #42',
        type: 'PR_MERGED',
        branch: 'feat/shifts-matrix',
        message: 'Tách riêng trang Lịch trực 7×6 và Điểm danh QR',
        githubUsername: 'longlh-dev',
        matchedUserId: long.id,
        filesChanged: 9,
        occurredAt: daysAgo(1, 3),
      },
      {
        projectId: projPf.id,
        externalRef: 'PR #41',
        type: 'PR_OPEN',
        branch: 'feat/qr-totp-guard',
        message: 'Bổ sung kiểm tra mã QR 15s và GPS 50m cho endpoint check-in',
        githubUsername: 'sondao-fpt',
        matchedUserId: son.id,
        filesChanged: 5,
        occurredAt: daysAgo(1, 6),
      },
      {
        projectId: projPf.id,
        externalRef: 'PR #40',
        type: 'PR_MERGED',
        branch: 'fix/excel-bom',
        message: 'Thêm UTF-8 BOM cho file xuất CSV tiếng Việt',
        githubUsername: 'tamtm-ops',
        matchedUserId: tam.id,
        filesChanged: 2,
        occurredAt: daysAgo(2, 4),
      },
      {
        projectId: projPf.id,
        externalRef: 'PR #43',
        type: 'PR_MERGED',
        branch: 'feat/training-deadlines-api',
        message: 'Bổ sung API giao hạn Training và đếm phút nộp muộn theo giờ VN',
        githubUsername: 'sondao-fpt',
        matchedUserId: son.id,
        filesChanged: 7,
        occurredAt: daysAgo(3, 2),
      },
      {
        projectId: projPf.id,
        externalRef: 'PR #44',
        type: 'PR_OPEN',
        branch: 'test/regression-suite-sprint11',
        message: 'Bổ sung kịch bản kiểm thử tự động luồng điểm danh & phân quyền',
        githubUsername: 'thaontp-qa',
        matchedUserId: thao.id,
        filesChanged: 4,
        occurredAt: daysAgo(2, 1),
      },
      {
        projectId: projPf.id,
        externalRef: 'PR #45',
        type: 'PR_MERGED',
        branch: 'fix/qr-camera-safari',
        message: 'Sửa lỗi giữ khung camera QR trên iOS Safari khi xoay màn hình',
        githubUsername: 'minhhg-qa',
        matchedUserId: minh.id,
        filesChanged: 3,
        occurredAt: daysAgo(4, 5),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-101',
        type: 'COMMIT',
        branch: 'main',
        message: 'feat(stats): chuẩn hóa truy vấn đóng góp theo mốc 7 ngày và 30 ngày',
        githubUsername: 'sondao-fpt',
        matchedUserId: son.id,
        filesChanged: 4,
        occurredAt: daysAgo(1, 2),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-102',
        type: 'COMMIT',
        branch: 'main',
        message: 'fix(auth): làm chặt guard PolyPerms trên endpoint báo cáo xưởng',
        githubUsername: 'sondao-fpt',
        matchedUserId: son.id,
        filesChanged: 3,
        occurredAt: daysAgo(2, 5),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-103',
        type: 'COMMIT',
        branch: 'main',
        message: 'refactor(shifts): tối ưu truy vấn ma trận 42 ca trực theo tuần',
        githubUsername: 'sondao-fpt',
        matchedUserId: son.id,
        filesChanged: 5,
        occurredAt: daysAgo(4, 3),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-104',
        type: 'COMMIT',
        branch: 'main',
        message: 'feat(ui): đồng bộ điều hướng Trang chủ và ngăn kéo thông báo chuông',
        githubUsername: 'longlh-dev',
        matchedUserId: long.id,
        filesChanged: 6,
        occurredAt: daysAgo(1, 4),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-105',
        type: 'COMMIT',
        branch: 'main',
        message: 'style(today): tinh chỉnh responsive Mobile 375px cho lưới 2 cột',
        githubUsername: 'longlh-dev',
        matchedUserId: long.id,
        filesChanged: 4,
        occurredAt: daysAgo(3, 6),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-106',
        type: 'COMMIT',
        branch: 'main',
        message: 'chore(docker): tối ưu cache multi-stage build backend PostgreSQL',
        githubUsername: 'tamtm-ops',
        matchedUserId: tam.id,
        filesChanged: 2,
        occurredAt: daysAgo(2, 2),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-107',
        type: 'COMMIT',
        branch: 'main',
        message: 'fix(export): đảm bảo escape dấu phẩy khi xuất CSV chuyên cần',
        githubUsername: 'tamtm-ops',
        matchedUserId: tam.id,
        filesChanged: 2,
        occurredAt: daysAgo(5, 1),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-108',
        type: 'COMMIT',
        branch: 'main',
        message: 'test(qa): thêm checklist kiểm thử hồi quy bảng tin khẩn cấp',
        githubUsername: 'thaontp-qa',
        matchedUserId: thao.id,
        filesChanged: 3,
        occurredAt: daysAgo(3, 1),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-109',
        type: 'COMMIT',
        branch: 'main',
        message: 'test(e2e): cập nhật ca kiểm thử điểm danh GPS trên thiết bị Android',
        githubUsername: 'minhhg-qa',
        matchedUserId: minh.id,
        filesChanged: 2,
        occurredAt: daysAgo(4, 2),
      },
      // 8–30 days ago (month)
      {
        projectId: projPf.id,
        externalRef: 'PR #38',
        type: 'PR_MERGED',
        branch: 'feat/redesign-app-shell',
        message: 'Triển khai AppShell mới và bảng lệnh Ctrl+K cho toàn xưởng',
        githubUsername: 'longlh-dev',
        matchedUserId: long.id,
        filesChanged: 14,
        occurredAt: daysAgo(12, 3),
      },
      {
        projectId: projPf.id,
        externalRef: 'PR #37',
        type: 'PR_MERGED',
        branch: 'feat/qa-split-view',
        message: 'Hoàn thiện màn hình kiểm thử Split-View và liên kết bằng chứng lỗi',
        githubUsername: 'thaontp-qa',
        matchedUserId: thao.id,
        filesChanged: 6,
        occurredAt: daysAgo(15, 4),
      },
      {
        projectId: projPf.id,
        externalRef: 'PR #36',
        type: 'PR_MERGED',
        branch: 'feat/ws-realtime-gateway',
        message: 'Kết nối WebSocket realtime cho trạng thái phòng P407 và thông báo',
        githubUsername: 'sondao-fpt',
        matchedUserId: son.id,
        filesChanged: 8,
        occurredAt: daysAgo(18, 2),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-091',
        type: 'COMMIT',
        branch: 'main',
        message: 'feat(design): chuẩn hóa CSS tokens --pf-* và trạng thái Empty/Error',
        githubUsername: 'longlh-dev',
        matchedUserId: long.id,
        filesChanged: 7,
        occurredAt: daysAgo(11, 2),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-092',
        type: 'COMMIT',
        branch: 'main',
        message: 'fix(people): tối ưu lọc thành viên theo ban và trạng thái sẵn sàng',
        githubUsername: 'longlh-dev',
        matchedUserId: long.id,
        filesChanged: 3,
        occurredAt: daysAgo(13, 5),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-093',
        type: 'COMMIT',
        branch: 'main',
        message: 'feat(github): thêm job đồng bộ hoạt động GitHub định kỳ 15 phút',
        githubUsername: 'sondao-fpt',
        matchedUserId: son.id,
        filesChanged: 5,
        occurredAt: daysAgo(14, 3),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-094',
        type: 'COMMIT',
        branch: 'main',
        message: 'chore(ci): bổ sung kiểm tra TypeScript và Prisma validate trong pipeline',
        githubUsername: 'tamtm-ops',
        matchedUserId: tam.id,
        filesChanged: 3,
        occurredAt: daysAgo(16, 4),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-095',
        type: 'COMMIT',
        branch: 'main',
        message: 'test(bugs): chuẩn hóa luồng xác minh lỗi 4 mắt trước khi đóng',
        githubUsername: 'thaontp-qa',
        matchedUserId: thao.id,
        filesChanged: 4,
        occurredAt: daysAgo(19, 2),
      },
      {
        projectId: projPf.id,
        externalRef: 'commit-pf-096',
        type: 'COMMIT',
        branch: 'main',
        message: 'test(mobile): bổ sung báo cáo kiểm thử camera QR trên 12 dòng máy',
        githubUsername: 'minhhg-qa',
        matchedUserId: minh.id,
        filesChanged: 2,
        occurredAt: daysAgo(22, 1),
      },
      // Older than 30 days (all-time differentiation)
      {
        projectId: projZalo.id,
        externalRef: 'PR #18',
        type: 'PR_MERGED',
        branch: 'release/v1.0',
        message: 'Hoàn tất tích hợp Zalo SDK scanQRCode & getLocation',
        githubUsername: 'sondao-fpt',
        matchedUserId: son.id,
        filesChanged: 11,
        occurredAt: daysAgo(42, 3),
      },
      {
        projectId: projZalo.id,
        externalRef: 'PR #17',
        type: 'PR_MERGED',
        branch: 'feat/zalo-checkin-ui',
        message: 'Hoàn thiện giao diện quét QR và lịch sử điểm danh trên Zalo Mini App',
        githubUsername: 'longlh-dev',
        matchedUserId: long.id,
        filesChanged: 10,
        occurredAt: daysAgo(44, 2),
      },
      {
        projectId: projZalo.id,
        externalRef: 'commit-zalo-051',
        type: 'COMMIT',
        branch: 'main',
        message: 'feat(api): khởi tạo endpoint xác thực phiên đăng nhập Zalo Mini App',
        githubUsername: 'sondao-fpt',
        matchedUserId: son.id,
        filesChanged: 6,
        occurredAt: daysAgo(43, 4),
      },
      {
        projectId: projZalo.id,
        externalRef: 'commit-zalo-052',
        type: 'COMMIT',
        branch: 'main',
        message: 'feat(ui): dựng màn hình trạng thái phòng P407 trên Mini App',
        githubUsername: 'longlh-dev',
        matchedUserId: long.id,
        filesChanged: 5,
        occurredAt: daysAgo(45, 5),
      },
      {
        projectId: projZalo.id,
        externalRef: 'commit-zalo-053',
        type: 'COMMIT',
        branch: 'main',
        message: 'test(zalo): hoàn thành biên bản nghiệm thu GPS thực tế tại phòng P407',
        githubUsername: 'minhhg-qa',
        matchedUserId: minh.id,
        filesChanged: 2,
        occurredAt: daysAgo(46, 2),
      },
    ],
  });

  const tc1 = await prisma.testCase.create({
    data: {
      projectId: projPf.id,
      code: 'TC-01',
      title: 'Điểm danh QR 15s hợp lệ khi ở trong phạm vi 50m',
      precondition: 'Sinh viên đã đăng ký Ca 1 và đứng tại phòng P407',
      steps: '1. Nhập đúng mã 6 số đang chạy\n2. Bấm Xác nhận vào ca',
      expectedResult: 'Hệ thống ghi nhận CHECKED_IN và tạo log điểm danh',
      createdById: thao.id,
    },
  });

  const tc2 = await prisma.testCase.create({
    data: {
      projectId: projPf.id,
      code: 'TC-02',
      title: 'Từ chối điểm danh khi mã QR quá 15 giây',
      precondition: 'Sinh viên giữ mã QR cũ quá thời hạn xoay vòng',
      steps: '1. Chờ mã đổi sang chu kỳ mới\n2. Gửi mã cũ lên hệ thống',
      expectedResult: 'Trả về lỗi mã QR hết hạn và yêu cầu quét mã mới',
      createdById: thao.id,
    },
  });

  const run1 = await prisma.testRun.create({
    data: {
      id: 'run-1',
      projectId: projPf.id,
      title: 'Kiểm thử hồi quy Sprint 11 — Điểm danh & Phân quyền',
      testerId: thao.id,
      status: 'OPEN',
    },
  });

  await prisma.testRunResult.createMany({
    data: [
      { runId: run1.id, testCaseId: tc1.id, status: 'PASSED', actualResult: 'Ghi nhận điểm danh nhanh < 200ms' },
      { runId: run1.id, testCaseId: tc2.id, status: 'UNTESTED' },
    ],
  });

  await prisma.bugReport.createMany({
    data: [
      {
        projectId: projPf.id,
        code: 'BUG-14',
        title: 'Xuất file báo cáo chuyên cần tháng bị lỗi font tiếng Việt trên Excel',
        severity: 'MEDIUM',
        status: 'RESOLVED',
        stepsToReproduce: '1. Mở trang Quản trị\n2. Bấm Xuất CSV chuyên cần\n3. Mở bằng Microsoft Excel trên Windows',
        expectedResult: 'Hiển thị đúng dấu tiếng Việt UTF-8',
        actualResult: 'Hiển thị ký tự lỗi nếu thiếu BOM',
        reporterId: thao.id,
        fixerId: tam.id,
        fixReference: 'PR #40',
        evidenceLinksJson: [{ name: 'Ảnh chụp trên Excel', url: 'https://drive.google.com/file/d/bug-14-excel' }],
      },
      {
        projectId: projPf.id,
        code: 'BUG-15',
        title: 'Tài khoản TRAINEE gọi trực tiếp endpoint dự án cần nhận 403',
        severity: 'HIGH',
        status: 'OPEN',
        stepsToReproduce: '1. Đăng nhập tài khoản Trainee\n2. Gửi GET /api/v1/projects',
        expectedResult: 'Trả về HTTP 403 Forbidden',
        actualResult: 'Cần xác minh guard PolyPerms trên endpoint mới',
        reporterId: minh.id,
        fixerId: son.id,
        evidenceLinksJson: [],
      },
    ],
  });

  await prisma.certificate.createMany({
    data: [
      {
        code: 'PF-CERT-2026-0001',
        userId: son.id,
        projectId: projZalo.id,
        position: 'Backend Developer',
        summary: 'Hoàn thành 100% hạng mục bàn giao · Đóng góp API QR 15s & GPS · 0 lỗi tồn đọng',
        approvedBy: 'Chủ nhiệm Xưởng P407 — FPT Polytechnic Hà Nội',
      },
      {
        code: 'PF-CERT-2026-0002',
        userId: long.id,
        projectId: projZalo.id,
        position: 'Frontend Lead',
        summary: 'Trưởng nhóm dự án · Điều phối giao diện & Cổng nghiệm thu 100%',
        approvedBy: 'Chủ nhiệm Xưởng P407 — FPT Polytechnic Hà Nội',
      },
    ],
  });

  await prisma.auditLog.create({
    data: {
      actorEmail: long.email,
      action: 'ROOM_STATUS',
      target: 'Phòng P407',
      detail: 'Khởi tạo trạng thái mở cửa xưởng P407',
    },
  });

  console.log('Seed completed cleanly!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
