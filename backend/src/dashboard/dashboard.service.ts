import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Transaction } from '../transactions/transaction.entity';
import { UserEntity } from '../users/infrastructure/persistence/relational/entities/user.entity';
import { Category } from '../categories/category.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Transaction)
    private txRepo: Repository<Transaction>,
    @InjectRepository(UserEntity)
    private userRepo: Repository<UserEntity>,
    @InjectRepository(Category)
    private catRepo: Repository<Category>,
  ) {}

  async getSummary(year: number, month: number) {
    const pad = (n: number) => String(n).padStart(2, '0');
    const start = `${year}-${pad(month)}-01`;
    const end = `${year}-${pad(month)}-31`;

    const [users, categories, recent] = await Promise.all([
      this.userRepo.find(),
      this.catRepo.find(),
      this.txRepo.find({
        relations: ['user', 'card', 'category'],
        order: { date: 'DESC', createdAt: 'DESC' },
        take: 10,
      }),
    ]);

    const txs = await this.txRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.user', 'user')
      .leftJoinAndSelect('t.category', 'category')
      .where('t.date BETWEEN :start AND :end', { start, end })
      .getMany();

    const totalExpense = txs.filter((t) => !t.isIncome).reduce((s, t) => s + Number(t.amount), 0);
    const totalIncome = txs.filter((t) => t.isIncome).reduce((s, t) => s + Number(t.amount), 0);

    const byUser = users.map((u) => {
      const userTxs = txs.filter((t) => t.userId === String(u.id));
      const spent = userTxs.filter((t) => !t.isIncome).reduce((s, t) => s + Number(t.amount), 0);
      const income = userTxs.filter((t) => t.isIncome).reduce((s, t) => s + Number(t.amount), 0);
      const limit = Number(u.monthlyLimit) || 0;
      const limitPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const threshold = u.alertThresholdPct || 80;
      return {
        user: { id: u.id, name: u.name ?? u.firstName, color: u.color, monthlyLimit: u.monthlyLimit, monthlyIncome: u.monthlyIncome },
        spent,
        income,
        limitPct,
        isNearLimit: limitPct >= threshold && limitPct < 100,
        isOverLimit: limitPct >= 100,
        transactionCount: userTxs.length,
      };
    });

    const catMap = new Map<string, number>();
    txs.filter((t) => !t.isIncome && t.categoryId).forEach((t) => {
      catMap.set(t.categoryId!, (catMap.get(t.categoryId!) || 0) + Number(t.amount));
    });

    const byCategory = categories
      .filter((c) => catMap.has(c.id))
      .map((c) => {
        const total = catMap.get(c.id) || 0;
        const limit = Number(c.monthlyLimit) || 0;
        const limitPct = limit > 0 ? Math.round((total / limit) * 100) : 0;
        return { category: c, total, limitPct, isNearLimit: limitPct >= 80 && limitPct < 100 };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 7);

    const alerts: { type: string; severity: string; message: string }[] = [];
    byUser.forEach(({ user, isNearLimit, isOverLimit, limitPct }) => {
      if (isOverLimit) alerts.push({ type: 'over_limit', severity: 'danger', message: `${user.name} ultrapassou o limite mensal (${limitPct}%)` });
      else if (isNearLimit) alerts.push({ type: 'near_limit', severity: 'warning', message: `${user.name} está próximo do limite mensal (${limitPct}%)` });
    });

    return {
      totals: { expense: totalExpense, income: totalIncome, balance: totalIncome - totalExpense },
      byUser,
      byCategory,
      alerts,
      recentTransactions: recent.slice(0, 10),
    };
  }

  async getEvolution(months = 6) {
    const results: any[] = [];
    const now = new Date();
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const pad = (n: number) => String(n).padStart(2, '0');
      const start = `${year}-${pad(month)}-01`;
      const end = `${year}-${pad(month)}-31`;
      const rows = await this.txRepo
        .createQueryBuilder('t')
        .select('t.userId', 'userId')
        .addSelect('SUM(CASE WHEN t.isIncome = false THEN t.amount ELSE 0 END)', 'expense')
        .addSelect('SUM(CASE WHEN t.isIncome = true THEN t.amount ELSE 0 END)', 'income')
        .where('t.date BETWEEN :start AND :end', { start, end })
        .groupBy('t.userId')
        .getRawMany();
      results.push({ year, month, label: `${pad(month)}/${year}`, byUser: rows });
    }
    return results;
  }
}
