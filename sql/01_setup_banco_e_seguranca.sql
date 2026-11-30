-- ============================================================================
-- Cleithulhu Tech - Implantação de Segurança no PostgreSQL 18
-- Controles: Menor Privilégio (C1), Mascaramento LGPD e Trilha de Auditoria
-- ============================================================================

DROP TRIGGER IF EXISTS trg_auditoria_clientes ON clientes;
DROP FUNCTION IF EXISTS fn_registrar_auditoria_cliente();
DROP VIEW IF EXISTS vw_clientes_atendimento;
DROP TABLE IF EXISTS auditoria_clientes;
DROP TABLE IF EXISTS pagamentos_pix;
DROP TABLE IF EXISTS pedidos;
DROP TABLE IF EXISTS clientes;

CREATE TABLE clientes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    empresa_id UUID NOT NULL,
    nome_completo VARCHAR(120) NOT NULL,
    email VARCHAR(160) UNIQUE NOT NULL,
    cpf VARCHAR(14) NOT NULL,
    cidade VARCHAR(80) NOT NULL,
    status_conta VARCHAR(20) NOT NULL DEFAULT 'ATIVO'
);

CREATE TABLE pedidos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cliente_id UUID NOT NULL REFERENCES clientes(id),
    descricao_item VARCHAR(160) NOT NULL,
    valor_total NUMERIC(10, 2) NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE pagamentos_pix (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pedido_id UUID NOT NULL REFERENCES pedidos(id),
    txid VARCHAR(64) UNIQUE NOT NULL,
    status_pagamento VARCHAR(20) NOT NULL DEFAULT 'LIQUIDADO',
    liquidado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tabela e função de auditoria registrando o usuário real da sessão (session_user)
CREATE TABLE auditoria_clientes (
    id BIGSERIAL PRIMARY KEY,
    cliente_id UUID NOT NULL,
    operacao VARCHAR(10) NOT NULL,
    usuario_banco NAME NOT NULL DEFAULT session_user,
    executado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION fn_registrar_auditoria_cliente()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO auditoria_clientes (cliente_id, operacao, usuario_banco)
    VALUES (NEW.id, TG_OP, session_user);
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auditoria_clientes
AFTER INSERT OR UPDATE ON clientes
FOR EACH ROW EXECUTE FUNCTION fn_registrar_auditoria_cliente();

-- Carga inicial fictícia (8 clientes na Empresa A e 6 clientes na Empresa B)
INSERT INTO clientes (empresa_id, nome_completo, email, cpf, cidade, status_conta)
VALUES
    ('11111111-1111-4111-8111-111111111111', 'Marina Pescados Ltda', 'cliente.teste@cleithulhu.local', '123.456.789-00', 'Florianopolis', 'ATIVO'),
    ('11111111-1111-4111-8111-111111111111', 'Camarao & Cia Comercio', 'compras@camaraocia.local', '234.567.890-12', 'Sao Jose', 'ATIVO'),
    ('11111111-1111-4111-8111-111111111111', 'Ostras da Ilha Gourmet', 'contato@ostrasdailha.local', '345.678.901-23', 'Palhoca', 'ATIVO'),
    ('11111111-1111-4111-8111-111111111111', 'Bistro Mares do Sul', 'pedidos@maresdosul.local', '456.789.012-34', 'Biguacu', 'ATIVO'),
    ('11111111-1111-4111-8111-111111111111', 'Peixaria Costa Leste', 'financeiro@costa-leste.local', '567.890.123-45', 'Governador Celso Ramos', 'ATIVO'),
    ('11111111-1111-4111-8111-111111111111', 'Emporio Frutos do Mar', 'suprimentos@emporiomar.local', '678.901.234-56', 'Tijucas', 'ATIVO'),
    ('11111111-1111-4111-8111-111111111111', 'Restaurante Anzol Dourado', 'gerencia@anzoldourado.local', '789.012.345-67', 'Garopaba', 'ATIVO'),
    ('11111111-1111-4111-8111-111111111111', 'Pescados Ponta do Coral', 'logistica@pontadocoral.local', '890.123.456-78', 'Imbituba', 'SUSPENSO'),
    ('22222222-2222-4222-8222-222222222222', 'Estaleiro Ilha Sul', 'contato.nautico@cleithulhu.local', '987.654.321-11', 'Itajai', 'ATIVO'),
    ('22222222-2222-4222-8222-222222222222', 'Maricultura Atlantica', 'financeiro@maricultura.local', '876.543.210-99', 'Navegantes', 'ATIVO'),
    ('22222222-2222-4222-8222-222222222222', 'Nautica Porto Belo Ltda', 'operacoes@nauticaportobelo.local', '765.432.109-88', 'Porto Belo', 'ATIVO'),
    ('22222222-2222-4222-8222-222222222222', 'Suprimentos Maritimos SC', 'compras@suprimentossc.local', '654.321.098-77', 'Balneario Camboriu', 'ATIVO'),
    ('22222222-2222-4222-8222-222222222222', 'Doca Norte Pescados', 'atendimento@docanorte.local', '543.210.987-66', 'Penha', 'ATIVO'),
    ('22222222-2222-4222-8222-222222222222', 'Armador Baia Babitonga', 'frota@baiababitonga.local', '432.109.876-55', 'Sao Francisco do Sul', 'ATIVO');

-- View com mascaramento de CPF para atendimento (Minimização LGPD)
CREATE OR REPLACE VIEW vw_clientes_atendimento AS
SELECT
    id,
    nome_completo,
    CONCAT('***.', SUBSTRING(cpf FROM 5 FOR 3), '.', SUBSTRING(cpf FROM 9 FOR 3), '-**') AS cpf_mascarado,
    cidade,
    status_conta
FROM clientes;

-- Aplicação do Menor Privilégio (Role cleithulhu_app)
REVOKE ALL ON DATABASE cleithulhu_dev FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM PUBLIC;

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'cleithulhu_app') THEN
        CREATE ROLE cleithulhu_app WITH
            LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT
            CONNECTION LIMIT 30
            PASSWORD 'SENHA_FICTICIA_LOCAL';
    ELSE
        ALTER ROLE cleithulhu_app WITH
            LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT
            CONNECTION LIMIT 30
            PASSWORD 'SENHA_FICTICIA_LOCAL';
    END IF;
END
$$;

GRANT CONNECT ON DATABASE cleithulhu_dev TO cleithulhu_app;
GRANT USAGE ON SCHEMA public TO cleithulhu_app;
GRANT SELECT, INSERT, UPDATE ON TABLE clientes, pedidos, pagamentos_pix TO cleithulhu_app;
GRANT SELECT ON vw_clientes_atendimento, auditoria_clientes TO cleithulhu_app;
REVOKE DELETE, TRUNCATE ON TABLE clientes, pedidos, pagamentos_pix, auditoria_clientes FROM cleithulhu_app;
