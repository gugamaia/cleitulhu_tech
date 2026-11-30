import { Response } from 'express';
import { pool } from './database/pool.js';
import {
  atualizarStatusCliente,
  buscarClientePorEmail,
  buscarClientePorTermo,
  listarClientesAtendimento,
} from './repositories/clienteRepository.js';
import { AuthenticatedRequest, listarClientesDaEmpresa } from './routes/clientesSafeController.js';

function criarMockResponse() {
  let statusCode = 200;
  let body: unknown = null;

  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      body = payload;
      return this;
    },
  } as unknown as Response;

  return { res, resultado: () => ({ statusCode, body }) };
}

async function executarDemonstracao() {
  console.log('====================================================================');
  console.log(' CLEITHULHU TECH | DEMONSTRACAO PRATICA DE CONTROLES DEFENSIVOS');
  console.log('====================================================================\n');

  try {
    // 1. Consulta legítima com validação Zod + Query Parametrizada ($1)
    const clienteLegitimo = await buscarClientePorEmail('cliente.teste@cleithulhu.local');
    console.log('[CONTROLE C2 - TESTE 1] Busca legitima por e-mail:');
    console.log('  Resultado:', clienteLegitimo, '\n');

    // 2. Tentativa de SQL Injection tratada como texto literal ($1)
    const payloadSqli = "' OR '1'='1' --";
    const resultadoSqli = await buscarClientePorTermo(payloadSqli);
    console.log(`[CONTROLE C2 - TESTE 2] Payload SQLi testado (${payloadSqli}):`);
    console.log(`  Registros retornados: ${resultadoSqli.length} (Ataque neutralizado!)\n`);

    // 3. Validação de borda com Zod rejeitando entrada malformada antes do banco
    console.log('[CONTROLE C2 - TESTE 3] Validacao de schema Zod na borda da API:');
    try {
      await buscarClientePorEmail("invasor' OR 1=1--");
    } catch {
      console.log('  Bloqueado pelo Zod antes de consultar o PostgreSQL!\n');
    }

    // 4. Mascaramento de CPF via View (LGPD - Confidencialidade)
    const listaSuporte = await listarClientesAtendimento();
    console.log('[CONTROLE C1 - TESTE 4] Consulta na view vw_clientes_atendimento (LGPD):');
    console.table(listaSuporte);

    // 5. Trilha de auditoria via Trigger (session_user = cleithulhu_app)
    if (clienteLegitimo) {
      await atualizarStatusCliente(clienteLegitimo.id, 'EM_REVISAO');
      const { rows: logs } = await pool.query(
        'SELECT cliente_id, operacao, usuario_banco, executado_em FROM auditoria_clientes ORDER BY id DESC LIMIT 1;'
      );
      console.log('[CONTROLE C1 - TESTE 5A] Registro gravado automaticamente pela trigger de auditoria:');
      console.log(' ', logs[0], '\n');
    }

    // 6. Bloqueio de Menor Privilégio (DROP TABLE recusado)
    console.log('[CONTROLE C1 - TESTE 5B] Tentativa de DROP TABLE pela role cleithulhu_app:');
    try {
      await pool.query('DROP TABLE clientes;');
    } catch (erroPg: unknown) {
      const msg = erroPg instanceof Error ? erroPg.message : String(erroPg);
      console.log(`  BLOQUEADO PELO POSTGRESQL -> ${msg}\n`);
    }

    // 7. Code Review de Emergência: Bloqueio de IDOR/BOLA + Resposta Mínima (LGPD)
    const empresaA = '11111111-1111-4111-8111-111111111111';
    const empresaB = '22222222-2222-4222-8222-222222222222';

    console.log('[CODE REVIEW - TESTE 6A] Tentativa de IDOR (Usuario da Empresa A acessando Empresa B):');
    const mockIdor = criarMockResponse();
    await listarClientesDaEmpresa(
      {
        params: { empresaId: empresaB },
        query: { nome: 'Estaleiro' },
        usuario: { id: 'usr-01', empresaId: empresaA },
      } as unknown as AuthenticatedRequest,
      mockIdor.res
    );
    console.log('  Resposta da API:', mockIdor.resultado(), '\n');

    console.log('[CODE REVIEW - TESTE 6B] Consulta autorizada no proprio escopo (sem CPF e sem API Key):');
    const mockOk = criarMockResponse();
    await listarClientesDaEmpresa(
      {
        params: { empresaId: empresaA },
        query: { nome: 'Marina' },
        usuario: { id: 'usr-01', empresaId: empresaA },
      } as unknown as AuthenticatedRequest,
      mockOk.res
    );
    console.log('  Resposta da API:', JSON.stringify(mockOk.resultado()), '\n');
  } finally {
    await pool.end();
  }
}

executarDemonstracao();
