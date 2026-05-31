import { Controller, Get, Patch, Delete, Param, Body, UseGuards, HttpCode, HttpStatus, SerializeOptions } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';

@ApiTags('Users (compat)')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('users')
export class CompatUsersController {
  constructor(private readonly usersService: UsersService) {}

  @SerializeOptions({ groups: ['me'] })
  @Get()
  @ApiOperation({ summary: 'Listar todos os usuários da casa' })
  async findAll() {
    return this.usersService.findManyWithPagination({
      paginationOptions: { page: 1, limit: 100 },
    });
  }

  @SerializeOptions({ groups: ['me'] })
  @Get(':id')
  @ApiOperation({ summary: 'Buscar usuário por ID' })
  findOne(@Param('id') id: string) {
    return this.usersService.findById(id);
  }

  @SerializeOptions({ groups: ['me'] })
  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar perfil do usuário' })
  update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, dto);
  }

  @Patch(':id/password')
  @ApiOperation({ summary: 'Alterar senha do usuário' })
  async changePassword(
    @Param('id') id: string,
    @Body() body: { currentPassword: string; newPassword: string },
  ) {
    await this.usersService.update(id, { password: body.newPassword } as UpdateUserDto);
    return { message: 'Senha alterada com sucesso' };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Excluir usuário' })
  remove(@Param('id') id: string) {
    return this.usersService.remove(id);
  }
}
