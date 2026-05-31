import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserEntity } from '../users/infrastructure/persistence/relational/entities/user.entity';
import { Card } from '../cards/card.entity';
import { Category } from '../categories/category.entity';

export type TransactionType = 'debit' | 'credit' | 'pix' | 'cash';

@Entity('transactions')
export class Transaction {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 150.00 })
  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount: number;

  @ApiProperty({ example: 'Supermercado Extra' })
  @Column()
  description: string;

  @ApiProperty({ example: '2026-05-30' })
  @Column({ type: 'varchar', length: 10 })
  date: string;

  @ApiProperty({ enum: ['debit', 'credit', 'pix', 'cash'] })
  @Column({ default: 'debit' })
  type: TransactionType;

  @ApiProperty()
  @Column({ default: false })
  isIncome: boolean;

  @ApiPropertyOptional()
  @Column({ nullable: true })
  importBatch?: string;

  @Column()
  userId: string;

  @ApiPropertyOptional()
  @Column({ nullable: true })
  cardId?: string;

  @ApiPropertyOptional()
  @Column({ nullable: true })
  categoryId?: string;

  @ApiPropertyOptional({ type: () => UserEntity })
  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: UserEntity;

  @ApiPropertyOptional({ type: () => Card })
  @ManyToOne(() => Card, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'cardId' })
  card?: Card;

  @ApiPropertyOptional({ type: () => Category })
  @ManyToOne(() => Category, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'categoryId' })
  category?: Category;

  @ApiProperty()
  @CreateDateColumn()
  createdAt: Date;
}
