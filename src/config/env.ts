import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, 'A variavel DATABASE_URL nao foi definida. Copie .env.example para .env.'),
  DB_SSL: z
    .enum(['true', 'false'])
    .optional()
    .default('false'),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('[ERRO DE CONFIGURACAO]', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
