import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';

export interface Cifrado {
  dados: Buffer;
  iv: Buffer;
  authTag: Buffer;
  versaoChave: number;
}

/** AES-256-GCM: IV aleatório de 12 bytes e authTag de 16 bytes por valor. */
@Injectable()
export class AesGcmService {
  /** Versão atual (cifra) + versões anteriores (só decifram), para rotação da chave mestra. */
  private readonly chaves = new Map<number, Buffer>([
    ...(env.CERT_MASTER_KEYS_ANTERIORES ?? '')
      .split(',')
      .map((par) => par.trim())
      .filter(Boolean)
      .map((par): [number, Buffer] => {
        const [versao, chave] = par.split(':');
        const buf = Buffer.from(chave ?? '', 'base64');
        if (!Number(versao) || buf.length !== 32) throw new Error('CERT_MASTER_KEYS_ANTERIORES inválida (use "versao:base64-32-bytes")');
        return [Number(versao), buf];
      }),
    [env.CERT_MASTER_KEY_VERSION, Buffer.from(env.CERT_MASTER_KEY, 'base64')],
  ]);

  cifrar(texto: Buffer, aad?: string): Cifrado {
    const versaoChave = env.CERT_MASTER_KEY_VERSION;
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.chave(versaoChave), iv);
    if (aad) cipher.setAAD(Buffer.from(aad));
    const dados = Buffer.concat([cipher.update(texto), cipher.final()]);
    return { dados, iv, authTag: cipher.getAuthTag(), versaoChave };
  }

  decifrar(c: Omit<Cifrado, 'versaoChave'> & { versaoChave: number }, aad?: string): Buffer {
    const decipher = createDecipheriv('aes-256-gcm', this.chave(c.versaoChave), c.iv);
    if (aad) decipher.setAAD(Buffer.from(aad));
    decipher.setAuthTag(c.authTag);
    return Buffer.concat([decipher.update(c.dados), decipher.final()]);
  }

  private chave(versao: number): Buffer {
    const k = this.chaves.get(versao);
    if (!k) throw new Error(`Chave mestra versão ${versao} indisponível`);
    return k;
  }
}
