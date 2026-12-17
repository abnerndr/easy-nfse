import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { EmitentesService } from './emitentes.service.js';
import { CreateEmitenteDto, UpdateEmitenteDto } from './dto/emitente.dto.js';

@Controller('emitentes')
export class EmitentesController {
  constructor(private readonly service: EmitentesService) {}

  @Get() listar() {
    return this.service.listar();
  }

  @Get(':id') obter(@Param('id') id: string) {
    return this.service.obter(id);
  }

  @Post() criar(@Body() dto: CreateEmitenteDto) {
    return this.service.criar(dto);
  }

  @Patch(':id') atualizar(@Param('id') id: string, @Body() dto: UpdateEmitenteDto) {
    return this.service.atualizar(id, dto);
  }
}
