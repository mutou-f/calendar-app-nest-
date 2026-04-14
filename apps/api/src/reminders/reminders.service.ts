import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(private prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async dispatchDue() {
    const now = new Date();
    const due = await this.prisma.reminder.findMany({
      where: { isSent: false, triggerAt: { lte: now } },
      include: { event: true },
      take: 100,
    });
    for (const r of due) {
      this.logger.log(`Reminder for event "${r.event.title}" (${r.minutesBefore}min before ${r.event.startTime.toISOString()})`);
      await this.prisma.reminder.update({ where: { id: r.id }, data: { isSent: true } });
    }
  }

  listPending() {
    return this.prisma.reminder.findMany({
      where: { isSent: false },
      orderBy: { triggerAt: 'asc' },
      include: { event: { select: { id: true, title: true, startTime: true } } },
      take: 100,
    });
  }
}
