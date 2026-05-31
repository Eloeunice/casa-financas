import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, Like, FindOptionsWhere } from 'typeorm';
import { Transaction } from './transaction.entity';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';

@Injectable()
export class TransactionsService {
  constructor(
    @InjectRepository(Transaction)
    private repo: Repository<Transaction>,
  ) {}

  async findAll(query: any) {
    const { userId, cardId, categoryId, startDate, endDate, search, type, isIncome, page = 1, limit = 20 } = query;

    const where: FindOptionsWhere<Transaction> = {};
    if (userId) where.userId = userId;
    if (cardId) where.cardId = cardId;
    if (categoryId) where.categoryId = categoryId;
    if (type) where.type = type;
    if (isIncome !== undefined) where.isIncome = isIncome === 'true' || isIncome === true;
    if (startDate && endDate) where.date = Between(startDate, endDate);
    if (search) where.description = Like(`%${search}%`);

    const [items, total] = await this.repo.findAndCount({
      where,
      relations: ['user', 'card', 'category'],
      order: { date: 'DESC', createdAt: 'DESC' },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
    });

    return { items, total, page: Number(page), limit: Number(limit) };
  }

  async create(dto: CreateTransactionDto) {
    const t = this.repo.create(dto);
    return this.repo.save(t);
  }

  async bulkImport(transactions: CreateTransactionDto[], importBatch?: string) {
    const batch = importBatch || `import_${Date.now()}`;
    const items = transactions.map((t) => this.repo.create({ ...t, importBatch: batch }));
    return this.repo.save(items);
  }

  async update(id: string, dto: UpdateTransactionDto) {
    const t = await this.repo.findOne({ where: { id } });
    if (!t) throw new NotFoundException('Transação não encontrada');
    Object.assign(t, dto);
    return this.repo.save(t);
  }

  async remove(id: string) {
    const t = await this.repo.findOne({ where: { id } });
    if (!t) throw new NotFoundException('Transação não encontrada');
    return this.repo.remove(t);
  }

  async getDailyTotals(days = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);
    const sinceStr = since.toISOString().split('T')[0];

    return this.repo
      .createQueryBuilder('t')
      .select('t.date', 'date')
      .addSelect('t.userId', 'userId')
      .addSelect('SUM(t.amount)', 'total')
      .where('t.date >= :since', { since: sinceStr })
      .andWhere('t.isIncome = false')
      .groupBy('t.date')
      .addGroupBy('t.userId')
      .orderBy('t.date', 'ASC')
      .getRawMany();
  }

  async getCalendarData(year: number, month: number) {
    const pad = (n: number) => String(n).padStart(2, '0');
    const start = `${year}-${pad(month)}-01`;
    const end = `${year}-${pad(month)}-31`;
    return this.repo.find({
      where: { date: Between(start, end) },
      relations: ['user', 'card', 'category'],
      order: { date: 'ASC', createdAt: 'ASC' },
    });
  }

  async getMonthlyStats(year: number, month: number) {
    const pad = (n: number) => String(n).padStart(2, '0');
    const start = `${year}-${pad(month)}-01`;
    const end = `${year}-${pad(month)}-31`;

    return this.repo
      .createQueryBuilder('t')
      .select('t.userId', 'userId')
      .addSelect('SUM(CASE WHEN t.isIncome = true THEN t.amount ELSE 0 END)', 'income')
      .addSelect('SUM(CASE WHEN t.isIncome = false THEN t.amount ELSE 0 END)', 'expense')
      .where('t.date BETWEEN :start AND :end', { start, end })
      .groupBy('t.userId')
      .getRawMany();
  }
}
