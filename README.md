# Cleithulhu Tech - Implementação de Controles de Segurança

Repositório de apoio técnico do projeto **SCTEC: Aperfeiçoar - Segurança da Informação [T1]**. Contém os scripts SQL e os módulos em TypeScript utilizados para mitigar as falhas de acesso, injeção de SQL e exposição de dados identificadas na operação da **Cleithulhu Tech**.

## Escopo Técnico

As implementações cobrem três frentes principais:

1. **Banco de Dados (`PostgreSQL 18`):** segregação de privilégios com a role `cleithulhu_app` (`NOSUPERUSER`, sem permissão de `DELETE`, `TRUNCATE` ou `DROP`), mascaramento de CPF via view (`vw_clientes_atendimento`) para atendimento e trilha de auditoria via trigger gravando o usuário real da sessão (`session_user`).
2. **Camada de Aplicação (`Node.js` / `TypeScript`):** validação de contratos na borda com **Zod**, verificação de escopo por locatário (`empresaId`) via token JWT para bloquear falhas de IDOR/BOLA e consultas parametrizadas (`$1`, `$2`) com o driver `pg`.
3. **Gestão de Segredos (`Git` / `AWS`):** bloqueio de arquivos `.env`, chaves privadas e dumps no `.gitignore`, manutenção de template fictício em `.env.example` e carregamento de credenciais em produção pelo AWS Secrets Manager.

## Estrutura de Diretórios

```text
cleithulhu_tech/
├── sql/
│   └── 01_setup_banco_e_seguranca.sql   # DDL, carga fictícia (14 clientes), view LGPD, trigger e role restrita
├── src/
│   ├── config/
│   │   └── env.ts                       # Validação de variáveis de ambiente na inicialização (Zod)
│   ├── database/
│   │   └── pool.ts                      # Pool de conexão PostgreSQL com configuração de SSL/TLS
│   ├── repositories/
│   │   └── clienteRepository.ts         # Consultas parametrizadas e leitura da view mascarada
│   ├── routes/
│   │   └── clientesSafeController.ts    # Controller refatorado do Code Review (Zod + JWT + seleção mínima)
│   └── demo.ts                          # Script de validação dos controles e simulação de ataques
├── .env.example                         # Modelo de configuração local com credenciais fictícias
├── .gitignore                           # Regras de exclusão de arquivos sensíveis do versionamento
├── package.json
└── tsconfig.json
```

## Pré-requisitos

* Node.js 20 ou superior
* PostgreSQL 16 ou superior (testado na versão 18)
* Git

## Configuração e Execução Local

1. Clone o repositório e instale as dependências:

```bash
git clone https://github.com/SEU-USUARIO/cleithulhu-tech-security.git
cd cleithulhu-tech-security
npm install
```

2. Crie o arquivo `.env` local a partir do modelo:

```bash
cp .env.example .env
```

Valores esperados para o ambiente de desenvolvimento:

```env
DATABASE_URL=postgresql://cleithulhu_app:SENHA_FICTICIA_LOCAL@localhost:5432/cleithulhu_dev
DB_SSL=false
AWS_REGION=sa-east-1
PIX_CLIENT_ID=substituir_via_aws_secrets_manager_em_producao
PIX_CLIENT_SECRET=substituir_via_aws_secrets_manager_em_producao
```

3. Crie o banco de desenvolvimento e aplique o script de estrutura e permissões:

```bash
psql -U postgres -c "CREATE DATABASE cleithulhu_dev;"
psql -U postgres -d cleithulhu_dev -f sql/01_setup_banco_e_seguranca.sql
```

4. Confirme que o arquivo `.env` está ignorado pelo Git e execute a suíte de demonstração:

```bash
git status --ignored -s
npm run demo
```

## Cenários Cobertos no `npm run demo`

* **Busca legítima por e-mail:** validação de formato com Zod e consulta parametrizada (`$1`) retornando apenas `id`, `nome_completo` e `status_conta`.
* **Tentativa de SQL Injection (`' OR '1'='1' --`):** parâmetro tratado como string literal pelo driver `pg`, retornando `0` registros.
* **Rejeição na borda da API:** payload malformado bloqueado pelo Zod antes da abertura de conexão com o banco.
* **Minimização de dados (LGPD):** consulta na view `vw_clientes_atendimento` exibindo os 14 clientes cadastrados com CPF parcialmente ocultado (`***.456.789-**`).
* **Auditoria de alterações:** execução de `UPDATE` registrando automaticamente `cliente_id`, `operacao` e `usuario_banco` (`cleithulhu_app`) na tabela `auditoria_clientes`.
* **Restrição de privilégios (DDL):** tentativa de `DROP TABLE clientes` recusada pelo PostgreSQL por ausência de permissão de proprietário.
* **Bloqueio de IDOR/BOLA (`clientesSafeController.ts`):** requisição autenticada na Empresa A tentando consultar o `:empresaId` da Empresa B rejeitada com `HTTP 403`; requisição no próprio escopo retornando `HTTP 200` sem dados sensíveis ou chaves de integração.

## Observação sobre Dados

Todos os CPFs, e-mails, UUIDs e senhas utilizados nos scripts deste repositório são fictícios e servem apenas para testes locais.

## Autor

**Gustavo J. V. Maia** - Desenvolvedor Back-end  
Orientação: Prof. Rafael Henrique Aguiar (SCTEC: Aperfeiçoar - Segurança da Informação [T1])
