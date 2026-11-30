import { Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../database/pool.js';

export interface AuthenticatedRequest extends Request {
  usuario?: { id: string; empresaId: string };
}

const ParamsSchema = z.object({ empresaId: z.string().uuid() });
const QuerySchema = z.object({ nome: z.string().trim().min(2).max(80).default('') });

export async function listarClientesDaEmpresa(req: AuthenticatedRequest, res: Response) {
  // 1. Validação de contrato na borda da API (Zod)
  const { empresaId } = ParamsSchema.parse(req.params);
  const { nome } = QuerySchema.parse(req.query);

  // 2. Autorização por escopo via token JWT validado (bloqueia IDOR / BOLA)
  const empresaIdAutenticada = req.usuario?.empresaId;
  if (!empresaIdAutenticada || empresaIdAutenticada !== empresaId) {
    return res.status(403).json({ erro: 'Acesso negado ao escopo desta empresa.' });
  }

  // 3. Consulta parametrizada ($1, $2) e seleção mínima de colunas (LGPD)
  const sql = `
    SELECT id, nome_completo, cidade, status_conta
    FROM clientes
    WHERE empresa_id = $1
      AND nome_completo ILIKE $2
    ORDER BY nome_completo ASC
    LIMIT 50;
  `;

  const { rows } = await pool.query(sql, [empresaIdAutenticada, `%${nome}%`]);

  // 4. Resposta limpa sem segredos ou chaves privadas
  return res.status(200).json({ dados: rows });
}
