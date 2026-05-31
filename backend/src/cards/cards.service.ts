import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Card } from './card.entity';
import { CreateCardDto } from './dto/create-card.dto';
import { UpdateCardDto } from './dto/update-card.dto';

@Injectable()
export class CardsService {
  constructor(
    @InjectRepository(Card)
    private repo: Repository<Card>,
  ) {}

  findAll() {
    return this.repo.find({ relations: ['user'], order: { name: 'ASC' } });
  }

  async create(userId: string, dto: CreateCardDto) {
    const card = this.repo.create({ ...dto, userId });
    return this.repo.save(card);
  }

  async update(id: string, userId: string, dto: UpdateCardDto) {
    const card = await this.repo.findOne({ where: { id } });
    if (!card) throw new NotFoundException('Cartão não encontrado');
    Object.assign(card, dto);
    return this.repo.save(card);
  }

  async remove(id: string) {
    const card = await this.repo.findOne({ where: { id } });
    if (!card) throw new NotFoundException('Cartão não encontrado');
    return this.repo.remove(card);
  }
}
