import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCalendarDto, UpdateCalendarDto } from './dto';

@Injectable()
export class CalendarsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.calendar.findMany({ orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] });
  }

  async findOne(id: string) {
    const cal = await this.prisma.calendar.findUnique({ where: { id } });
    if (!cal) throw new NotFoundException('Calendar not found');
    return cal;
  }

  async create(dto: CreateCalendarDto) {
    if (dto.isDefault) {
      await this.prisma.calendar.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
    }
    return this.prisma.calendar.create({ data: dto });
  }

  async update(id: string, dto: UpdateCalendarDto) {
    await this.findOne(id);
    if (dto.isDefault) {
      await this.prisma.calendar.updateMany({
        where: { isDefault: true, NOT: { id } },
        data: { isDefault: false },
      });
    }
    return this.prisma.calendar.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.calendar.delete({ where: { id } });
    return { success: true };
  }
}
