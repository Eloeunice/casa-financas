import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

@Entity('categories')
export class Category {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Alimentação' })
  @Column()
  name: string;

  @ApiProperty({ example: '🍔' })
  @Column({ default: '💰' })
  icon: string;

  @ApiProperty({ example: '#FF6B6B' })
  @Column({ default: '#00E5C3' })
  color: string;

  @ApiProperty({ example: 1000 })
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  monthlyLimit: number;

  @ApiProperty()
  @Column({ default: false })
  isDefault: boolean;
}
