import { Injectable } from '@nestjs/common';
import { CopyObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';

/** Cloudflare R2 via API S3 (region "auto", endpoint da conta). */
@Injectable()
export class StorageService {
  private readonly s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
  });

  async salvar(key: string, conteudo: Buffer | string, contentType: 'application/xml' | 'application/pdf'): Promise<string> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: env.R2_BUCKET,
        Key: key,
        Body: typeof conteudo === 'string' ? Buffer.from(conteudo, 'utf8') : conteudo,
        ContentType: contentType === 'application/xml' ? 'application/xml; charset=utf-8' : contentType,
      }),
    );
    return key;
  }

  async copiar(origem: string, destino: string): Promise<string> {
    await this.s3.send(
      new CopyObjectCommand({ Bucket: env.R2_BUCKET, CopySource: `${env.R2_BUCKET}/${encodeURIComponent(origem).replace(/%2F/g, '/')}`, Key: destino }),
    );
    return destino;
  }

  async ler(key: string): Promise<Buffer> {
    const r = await this.s3.send(new GetObjectCommand({ Bucket: env.R2_BUCKET, Key: key }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }

  /** URL temporária; força download com o nome de arquivo informado. */
  urlAssinada(key: string, nomeArquivo: string): Promise<string> {
    return getSignedUrl(
      this.s3,
      new GetObjectCommand({
        Bucket: env.R2_BUCKET,
        Key: key,
        ResponseContentDisposition: `attachment; filename="${nomeArquivo.replace(/"/g, '')}"`,
      }),
      { expiresIn: env.R2_SIGNED_URL_TTL_SECONDS },
    );
  }
}
