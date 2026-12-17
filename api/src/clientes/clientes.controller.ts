import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { EmitenteId } from '../common/decorators/emitente-id.decorator.js';
import { ClientesService } from './clientes.service.js';
import { CreateClienteDto, QueryClientesDto, UpdateClienteDto } from './dto/cliente.dto.js';

@Controller('clientes')
export class ClientesController {
  constructor(private readonly service: ClientesService) {}

  @Get() listar(@EmitenteId() emitenteId: string, @Query() q: QueryClientesDto) {
    return this.service.listar(emitenteId, q);
  }

  @Get(':id') obter(@EmitenteId() emitenteId: string, @Param('id') id: string) {
    return this.service.obter(emitenteId, id);
  }

  @Post() criar(@EmitenteId() emitenteId: string, @Body() dto: CreateClienteDto) {
    return this.service.criar(emitenteId, dto);
  }

  @Patch(':id') atualizar(@EmitenteId() emitenteId: string, @Param('id') id: string, @Body() dto: UpdateClienteDto) {
    return this.service.atualizar(emitenteId, id, dto);
  }

  @Delete(':id') @HttpCode(204) remover(@EmitenteId() emitenteId: string, @Param('id') id: string) {
    return this.service.remover(emitenteId, id);
  }
}
