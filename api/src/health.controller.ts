import { Controller, Get } from '@nestjs/common';
import { env } from './config/env.js';
import { nfseEndpoints } from './config/nfse-endpoints.js';

@Controller('health')
export class HealthController {
  @Get() status() {
    return { ok: true, ambiente: env.NFSE_ENV, layout: env.NFSE_LAYOUT, sefin: nfseEndpoints().sefin };
  }
}
