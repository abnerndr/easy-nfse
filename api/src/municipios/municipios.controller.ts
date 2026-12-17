import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { MunicipiosService } from './municipios.service.js';

export class QueryMunicipiosDto {
  /** Nome do município, código IBGE ou CNPJ da prefeitura (início). */
  @IsOptional() @IsString() @MaxLength(80) busca?: string;
  @IsOptional() @Matches(/^[A-Za-z]{2}$/) uf?: string;
  @IsOptional() @IsString() @MaxLength(60) status?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pagina = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) porPagina = 50;
}

@Controller('municipios')
export class MunicipiosController {
  constructor(private readonly service: MunicipiosService) {}

  @Get() listar(@Query() q: QueryMunicipiosDto) {
    return this.service.listar(q);
  }

  @Get('info') info() {
    return this.service.info();
  }

  @Get(':codigoIbge') obter(@Param('codigoIbge') codigo: string) {
    return this.service.obter(codigo.replace(/\D/g, ''));
  }

  @Post('sincronizar') @HttpCode(200) async sincronizar() {
    await this.service.sincronizar();
    return this.service.info();
  }
}
