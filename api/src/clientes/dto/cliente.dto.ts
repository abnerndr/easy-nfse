import { Transform, Type } from 'class-transformer';
import { IsEmail, IsEnum, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { TipoPessoa } from '../../generated/prisma/enums.js';
import { normalizeDocumento, onlyDigits } from '../../common/utils/digits.js';

const digits = ({ value }: { value: unknown }) => (typeof value === 'string' ? onlyDigits(value) : value);
const doc = ({ value }: { value: unknown }) => (typeof value === 'string' ? normalizeDocumento(value) : value);
const empty = ({ value }: { value: unknown }) => (value === '' ? undefined : value);
/** Na edição, campo opcional enviado vazio significa "apagar". */
const toNull = ({ value }: { value: unknown }) => (value === '' ? null : value);

/** Dados de tomador — compartilhados pelo cadastro e pela nota avulsa. */
export class TomadorDto {
  @IsEnum(TipoPessoa) tipoPessoa: TipoPessoa;
  /** CPF: 11 dígitos. CNPJ: 14 posições (12 alfanuméricas + 2 DV numéricos). */
  @Transform(doc) @Matches(/^(\d{11}|[0-9A-Z]{12}\d{2})$/, { message: 'CPF/CNPJ inválido' }) documento: string;
  @IsString() @MaxLength(300) nome: string;
  @IsOptional() @Transform(empty) @IsString() @MaxLength(15) inscricaoMunicipal?: string;
  @IsOptional() @Transform(empty) @IsEmail() email?: string;
  @IsOptional() @Transform(empty) @Transform(digits) @Length(10, 11) telefone?: string;

  @Transform(digits) @Length(8, 8) cep: string;
  @IsString() @MaxLength(255) logradouro: string;
  @IsString() @MaxLength(60) numero: string;
  @IsOptional() @Transform(empty) @IsString() @MaxLength(156) complemento?: string;
  @IsString() @MaxLength(60) bairro: string;
  @Transform(digits) @Length(7, 7) codigoMunicipioIbge: string;
  @IsString() @MaxLength(60) municipio: string;
  @Matches(/^[A-Z]{2}$/) uf: string;
}

export class CreateClienteDto extends TomadorDto {
  @IsOptional() @Transform(empty) @IsString() @MaxLength(150) nomeFantasia?: string;
}

export class UpdateClienteDto {
  @IsOptional() @IsString() @MaxLength(300) nome?: string;
  @IsOptional() @Transform(toNull) @IsString() @MaxLength(150) nomeFantasia?: string | null;
  @IsOptional() @Transform(toNull) @IsString() @MaxLength(15) inscricaoMunicipal?: string | null;
  @IsOptional() @Transform(toNull) @IsEmail() email?: string | null;
  @IsOptional() @Transform(toNull) @Transform(digits) @Length(10, 11) telefone?: string | null;
  @IsOptional() @Transform(digits) @Length(8, 8) cep?: string;
  @IsOptional() @IsString() @MaxLength(255) logradouro?: string;
  @IsOptional() @IsString() @MaxLength(60) numero?: string;
  @IsOptional() @Transform(toNull) @IsString() @MaxLength(156) complemento?: string | null;
  @IsOptional() @IsString() @MaxLength(60) bairro?: string;
  @IsOptional() @Transform(digits) @Length(7, 7) codigoMunicipioIbge?: string;
  @IsOptional() @IsString() @MaxLength(60) municipio?: string;
  @IsOptional() @Matches(/^[A-Z]{2}$/) uf?: string;
}

export class QueryClientesDto {
  @IsOptional() @IsString() @MaxLength(100) busca?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pagina = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) porPagina = 20;
}
