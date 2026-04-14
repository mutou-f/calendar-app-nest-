import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsDate, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min,
} from 'class-validator';

export class ReminderInputDto {
  @IsInt() @Min(0) @Max(10080)
  minutesBefore!: number;
}

export class CreateEventDto {
  @IsString() @MaxLength(200)
  title!: string;

  @IsOptional() @IsString() @MaxLength(2000)
  description?: string;

  @IsOptional() @IsString() @MaxLength(300)
  location?: string;

  @Type(() => Date) @IsDate()
  startTime!: Date;

  @Type(() => Date) @IsDate()
  endTime!: Date;

  @IsOptional() @IsBoolean()
  isAllDay?: boolean;

  @IsUUID()
  calendarId!: string;

  @IsOptional() @IsBoolean()
  isRecurring?: boolean;

  @IsOptional() @IsString() @MaxLength(500)
  recurrenceRule?: string;

  @IsOptional() @Type(() => Date) @IsDate()
  recurrenceEnd?: Date;

  @IsOptional() @IsArray() @ArrayMaxSize(10) @Type(() => ReminderInputDto)
  reminders?: ReminderInputDto[];
}

export class UpdateEventDto {
  @IsOptional() @IsString() @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsString() @MaxLength(300) location?: string;
  @IsOptional() @Type(() => Date) @IsDate() startTime?: Date;
  @IsOptional() @Type(() => Date) @IsDate() endTime?: Date;
  @IsOptional() @IsBoolean() isAllDay?: boolean;
  @IsOptional() @IsUUID() calendarId?: string;
  @IsOptional() @IsBoolean() isRecurring?: boolean;
  @IsOptional() @IsString() @MaxLength(500) recurrenceRule?: string;
  @IsOptional() @Type(() => Date) @IsDate() recurrenceEnd?: Date;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @Type(() => ReminderInputDto) reminders?: ReminderInputDto[];
}

export class QueryRangeDto {
  @Type(() => Date) @IsDate()
  start!: Date;

  @Type(() => Date) @IsDate()
  end!: Date;

  @IsOptional() @IsUUID()
  calendarId?: string;
}
