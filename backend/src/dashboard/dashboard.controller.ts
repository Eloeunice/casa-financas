import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { AuthGuard } from '@nestjs/passport';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('dashboard')
export class DashboardController {
  constructor(private service: DashboardService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Resumo financeiro mensal' })
  getSummary(@Query('year') year?: string, @Query('month') month?: string) {
    const now = new Date();
    return this.service.getSummary(
      year ? parseInt(year) : now.getFullYear(),
      month ? parseInt(month) : now.getMonth() + 1,
    );
  }

  @Get('evolution')
  @ApiOperation({ summary: 'Evolução financeira dos últimos N meses' })
  getEvolution(@Query('months') months?: string) {
    return this.service.getEvolution(months ? parseInt(months) : 6);
  }
}
