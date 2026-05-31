import { IsString, IsEnum, IsOptional, IsNumber, IsBoolean, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateCardDto {
  @ApiProperty({ example: 'Nubank Visa Gold' })
  @IsString()
  name: string;

  @ApiProperty({ enum: ['credit', 'debit', 'account'], default: 'credit' })
  @IsEnum(['credit', 'debit', 'account'])
  type: 'credit' | 'debit' | 'account';

  @ApiPropertyOptional({ example: 'linear-gradient(135deg,#3B0764,#6D28D9)' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({ example: 'Visa' })
  @IsOptional()
  @IsString()
  brand?: string;

  @ApiPropertyOptional({ example: 5000 })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  creditLimit?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({ example: 15, minimum: 1, maximum: 31 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(31)
  @Type(() => Number)
  billingDay?: number;
}
