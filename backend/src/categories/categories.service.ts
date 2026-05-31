import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './category.entity';

const DEFAULT_CATEGORIES = [
  { name: 'Alimentação', icon: '🍽️', color: '#FF6B6B', isDefault: true },
  { name: 'Transporte', icon: '🚗', color: '#4ECDC4', isDefault: true },
  { name: 'Saúde', icon: '❤️', color: '#FF4D6A', isDefault: true },
  { name: 'Lazer', icon: '🎮', color: '#7B61FF', isDefault: true },
  { name: 'Casa', icon: '🏠', color: '#FFB020', isDefault: true },
  { name: 'Assinaturas', icon: '📱', color: '#00E5C3', isDefault: true },
  { name: 'Educação', icon: '📚', color: '#45B7D1', isDefault: true },
  { name: 'Outros', icon: '💰', color: '#6B7A99', isDefault: true },
];

@Injectable()
export class CategoriesService implements OnModuleInit {
  constructor(
    @InjectRepository(Category)
    private repo: Repository<Category>,
  ) {}

  async onModuleInit() {
    const count = await this.repo.count({ where: { isDefault: true } });
    if (count === 0) {
      await this.repo.save(DEFAULT_CATEGORIES.map((c) => this.repo.create(c)));
    }
  }

  findAll() {
    return this.repo.find({ order: { name: 'ASC' } });
  }

  async updateLimit(id: string, monthlyLimit: number) {
    await this.repo.update(id, { monthlyLimit });
    return this.repo.findOne({ where: { id } });
  }
}
