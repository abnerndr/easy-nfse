import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { EmitenteId } from '../common/decorators/emitente-id.decorator.js';
import { NotasService } from './notas.service.js';
import { CancelarNotaDto, DownloadQueryDto, EmitirNotaDto, QueryNotasDto } from './dto/nota.dto.js';

@Controller('notas')
export class NotasController {
  constructor(private readonly service: NotasService) {}

  @Get() listar(@EmitenteId() emitenteId: string, @Query() q: QueryNotasDto) {
    return this.service.listar(emitenteId, q);
  }

  @Get(':id') obter(@EmitenteId() emitenteId: string, @Param('id') id: string) {
    return this.service.obter(emitenteId, id);
  }

  /** Header opcional `Idempotency-Key` evita emissão duplicada em reenvio do formulário. */
  @Post('emitir')
  emitir(@EmitenteId() emitenteId: string, @Body() dto: EmitirNotaDto, @Headers('idempotency-key') idempotencyKey?: string) {
    return this.service.emitir(emitenteId, dto, idempotencyKey || undefined);
  }

  @Post(':id/reprocessar') reprocessar(@EmitenteId() emitenteId: string, @Param('id') id: string) {
    return this.service.reprocessar(emitenteId, id);
  }

  @Post(':id/cancelar') cancelar(@EmitenteId() emitenteId: string, @Param('id') id: string, @Body() dto: CancelarNotaDto) {
    return this.service.cancelar(emitenteId, id, dto);
  }

  @Get(':id/download') download(@EmitenteId() emitenteId: string, @Param('id') id: string, @Query() q: DownloadQueryDto) {
    return this.service.download(emitenteId, id, q.tipo);
  }
}
