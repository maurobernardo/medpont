const db = require('./db');

const setupSchema = () => {
    const statements = [
        'ALTER TABLE pacientes ADD COLUMN IF NOT EXISTS distrito VARCHAR(100) NULL',
        'ALTER TABLE pacientes ADD COLUMN IF NOT EXISTS historico_clinico TEXT NULL',
        `CREATE TABLE IF NOT EXISTS paciente_alergias (
            id INT AUTO_INCREMENT PRIMARY KEY,
            paciente_id INT NOT NULL,
            alergeno VARCHAR(160) NOT NULL,
            gravidade ENUM('Leve','Moderada','Grave') NULL,
            reacao VARCHAR(160) NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_pa_paciente (paciente_id),
            CONSTRAINT fk_pa_paciente
                FOREIGN KEY (paciente_id) REFERENCES pacientes(id)
                ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS paciente_medicacao_ativa (
            id INT AUTO_INCREMENT PRIMARY KEY,
            paciente_id INT NOT NULL,
            nome_medicamento VARCHAR(160) NOT NULL,
            principio_ativo VARCHAR(160) NULL,
            dose VARCHAR(80) NULL,
            frequencia VARCHAR(80) NULL,
            inicio_em DATE NULL,
            fim_em DATE NULL,
            fonte ENUM('Paciente','Medico','Sistema') NOT NULL DEFAULT 'Paciente',
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_pma_paciente (paciente_id),
            CONSTRAINT fk_pma_paciente
                FOREIGN KEY (paciente_id) REFERENCES pacientes(id)
                ON DELETE CASCADE
        )`,
        'UPDATE pacientes SET distrito = provincia WHERE distrito IS NULL AND provincia IS NOT NULL',
        `CREATE TABLE IF NOT EXISTS pedido_consultas_online (
            id INT AUTO_INCREMENT PRIMARY KEY,
            paciente_id INT NOT NULL,
            tipo ENUM('presencial', 'online') NOT NULL,
            data_pretendida DATE NOT NULL,
            distrito VARCHAR(100) NOT NULL,
            provincia VARCHAR(100) NULL,
            triagem_json JSON NULL,
            resumo_triagem TEXT NULL,
            nivel_urgencia ENUM('Baixa', 'Media', 'Alta', 'Critica') NOT NULL DEFAULT 'Baixa',
            triagem_score INT NULL,
            fila_recomendada VARCHAR(40) NULL,
            estado ENUM('Pendente', 'Em atendimento', 'Concluida') NOT NULL DEFAULT 'Pendente',
            medico_id INT NULL,
            diagnostico_final TEXT NULL,
            consulta_id INT NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            actualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            concluida_em DATETIME NULL
        )`,
        `CREATE TABLE IF NOT EXISTS chat_mensagens (
            id INT AUTO_INCREMENT PRIMARY KEY,
            pedido_id INT NOT NULL,
            remetente_tipo ENUM('Paciente', 'Medico') NOT NULL,
            remetente_id INT NOT NULL,
            mensagem TEXT NOT NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS chat_consulta_mensagens (
            id INT AUTO_INCREMENT PRIMARY KEY,
            consulta_id INT NOT NULL,
            remetente_tipo ENUM('medico', 'paciente', 'utilizador') NOT NULL DEFAULT 'utilizador',
            nome_remetente VARCHAR(120) NOT NULL,
            mensagem TEXT NOT NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_chat_consulta_id (consulta_id),
            CONSTRAINT fk_chat_consulta
                FOREIGN KEY (consulta_id) REFERENCES consultas(id)
                ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS notificacoes (
            id INT AUTO_INCREMENT PRIMARY KEY,
            paciente_id INT NOT NULL,
            pedido_id INT NULL,
            tipo VARCHAR(60) NOT NULL,
            mensagem VARCHAR(255) NOT NULL,
            lida TINYINT(1) NOT NULL DEFAULT 0,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS receita_medicamentos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            receita_id INT NOT NULL,
            nome_medicamento VARCHAR(150) NOT NULL,
            forma_farmaceutica VARCHAR(50) NULL,
            dose_por_toma VARCHAR(50) NULL,
            frequencia_tipo ENUM('horario_dia','hora_especifica','intervalo_horas','condicionado') NULL,
            horarios_dia JSON NULL,
            hora_especifica TIME NULL,
            intervalo_horas INT NULL,
            condicao_toma VARCHAR(100) NULL,
            via_administracao VARCHAR(50) NULL,
            duracao_dias INT NULL,
            quantidade_total INT NULL,
            instrucoes_adicionais TEXT NULL,
            status_farmavida ENUM('Pendente','Disponivel','Parcial','Indisponivel','Dispensado') NOT NULL DEFAULT 'Pendente',
            FOREIGN KEY (receita_id) REFERENCES receitas(id) ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS episodios_clinicos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            paciente_id INT NOT NULL,
            consulta_id INT NULL,
            tipo VARCHAR(60) NOT NULL DEFAULT 'Ambulatorio',
            estado ENUM('Aberto','Encerrado') NOT NULL DEFAULT 'Aberto',
            motivo TEXT NULL,
            aberto_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            encerrado_em DATETIME NULL
        )`,
        `CREATE TABLE IF NOT EXISTS evolucoes_clinicas (
            id INT AUTO_INCREMENT PRIMARY KEY,
            episodio_id INT NOT NULL,
            medico_id INT NULL,
            nota TEXT NOT NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_evolucao_episodio (episodio_id)
        )`,
        `CREATE TABLE IF NOT EXISTS sinais_vitais (
            id INT AUTO_INCREMENT PRIMARY KEY,
            episodio_id INT NOT NULL,
            pressao_arterial VARCHAR(20) NULL,
            frequencia_cardiaca INT NULL,
            temperatura DECIMAL(4,1) NULL,
            saturacao_o2 INT NULL,
            glicemia DECIMAL(6,2) NULL,
            peso DECIMAL(6,2) NULL,
            altura DECIMAL(4,2) NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_sv_episodio (episodio_id)
        )`,
        `CREATE TABLE IF NOT EXISTS anexos_clinicos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            episodio_id INT NOT NULL,
            nome VARCHAR(160) NOT NULL,
            tipo VARCHAR(60) NULL,
            url TEXT NOT NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_anexo_episodio (episodio_id)
        )`,
        `CREATE TABLE IF NOT EXISTS teleconsulta_anexos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            pedido_id INT NOT NULL,
            remetente_tipo ENUM('Paciente','Medico') NOT NULL,
            remetente_id INT NOT NULL,
            nome VARCHAR(160) NOT NULL,
            mime VARCHAR(80) NULL,
            path TEXT NOT NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_ta_pedido (pedido_id)
        )`,
        `CREATE TABLE IF NOT EXISTS exames_pedidos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            episodio_id INT NOT NULL,
            medico_id INT NULL,
            tipo VARCHAR(80) NOT NULL,
            prioridade ENUM('Rotina','Urgente','Critico') NOT NULL DEFAULT 'Rotina',
            observacoes TEXT NULL,
            estado ENUM('Pendente','Em processamento','Concluido') NOT NULL DEFAULT 'Pendente',
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_ep_episodio (episodio_id),
            CONSTRAINT fk_ep_episodio
                FOREIGN KEY (episodio_id) REFERENCES episodios_clinicos(id)
                ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS exames_resultados (
            id INT AUTO_INCREMENT PRIMARY KEY,
            pedido_id INT NOT NULL,
            resumo TEXT NULL,
            valores_json JSON NULL,
            anexo_url TEXT NULL,
            critico TINYINT(1) NOT NULL DEFAULT 0,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_er_pedido (pedido_id),
            CONSTRAINT fk_er_pedido
                FOREIGN KEY (pedido_id) REFERENCES exames_pedidos(id)
                ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS farmacia_hospitalar_medicamentos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(160) NOT NULL,
            principio_ativo VARCHAR(160) NULL,
            forma_farmaceutica VARCHAR(60) NULL,
            dosagem VARCHAR(60) NULL,
            lote VARCHAR(80) NULL,
            validade DATE NULL,
            quantidade INT NOT NULL DEFAULT 0,
            servico_destino VARCHAR(120) NULL,
            preco_referencia DECIMAL(12,2) NULL,
            ativo TINYINT(1) NOT NULL DEFAULT 1,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            actualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS farmacia_hospitalar_movimentos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            medicamento_id INT NULL,
            receita_id INT NULL,
            paciente_id INT NULL,
            tipo ENUM('dispensa','entrada','ajuste') NOT NULL DEFAULT 'dispensa',
            quantidade INT NOT NULL,
            nome_linha_receita VARCHAR(200) NULL,
            lote VARCHAR(80) NULL,
            observacao VARCHAR(255) NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_fh_mov_receita (receita_id),
            INDEX idx_fh_mov_medicamento (medicamento_id),
            INDEX idx_fh_mov_paciente (paciente_id),
            CONSTRAINT fk_fh_mov_medicamento
                FOREIGN KEY (medicamento_id) REFERENCES farmacia_hospitalar_medicamentos(id)
                ON DELETE SET NULL,
            CONSTRAINT fk_fh_mov_receita
                FOREIGN KEY (receita_id) REFERENCES receitas(id)
                ON DELETE SET NULL,
            CONSTRAINT fk_fh_mov_paciente
                FOREIGN KEY (paciente_id) REFERENCES pacientes(id)
                ON DELETE SET NULL
        )`
    ];

    statements.forEach((sql) => {
        db.query(sql, (err) => {
            if (err) {
                console.error('Erro ao preparar schema:', err.message);
            }
        });
    });

    db.query('ALTER TABLE pedido_consultas_online ADD COLUMN IF NOT EXISTS distrito VARCHAR(100) NULL', (err) => {
        if (err) console.error('Erro ao preparar coluna distrito em pedidos:', err.message);
        db.query('ALTER TABLE pedido_consultas_online ADD COLUMN IF NOT EXISTS triagem_score INT NULL', () => {});
        db.query('ALTER TABLE pedido_consultas_online ADD COLUMN IF NOT EXISTS fila_recomendada VARCHAR(40) NULL', () => {});
        db.query('ALTER TABLE pedido_consultas_online MODIFY COLUMN provincia VARCHAR(100) NULL', () => {});
        db.query(
            `SELECT COUNT(*) AS total
             FROM information_schema.columns
             WHERE table_schema = DATABASE()
             AND table_name = 'pedido_consultas_online'
             AND column_name = 'provincia'`,
            (checkErr, rows) => {
                if (checkErr) return console.error('Erro ao verificar coluna provincia em pedidos:', checkErr.message);
                if (!rows[0]?.total) return;
                db.query(
                    'UPDATE pedido_consultas_online SET distrito = provincia WHERE distrito IS NULL AND provincia IS NOT NULL',
                    (err2) => {
                        if (err2) console.error('Erro ao migrar provincia para distrito em pedidos:', err2.message);
                        db.query(
                            'UPDATE pedido_consultas_online SET provincia = distrito WHERE provincia IS NULL AND distrito IS NOT NULL',
                            () => {}
                        );
                    }
                );
            }
        );
    });

    db.query(
        `ALTER TABLE receita_medicamentos
         ADD COLUMN IF NOT EXISTS status_farmavida ENUM('Pendente','Disponivel','Parcial','Indisponivel','Dispensado') NOT NULL DEFAULT 'Pendente'`,
        (err) => {
            if (err) console.error('Erro ao preparar coluna status_farmavida em receita_medicamentos:', err.message);
        }
    );

    // Garante estrutura completa mesmo quando a tabela foi criada manualmente com colunas faltantes.
    const ajustesReceitaMedicamentos = [
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS forma_farmaceutica VARCHAR(50) NULL',
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS dose_por_toma VARCHAR(50) NULL',
        "ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS frequencia_tipo ENUM('horario_dia','hora_especifica','intervalo_horas','condicionado') NULL",
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS horarios_dia JSON NULL',
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS hora_especifica TIME NULL',
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS intervalo_horas INT NULL',
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS condicao_toma VARCHAR(100) NULL',
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS via_administracao VARCHAR(50) NULL',
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS duracao_dias INT NULL',
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS quantidade_total INT NULL',
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS instrucoes_adicionais TEXT NULL',
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS farmavida_medicamento_id INT NULL',
        "ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS medicamento_ref_farmacia_id VARCHAR(40) NULL",
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS medicamento_ref_id INT NULL',
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS unidades_por_embalagem INT NULL'
    ];
    ajustesReceitaMedicamentos.forEach((sql) => {
        db.query(sql, (err) => {
            if (err) console.error('Erro ao ajustar estrutura receita_medicamentos:', err.message);
        });
    });

    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS valor_estimado_farmacia DECIMAL(12,2) NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar valor_estimado_farmacia em receitas:', err.message);
        }
    );
    db.query(
        "ALTER TABLE receitas ADD COLUMN IF NOT EXISTS moeda_estimativa VARCHAR(10) NULL DEFAULT 'MZN'",
        (err) => {
            if (err) console.error('Erro ao adicionar moeda_estimativa em receitas:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS pagamento_farmavida_status VARCHAR(24) NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar pagamento_farmavida_status em receitas:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS pagamento_farmavida_em DATETIME NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar pagamento_farmavida_em em receitas:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS farmavida_venda_medpont_id INT NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar farmavida_venda_medpont_id em receitas:', err.message);
        }
    );
    db.query(
        "ALTER TABLE consultas ADD COLUMN IF NOT EXISTS status_online ENUM('Agendada','Em curso','Encerrada') NOT NULL DEFAULT 'Agendada'",
        (err) => {
            if (err) console.error('Erro ao adicionar status_online em consultas:', err.message);
        }
    );
    db.query(
        'ALTER TABLE consultas ADD COLUMN IF NOT EXISTS encerrada_em DATETIME NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar encerrada_em em consultas:', err.message);
        }
    );
    db.query(
        "ALTER TABLE consultas ADD COLUMN IF NOT EXISTS prioridade ENUM('Baixa','Media','Alta','Critica') NOT NULL DEFAULT 'Media'",
        (err) => {
            if (err) console.error('Erro ao adicionar prioridade em consultas:', err.message);
        }
    );
    db.query(
        'ALTER TABLE consultas ADD COLUMN IF NOT EXISTS especialidade VARCHAR(120) NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar especialidade em consultas:', err.message);
        }
    );
    db.query(
        'ALTER TABLE consultas ADD COLUMN IF NOT EXISTS sla_limite_em DATETIME NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar sla_limite_em em consultas:', err.message);
        }
    );
    db.query(
        'ALTER TABLE consultas ADD COLUMN IF NOT EXISTS no_show TINYINT(1) NOT NULL DEFAULT 0',
        (err) => {
            if (err) console.error('Erro ao adicionar no_show em consultas:', err.message);
        }
    );
    db.query(
        'ALTER TABLE consultas ADD COLUMN IF NOT EXISTS reagendada_de INT NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar reagendada_de em consultas:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS preco_unitario_estimado DECIMAL(12,2) NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar preco_unitario_estimado:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS subtotal_estimado DECIMAL(12,2) NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar subtotal_estimado:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS quantidade_valorada INT NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar quantidade_valorada:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receita_medicamentos ADD COLUMN IF NOT EXISTS frequencia_label VARCHAR(120) NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar frequencia_label:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS diagnostico_principal TEXT NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar diagnostico_principal:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS observacoes_clinicas TEXT NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar observacoes_clinicas:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS gravidade VARCHAR(24) NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar gravidade:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS tipo_receita VARCHAR(24) NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar tipo_receita:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS proxima_consulta DATE NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar proxima_consulta:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS notas_farmaceutico TEXT NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar notas_farmaceutico:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS farmacia_escolhida_id VARCHAR(40) NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar farmacia_escolhida_id:', err.message);
        }
    );
    db.query(
        'ALTER TABLE receitas ADD COLUMN IF NOT EXISTS pagamento_valor_registado DECIMAL(12,2) NULL',
        (err) => {
            if (err) console.error('Erro ao adicionar pagamento_valor_registado:', err.message);
        }
    );
};

module.exports = setupSchema;
