const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
require('dotenv').config();
/* Hora de MoÃ§ambique para logs e datas em Node (alinhado com SET time_zone no MySQL). */
if (!process.env.TZ) process.env.TZ = 'Africa/Maputo';
const setupSchema = require('./config/schemaSetup');
const { iniciarSincronizacaoAutomatica } = require('./services/farmavidaSyncService');
const consultaController = require('./controllers/consultaController');
const db = require('./config/db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
});
const historicoSalas = new Map();

const dbQuery = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.query(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
    });

const carregarHistoricoSala = async (consultaId) => {
    const rows = await dbQuery(
        `SELECT consulta_id, mensagem, nome_remetente, remetente_tipo, criado_em
         FROM chat_consulta_mensagens
         WHERE consulta_id = ?
         ORDER BY id ASC
         LIMIT 100`,
        [consultaId]
    );
    return (rows || []).map((r) => ({
        consulta_id: String(r.consulta_id),
        mensagem: r.mensagem,
        nome: r.nome_remetente,
        remetenteTipo: r.remetente_tipo,
        criado_em: r.criado_em,
    }));
};

const persistirMensagemSala = async (msg) => {
    await dbQuery(
        `INSERT INTO chat_consulta_mensagens (consulta_id, remetente_tipo, nome_remetente, mensagem)
         VALUES (?, ?, ?, ?)`,
        [
            Number.parseInt(String(msg.consulta_id), 10),
            String(msg.remetenteTipo || 'utilizador').toLowerCase(),
            String(msg.nome || 'Participante').trim(),
            String(msg.mensagem || ''),
        ]
    );
};

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Rotas
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/integracao/farmavida', require('./routes/integracaoFarmavidaRoutes'));
app.use('/api/integracao/farmacias', require('./routes/integracaoFarmaciasRoutes'));
app.use('/api/pacientes', require('./routes/pacienteRoutes'));
app.use('/api/medicos', require('./routes/medicoRoutes'));
app.use('/api/consultas', require('./routes/consultaRoutes'));
app.use('/api/ehr', require('./routes/ehrRoutes'));
app.use('/api/receitas', require('./routes/receitaRoutes'));
app.use('/api/consultas-online', require('./routes/consultaOnlineRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/relatorios', require('./routes/relatorioRoutes'));
app.use('/api/farmacia-hospitalar', require('./routes/farmaciaHospitalarRoutes'));

setupSchema();
iniciarSincronizacaoAutomatica();

io.on('connection', (socket) => {
    socket.on('entrar_consulta', async (payload = {}) => {
        const consultaId = String(payload.consulta_id || '').trim();
        if (!consultaId) return;
        const room = `consulta_${consultaId}`;
        const nome = String(payload.nome || 'Participante').trim();
        const remetenteTipo = String(payload.remetenteTipo || payload.papel || 'utilizador').trim().toLowerCase();

        socket.data.consultaId = consultaId;
        socket.data.nome = nome;
        socket.data.remetenteTipo = remetenteTipo;
        socket.join(room);

        if (remetenteTipo === 'medico') {
            try {
                await consultaController.marcarEmCurso(consultaId);
            } catch (e) {
                // NÃ£o quebrar a entrada na sala por falha de atualizaÃ§Ã£o de estado.
            }
        }

        try {
            const historico = await carregarHistoricoSala(consultaId);
            historicoSalas.set(consultaId, historico);
            socket.emit('historico_mensagens', historico);
        } catch (_) {
            const historico = historicoSalas.get(consultaId) || [];
            socket.emit('historico_mensagens', historico);
        }
    });

    socket.on('mensagem_consulta', async (payload = {}) => {
        const consultaId = String(payload.consulta_id || socket.data.consultaId || '').trim();
        if (!consultaId) return;
        const room = `consulta_${consultaId}`;
        const mensagem = String(payload.mensagem || '').trim();
        if (!mensagem) return;
        const data = {
            consulta_id: consultaId,
            mensagem,
            nome: String(payload.nome || socket.data.nome || 'Participante').trim(),
            remetenteTipo: String(payload.remetenteTipo || socket.data.remetenteTipo || 'utilizador').trim().toLowerCase(),
            criado_em: new Date().toISOString(),
        };

        const arr = historicoSalas.get(consultaId) || [];
        arr.push(data);
        historicoSalas.set(consultaId, arr.slice(-100));
        try {
            await persistirMensagemSala(data);
        } catch (_) {
            // Se falhar persistÃªncia, ainda mantÃ©m chat em tempo real.
        }

        io.to(room).emit('receber_mensagem', data);
    });

    socket.on('encerrar_consulta', (payload = {}) => {
        const consultaId = String(payload.consulta_id || socket.data.consultaId || '').trim();
        if (!consultaId) return;
        const room = `consulta_${consultaId}`;
        io.to(room).emit('consulta_encerrada', { consulta_id: consultaId, encerrada_em: new Date().toISOString() });
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor MedPont a correr na porta ${PORT}`);
});
