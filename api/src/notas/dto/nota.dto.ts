import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { StatusNota } from '../../generated/prisma/enums.js';
import { TomadorDto } from '../../clientes/dto/cliente.dto.js';
import { onlyDigits } from '../../common/utils/digits.js';

const digits = ({ value }: { value: unknown }) => (typeof value === 'string' ? onlyDigits(value) : value);
const empty = ({ value }: { value: unknown }) => (value === '' ? undefined : value);
const bool = ({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value);

export class ServicoDto {
  /** cTribNac: 6 dígitos (item + subitem + desdobro da lista nacional). */
  @Transform(digits) @Length(6, 6) codigoTributacaoNacional: string;
  @IsOptional() @Transform(empty) @Transform(digits) @Length(3, 3) codigoTributacaoMunicipal?: string;
  @IsOptional() @Transform(empty) @Transform(digits) @Length(9, 9) codigoNbs?: string;
  @IsString() @MinLength(1) @MaxLength(2000) descricao: string;
  /** Padrão: município do emitente. */
  @IsOptional() @Transform(empty) @Transform(digits) @Length(7, 7) codigoMunicipioPrestacao?: string;
}

export class PercentuaisTributosDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100) federal: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100) estadual: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100) municipal: number;
}

export class ValoresDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) valorServico: number;
  /** Percentual (ex.: 2.5 = 2,5%). Não informar para MEI. */
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(5) aliquotaIss?: number;
  @IsBoolean() issRetido: boolean;
  /** ME/EPP do Simples: percentual aproximado de tributos. */
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100) pTotTribSN?: number;
  /** Não optante: percentuais aproximados por esfera. */
  @IsOptional() @ValidateNested() @Type(() => PercentuaisTributosDto) pTotTrib?: PercentuaisTributosDto;
}

export class EmitirNotaDto {
  /** Preenchido = nota vinculada. Ausente = avulsa (exige `tomador`). */
  @IsOptional() @IsString() clienteId?: string;

  @ValidateIf((o: EmitirNotaDto) => !o.clienteId)
  @ValidateNested()
  @Type(() => TomadorDto)
  tomador?: TomadorDto;

  @IsDateString({ strict: true }) competencia: string;
  @IsOptional() @Matches(/^\d{1,5}$/) serie?: string;
  @ValidateNested() @Type(() => ServicoDto) servico: ServicoDto;
  @ValidateNested() @Type(() => ValoresDto) valores: ValoresDto;
}

export class CancelarNotaDto {
  /** 1 = Erro na emissão, 2 = Serviço não prestado, 9 = Outros */
  @Type(() => Number) @IsInt() @IsIn([1, 2, 9]) codigoMotivo: 1 | 2 | 9;
  @IsString() @MinLength(15) @MaxLength(255) motivo: string;
}

export class QueryNotasDto {
  @IsOptional() @IsString() clienteId?: string;
  @IsOptional() @Transform(bool) @IsBoolean() avulsas?: boolean;
  @IsOptional() @IsEnum(StatusNota) status?: StatusNota;
  @IsOptional() @IsDateString() de?: string;
  @IsOptional() @IsDateString() ate?: string;
  @IsOptional() @IsString() @MaxLength(60) busca?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pagina = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) porPagina = 20;
}

export class DownloadQueryDto {
  @IsIn(['pdf', 'xml', 'dps']) tipo: 'pdf' | 'xml' | 'dps';
}
