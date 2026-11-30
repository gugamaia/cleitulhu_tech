import { z } from 'zod';
import { pool } from '../database/pool.js';

const EmailBuscaSchema = z.string().trim().email('Formato de e-mail invalido.').max(120);
const TermoLivreSchema = z.string().trim().min(3).max(120);
const StatusContaSchema = z.enum(['ATIVO', 'SUSPENSO', 'EM_REVISAO']);

export interface ClienteResumo {
  id: string;
  nome_completo: string;
  status_conta: string;
}

export interface ClienteAtendimento {
  id: string;
  nome_completo: string;
  cpf_mascarado: string;
  cidade: string;
  status_conta: string;
}

export async function buscarClientePorEmail(emailInput: unknown): Promise<ClienteResumo | null> {
  const emailValidado = EmailBuscaSchema.parse(emailInput);

  const sql = `
    SELECT id, nome_completo, status_conta
    FROM clientes
    WHERE email = $1
    LIMIT 1;
  `;

  const { rows } = await pool.query<ClienteResumo>(sql, [emailValidado]);
  return rows[0] ?? null;
}

export async function buscarClientePorTermo(termoInput: unknown): Promise<ClienteResumo[]> {
  const termoValidado = TermoLivreSchema.parse(termoInput);

  const sql = `
    SELECT id, nome_completo, status_conta
    FROM clientes
    WHERE email = $1 OR nome_completo = $1
    LIMIT 10;
  `;

  const { rows } = await pool.query<ClienteResumo>(sql, [termoValidado]);
  return rows;
}

export async function listarClientesAtendimento(): Promise<ClienteAtendimento[]> {
  const sql = `
    SELECT id, nome_completo, cpf_mascarado, cidade, status_conta
    FROM vw_clientes_atendimento
    ORDER BY nome_completo ASC;
  `;

  const { rows } = await pool.query<ClienteAtendimento>(sql);
  return rows;
}

export async function atualizarStatusCliente(clienteId: string, novoStatus: unknown): Promise<void> {
  const statusValidado = StatusContaSchema.parse(novoStatus);

  const sql = `
    UPDATE clientes
    SET status_conta = $1
    WHERE id = $2;
  `;

  await pool.query(sql, [statusValidado, clienteId]);
}
