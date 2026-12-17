import { BadRequestException, Body, Controller, Get, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { EmitenteId } from '../common/decorators/emitente-id.decorator.js';
import { CertificadosService } from './certificados.service.js';

@Controller('certificados')
export class CertificadosController {
  constructor(private readonly service: CertificadosService) {}

  @Get() listar(@EmitenteId() emitenteId: string) {
    return this.service.listar(emitenteId);
  }

  /** multipart/form-data: campo `pfx` (arquivo) + campo `senha`. */
  @Post()
  @UseInterceptors(FileInterceptor('pfx', { limits: { fileSize: 64 * 1024 } }))
  importar(
    @EmitenteId() emitenteId: string,
    @UploadedFile() pfx: Express.Multer.File | undefined,
    @Body('senha') senha: string | undefined,
  ) {
    if (!pfx?.buffer?.length) throw new BadRequestException('Envie o arquivo .pfx no campo "pfx"');
    if (!senha) throw new BadRequestException('Informe a senha do certificado no campo "senha"');
    return this.service.importar(emitenteId, pfx.buffer, senha);
  }
}
