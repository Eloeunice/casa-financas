import { Controller, Get, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { CategoriesService } from './categories.service';
import { AuthGuard } from '@nestjs/passport';

class UpdateLimitDto {
  @ApiProperty({ example: 1000 })
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  monthlyLimit: number;
}

@ApiTags('Categories')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('categories')
export class CategoriesController {
  constructor(private service: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar categorias' })
  findAll() {
    return this.service.findAll();
  }

  @Patch(':id/limit')
  @ApiOperation({ summary: 'Atualizar limite mensal de categoria' })
  updateLimit(@Param('id') id: string, @Body() dto: UpdateLimitDto) {
    return this.service.updateLimit(id, dto.monthlyLimit);
  }
}
