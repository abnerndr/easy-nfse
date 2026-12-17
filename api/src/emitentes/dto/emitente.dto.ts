import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { Ambiente } from '../../generated/prisma/enums.js';
import { normalizeDocumento, onlyDigits } from '../../common/utils/digits.js';

const digits = ({ value }: { value: unknown }) => (typeof value === 'string' ? onlyDigits(value) : value);
const doc = ({ value }: { value: unknown }) => (typeof value === 'string' ? normalizeDocumento(value) : value);

export class CreateEmitenteDto {
  @IsString() @MaxLength(150) razaoSocial: string;
  @IsOptional() @IsString() @MaxLength(150) nomeFantasia?: string;
  @Transform(doc) @Matches(/^[0-9A-Z]{12}[0-9]{2}$/, { message: 'CNPJ inválido' }) cnpj: string;
  @IsOptional() @IsString() @MaxLength(15) inscricaoMunicipal?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @Transform(digits) @Length(10, 11) telefone?: string;

  @Transform(digits) @Length(8, 8) cep: string;
  @IsString() @MaxLength(255) logradouro: string;
  @IsString() @MaxLength(60) numero: string;
  @IsOptional() @IsString() @MaxLength(156) complemento?: string;
  @IsString() @MaxLength(60) bairro: string;
  @Transform(digits) @Length(7, 7) codigoMunicipioIbge: string;
  @IsString() @MaxLength(60) municipio: string;
  @Matches(/^[A-Z]{2}$/) uf: string;

  @IsInt() @IsIn([1, 2, 3]) opcaoSimplesNacional: number;
  @IsOptional() @IsInt() @IsIn([1, 2, 3]) regimeApuracaoSN?: number;
  @IsInt() @IsIn([0, 1, 2, 3, 4, 5, 6, 9]) regimeEspecialTributacao: number;

  @IsOptional() @IsEnum(Ambiente) ambientePadrao?: Ambiente;
  @IsOptional() @Matches(/^\d{1,5}$/) serieDpsPadrao?: string;
}

export class UpdateEmitenteDto implements Partial<CreateEmitenteDto> {
  @IsOptional() @IsString() @MaxLength(150) razaoSocial?: string;
  @IsOptional() @IsString() @MaxLength(150) nomeFantasia?: string;
  @IsOptional() @IsString() @MaxLength(15) inscricaoMunicipal?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @Transform(digits) @Length(10, 11) telefone?: string;
  @IsOptional() @Transform(digits) @Length(8, 8) cep?: string;
  @IsOptional() @IsString() @MaxLength(255) logradouro?: string;
  @IsOptional() @IsString() @MaxLength(60) numero?: string;
  @IsOptional() @IsString() @MaxLength(156) complemento?: string;
  @IsOptional() @IsString() @MaxLength(60) bairro?: string;
  @IsOptional() @Transform(digits) @Length(7, 7) codigoMunicipioIbge?: string;
  @IsOptional() @IsString() @MaxLength(60) municipio?: string;
  @IsOptional() @Matches(/^[A-Z]{2}$/) uf?: string;
  @IsOptional() @IsInt() @IsIn([1, 2, 3]) opcaoSimplesNacional?: number;
  @IsOptional() @IsInt() @IsIn([1, 2, 3]) regimeApuracaoSN?: number;
  @IsOptional() @IsInt() @IsIn([0, 1, 2, 3, 4, 5, 6, 9]) regimeEspecialTributacao?: number;
  @IsOptional() @Matches(/^\d{1,5}$/) serieDpsPadrao?: string;
}
