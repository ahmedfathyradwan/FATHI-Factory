import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateSettingsDto {
  @ApiProperty({ example: 7, description: 'عدد الأيام بعدها يظهر تنبيه على الطلب' })
  @IsInt()
  @Min(1)
  @Max(365)
  alertDays: number;
}
