import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class ReceiveStockDto {
  @ApiProperty({ example: 1 })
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
  @IsInt()
  @Min(1)
  sizeId: number;

  @ApiProperty({ example: 1500, description: 'عدد الأفرخ في الطرد' })
  @IsInt()
  @Min(1)
  sheets: number;

  @ApiProperty({ example: 12, description: 'عدد العبوات في كل فرخ' })
  @IsInt()
  @Min(1)
  cansPerSheet: number;
}
