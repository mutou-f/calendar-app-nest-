import { Controller, Get } from '@nestjs/common';
import { RemindersService } from './reminders.service';

@Controller('reminders')
export class RemindersController {
  constructor(private service: RemindersService) {}

  @Get('pending') pending() { return this.service.listPending(); }
}
