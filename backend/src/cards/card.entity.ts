import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserEntity } from '../users/infrastructure/persistence/relational/entities/user.entity';

export type CardType = 'credit' | 'debit' | 'account';

@Entity('cards')
export class Card {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Nubank Visa Gold' })
  @Column()
  name: string;

  @ApiProperty({ enum: ['credit', 'debit', 'account'] })
  @Column({ default: 'credit' })
  type: CardType;

  @ApiPropertyOptional()
  @Column({ nullable: true })
  color?: string;

  @ApiPropertyOptional({ example: 'Visa' })
  @Column({ nullable: true })
  brand?: string;

  @ApiProperty({ example: 5000 })
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  creditLimit: number;

  @ApiProperty()
  @Column({ default: true })
  active: boolean;

  @ApiPropertyOptional({ example: 15 })
  @Column({ nullable: true, type: 'int' })
  billingDay?: number;

  @Column()
  userId: string;

  @ApiPropertyOptional({ type: () => UserEntity })
  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: UserEntity;

  @ApiProperty()
  @CreateDateColumn()
  createdAt: Date;
}
