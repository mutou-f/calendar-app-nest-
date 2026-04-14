import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { rrulestr } from 'rrule';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto, QueryRangeDto, ReminderInputDto, UpdateEventDto } from './dto';

export interface EventOccurrence {
  id: string;
  occurrenceId: string;
  title: string;
  description: string | null;
  location: string | null;
  startTime: Date;
  endTime: Date;
  isAllDay: boolean;
  calendarId: string;
  isRecurring: boolean;
  recurrenceRule: string | null;
  parentEventId: string | null;
  reminders: { minutesBefore: number }[];
}

@Injectable()
export class EventsService {
  constructor(private prisma: PrismaService) {}

  private validateTimes(start: Date, end: Date) {
    if (end.getTime() < start.getTime()) {
      throw new BadRequestException('endTime must be >= startTime');
    }
  }

  private buildReminderCreates(startTime: Date, reminders?: ReminderInputDto[]) {
    if (!reminders?.length) return undefined;
    return {
      create: reminders.map((r) => ({
        minutesBefore: r.minutesBefore,
        triggerAt: new Date(startTime.getTime() - r.minutesBefore * 60_000),
      })),
    };
  }

  async create(dto: CreateEventDto) {
    this.validateTimes(dto.startTime, dto.endTime);
    const cal = await this.prisma.calendar.findUnique({ where: { id: dto.calendarId } });
    if (!cal) throw new BadRequestException('Calendar not found');

    if (dto.isRecurring && !dto.recurrenceRule) {
      throw new BadRequestException('recurrenceRule required when isRecurring=true');
    }
    if (dto.recurrenceRule) {
      try { rrulestr(dto.recurrenceRule); } catch { throw new BadRequestException('Invalid recurrenceRule'); }
    }

    return this.prisma.event.create({
      data: {
        title: dto.title,
        description: dto.description,
        location: dto.location,
        startTime: dto.startTime,
        endTime: dto.endTime,
        isAllDay: dto.isAllDay ?? false,
        calendarId: dto.calendarId,
        isRecurring: dto.isRecurring ?? false,
        recurrenceRule: dto.recurrenceRule,
        recurrenceEnd: dto.recurrenceEnd,
        reminders: this.buildReminderCreates(dto.startTime, dto.reminders),
      },
      include: { reminders: true, calendar: true },
    });
  }

  async findOne(id: string) {
    const ev = await this.prisma.event.findUnique({
      where: { id },
      include: { reminders: true, calendar: true },
    });
    if (!ev) throw new NotFoundException('Event not found');
    return ev;
  }

  async update(id: string, dto: UpdateEventDto) {
    const existing = await this.findOne(id);
    const start = dto.startTime ?? existing.startTime;
    const end = dto.endTime ?? existing.endTime;
    this.validateTimes(start, end);

    if (dto.recurrenceRule) {
      try { rrulestr(dto.recurrenceRule); } catch { throw new BadRequestException('Invalid recurrenceRule'); }
    }

    const { reminders, ...rest } = dto;

    return this.prisma.$transaction(async (tx) => {
      if (reminders !== undefined) {
        await tx.reminder.deleteMany({ where: { eventId: id } });
        if (reminders.length) {
          await tx.reminder.createMany({
            data: reminders.map((r) => ({
              eventId: id,
              minutesBefore: r.minutesBefore,
              triggerAt: new Date(start.getTime() - r.minutesBefore * 60_000),
            })),
          });
        }
      }
      return tx.event.update({
        where: { id },
        data: rest,
        include: { reminders: true, calendar: true },
      });
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.event.delete({ where: { id } });
    return { success: true };
  }

  async findRange(q: QueryRangeDto): Promise<EventOccurrence[]> {
    const { start, end, calendarId } = q;
    if (end.getTime() < start.getTime()) throw new BadRequestException('end must be >= start');

    const events = await this.prisma.event.findMany({
      where: {
        ...(calendarId ? { calendarId } : {}),
        parentEventId: null,
        OR: [
          { isRecurring: false, startTime: { lte: end }, endTime: { gte: start } },
          { isRecurring: true, startTime: { lte: end } },
        ],
      },
      include: { reminders: true, exceptions: { include: { reminders: true } } },
    });

    const out: EventOccurrence[] = [];
    for (const ev of events) {
      if (!ev.isRecurring || !ev.recurrenceRule) {
        if (ev.endTime >= start && ev.startTime <= end) {
          out.push(this.toOccurrence(ev, ev.startTime, ev.endTime));
        }
        continue;
      }
      const duration = ev.endTime.getTime() - ev.startTime.getTime();
      const rule = rrulestr(ev.recurrenceRule, { dtstart: ev.startTime });
      const until = ev.recurrenceEnd ? new Date(Math.min(end.getTime(), ev.recurrenceEnd.getTime())) : end;
      const occurrences = rule.between(
        new Date(start.getTime() - duration),
        until,
        true,
      );
      const exceptionMap = new Map<number, typeof ev.exceptions[number]>();
      for (const ex of ev.exceptions) {
        if (ex.parentEventId === ev.id) exceptionMap.set(ex.startTime.getTime(), ex);
      }
      for (const occStart of occurrences) {
        const occEnd = new Date(occStart.getTime() + duration);
        if (occEnd < start || occStart > end) continue;
        const ex = exceptionMap.get(occStart.getTime());
        if (ex) {
          out.push(this.toOccurrence(ex, ex.startTime, ex.endTime));
        } else {
          out.push(this.toOccurrence(ev, occStart, occEnd));
        }
      }
    }
    return out.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  }

  private toOccurrence(
    ev: { id: string; title: string; description: string | null; location: string | null;
          isAllDay: boolean; calendarId: string; isRecurring: boolean;
          recurrenceRule: string | null; parentEventId: string | null;
          reminders: { minutesBefore: number }[] },
    startTime: Date, endTime: Date,
  ): EventOccurrence {
    return {
      id: ev.id,
      occurrenceId: `${ev.id}_${startTime.toISOString()}`,
      title: ev.title,
      description: ev.description,
      location: ev.location,
      startTime, endTime,
      isAllDay: ev.isAllDay,
      calendarId: ev.calendarId,
      isRecurring: ev.isRecurring,
      recurrenceRule: ev.recurrenceRule,
      parentEventId: ev.parentEventId,
      reminders: ev.reminders.map((r) => ({ minutesBefore: r.minutesBefore })),
    };
  }
}
