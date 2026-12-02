import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateCanTypeDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  companyId: number;

  @ApiProperty({ example: 'عبوة دهان بلاستيك' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sizeId: number;

  @ApiPropertyOptional({ example: 1500, description: 'عدد الأفرخ في آخر طرد' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sheets?: number;

  @ApiPropertyOptional({ example: 12, description: 'عدد العبوات في كل فرخ' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cansPerSheet?: number;

  @ApiProperty({ example: 18000, description: 'الرصيد النهائي للعبوات' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stockCans: number;
}
