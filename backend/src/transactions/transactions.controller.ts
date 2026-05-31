import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { AuthGuard } from '@nestjs/passport';

@ApiTags('Transactions')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('transactions')
export class TransactionsController {
  constructor(private service: TransactionsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar transações com filtros e paginação' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'cardId', required: false })
  @ApiQuery({ name: 'categoryId', required: false })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'search', required: false })
  findAll(@Query() query: any) {
    return this.service.findAll(query);
  }

  @Get('daily-totals')
  @ApiOperation({ summary: 'Totais diários por usuário' })
  @ApiQuery({ name: 'days', required: false, type: Number })
  getDailyTotals(@Query('days') days?: string) {
    return this.service.getDailyTotals(days ? parseInt(days) : 30);
  }

  @Get('calendar')
  @ApiOperation({ summary: 'Transações do mês para o calendário' })
  getCalendar(@Query('year') year: string, @Query('month') month: string) {
    return this.service.getCalendarData(parseInt(year), parseInt(month));
  }

  @Get('monthly-stats')
  @ApiOperation({ summary: 'Estatísticas mensais por usuário' })
  getMonthlyStats(@Query('year') year: string, @Query('month') month: string) {
    return this.service.getMonthlyStats(parseInt(year), parseInt(month));
  }

  @Post()
  @ApiOperation({ summary: 'Criar nova transação' })
  create(@Body() dto: CreateTransactionDto) {
    return this.service.create(dto);
  }

  @Post('import')
  @ApiOperation({ summary: 'Importação em lote' })
  bulkImport(@Body() body: { transactions: CreateTransactionDto[]; importBatch?: string }) {
    return this.service.bulkImport(body.transactions, body.importBatch);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar transação' })
  update(@Param('id') id: string, @Body() dto: UpdateTransactionDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Excluir transação' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
