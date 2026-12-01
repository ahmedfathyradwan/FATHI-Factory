import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateOrderDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsNumber()
  companyId: number;

  @ApiProperty({ example: 'عبوة دهان بلاستيك' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 5 })
  @Type(() => Number)
  @IsNumber()
  sizeId: number;

  @ApiProperty({ example: 18, description: 'الكمية المطلوبة بالألف عبوة' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(1_000_000)
  quantityThousands: number;

  @ApiProperty({ example: '2025-01-15' })
  @IsDateString()
  orderDate: string;

  @ApiPropertyOptional({ description: 'تأكيد الإضافة لطلب تحت الطباعة' })
  @IsOptional()
  @IsBoolean()
  confirmPrintingMerge?: boolean;
}
