import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class TogglePrintingDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  inPrinting: boolean;
}
