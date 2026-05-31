import { IsString, IsNumber, IsBoolean, IsEnum, IsOptional, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export type TransactionType = 'debit' | 'credit' | 'pix' | 'cash';

export class CreateTransactionDto {
  @ApiProperty({ example: 150.00, minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  @Type(() => Number)
  amount: number;

  @ApiProperty({ example: 'Supermercado Extra' })
  @IsString()
  description: string;

  @ApiProperty({ example: '2026-05-30' })
  @IsString()
  date: string;

  @ApiProperty({ enum: ['debit', 'credit', 'pix', 'cash'], default: 'debit' })
  @IsEnum(['debit', 'credit', 'pix', 'cash'])
  type: TransactionType;

  @ApiProperty({ default: false })
  @IsBoolean()
  isIncome: boolean;

  @ApiProperty({ example: 'user-uuid' })
  @IsString()
  userId: string;

  @ApiPropertyOptional({ example: 'card-uuid' })
  @IsOptional()
  @IsString()
  cardId?: string;

  @ApiPropertyOptional({ example: 'category-uuid' })
  @IsOptional()
  @IsString()
  categoryId?: string;
}
