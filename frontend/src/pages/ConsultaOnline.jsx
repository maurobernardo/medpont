import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { MessageCircle, Plus, Send, Trash2, Video, FileText, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, Input, PageHeader, PageShell, PrimaryButton, Select, Textarea } from '../components/ui';
import { theme } from '../styles/theme';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const FORMAS = [
    'Comprimido',
    'Cápsula',
    'Xarope',
    'Injectável',
    'Creme',
    'Gotas',
    'Supositório',
    'Outro',
];

const FREQUENCIAS = [
    '1x por dia',
    '2x por dia',
    '3x por dia',
    '4x por dia',
    'De 6 em 6 horas',
    'De 8 em 8 horas',
    'De 12 em 12 horas',
    'Conforme necessário',
];

const VIAS = ['Oral', 'Injectável', 'Tópica', 'Sublingual', 'Rectal', 'Inalatória', 'Ocular'];

const CONDICOES = [
    'Em jejum',
    'Após refeição',
    'Durante refeição',
    'Antes de dormir',
    'Independente',
];

function emptyMedicamento() {
    return {
        nome_medicamento: '',
        catalogo_farmacia_id: '',
        catalogo_med_id: '',
        forma_farmaceutica: 'Comprimido',
        dose_por_toma: '',
        frequencia: '1x por dia',
        horarios: '',
        via_administracao: 'Oral',
        condicao_toma: 'Independente',
        duracao_dias: '',
        quantidade_total: 1,
        instrucoes_adicionais: '',
    };
}

function getSessao() {
    const usuario = JSON.parse(localStorage.getItem('usuario') || 'null');
    const paciente = JSON.parse(localStorage.getItem('paciente') || 'null');
    const tokenMedico = localStorage.getItem('token');
    const tokenPaciente = localStorage.getItem('token_paciente');
    /** Paciente em primeiro: mesmo com token de médico antigo na mesma conta de browser, entra como paciente. */
    const hasPacienteAuth = Boolean(tokenPaciente && paciente?.id);
    const medicoLogged = Boolean(tokenMedico && usuario?.perfil && usuario.perfil !== 'Admin');
    if (hasPacienteAuth) {
        return {
            isMedico: false,
            isPaciente: true,
            token: tokenPaciente,
            nome: paciente?.nome || 'Paciente',
            remetenteTipo: 'paciente',
        };
    }
    if (medicoLogged) {
        return {
            isMedico: true,
            isPaciente: false,
            token: tokenMedico,
            nome: usuario?.nome || 'Médico',
            remetenteTipo: 'medico',
        };
    }
    return { isMedico: false, isPaciente: false, token: '', nome: '', remetenteTipo: 'paciente' };
}

export default function ConsultaOnline() {
    const { id: consultaId } = useParams();
    const toast = useToast();
    const navigate = useNavigate();
    const [sala, setSala] = useState(null);
    const [loading, setLoading] = useState(true);
    const [mensagens, setMensagens] = useState([]);
    const [texto, setTexto] = useState('');
    const [enviandoReceita, setEnviandoReceita] = useState(false);
    const [catalogoFarmacias, setCatalogoFarmacias] = useState([]);
    const [pedidoId, setPedidoId] = useState(null);
    const [anexos, setAnexos] = useState([]);
    const [uploading, setUploading] = useState(false);
    const [sugestIdx, setSugestIdx] = useState(null);
    const [socketErro, setSocketErro] = useState('');
    const sessao = useMemo(() => getSessao(), []);
    const chatEndRef = useRef(null);
    const socketRef = useRef(null);

    const [clinico, setClinico] = useState({
        diagnostico_principal: '',
        observacoes_clinicas: '',
        gravidade: 'Leve',
        proxima_consulta: '',
        tipo_receita: 'Normal',
        notas_farmaceutico: '',
    });
    const [medicamentos, setMedicamentos] = useState([emptyMedicamento()]);

    const jitsiUrl = useMemo(() => `https://meet.jit.si/MedPont-Consulta-${consultaId}`, [consultaId]);

    useEffect(() => {
        if (!consultaId || !sessao.token) {
            navigate('/');
            return;
        }

        const headers = { Authorization: `Bearer ${sessao.token}` };
        let active = true;
        (async () => {
            try {
                const { data } = await api.get(`/consultas/${consultaId}/sala`, { headers });
                if (active && sessao.isPaciente && String(data.status_online) === 'Encerrada') {
                    toast.warning('Esta consulta já foi encerrada. Não é possível aceder novamente à videochamada.');
                    navigate('/paciente/portal');
                    return;
                }
                if (active) setSala(data);
            } catch (err) {
                toast.error(err.response?.data?.mensagem || 'Não foi possível abrir a sala da consulta.');
                navigate(sessao.isMedico ? '/dashboard' : '/paciente/portal');
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => {
            active = false;
        };
    }, [consultaId, navigate, sessao.isMedico, sessao.token, toast]);

    useEffect(() => {
        if (!sessao.isMedico || !sessao.token) return;
        api
            .get('/integracao/farmacias/medicamentos-catalogo', { headers: { Authorization: `Bearer ${sessao.token}` } })
            .then((r) => setCatalogoFarmacias(Array.isArray(r.data) ? r.data : []))
            .catch(() => setCatalogoFarmacias([]));
    }, [sessao.isMedico, sessao.token]);

    // Resolve pedido_id (para anexos) a partir do consulta_id.
    useEffect(() => {
        if (!consultaId || !sessao.token) return;
        const headers = { Authorization: `Bearer ${sessao.token}` };
        let active = true;
        (async () => {
            try {
                const r = await api.get(
                    sessao.isMedico ? '/consultas-online/pedidos/pendentes' : '/consultas-online/pedidos/me',
                    { headers }
                );
                const list = Array.isArray(r.data) ? r.data : [];
                const hit = list.find((p) => Number(p.consulta_id) === Number(consultaId));
                if (active) setPedidoId(hit?.id || null);
            } catch (_) {
                if (active) setPedidoId(null);
            }
        })();
        return () => {
            active = false;
        };
    }, [consultaId, sessao.isMedico, sessao.token]);

    const carregarAnexos = async (pid) => {
        if (!pid || !sessao.token) return;
        try {
            const headers = { Authorization: `Bearer ${sessao.token}` };
            const r = await api.get(`/consultas-online/pedidos/${pid}/anexos`, { headers });
            setAnexos(Array.isArray(r.data) ? r.data : []);
        } catch (_) {
            setAnexos([]);
        }
    };

    useEffect(() => {
        if (!pedidoId) return;
        carregarAnexos(pedidoId);
        const t = setInterval(() => carregarAnexos(pedidoId), 8000);
        return () => clearInterval(t);
    }, [pedidoId]);

    useEffect(() => {
        if (!consultaId || !sessao.token) return undefined;

        const socket = io(SOCKET_URL, {
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: Infinity,
            reconnectionDelay: 1200,
            reconnectionDelayMax: 6000,
        });
        socketRef.current = socket;

        socket.on('connect', () => {
            setSocketErro('');
            socket.emit('entrar_consulta', {
                consulta_id: consultaId,
                nome: sessao.nome,
                remetenteTipo: sessao.remetenteTipo,
            });
        });
        socket.on('connect_error', () => {
            setSocketErro('Chat em reconexão...');
        });
        socket.on('historico_mensagens', (arr = []) => {
            setMensagens(Array.isArray(arr) ? arr : []);
        });
        socket.on('receber_mensagem', (msg) => {
            setMensagens((prev) => [...prev, msg]);
        });
        socket.on('consulta_encerrada', () => {
            toast.success('Consulta encerrada.');
            navigate(sessao.isMedico ? '/dashboard' : '/paciente/portal');
        });

        return () => {
            socket.disconnect();
        };
    }, [consultaId, navigate, sessao.isMedico, sessao.nome, sessao.remetenteTipo, sessao.token, toast]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [mensagens]);

    const sugestoesPara = (nome, max = 12) => {
        const q = String(nome || '')
            .toLowerCase()
            .trim();
        if (q.length < 2) return [];
        return catalogoFarmacias
            .filter((c) => String(c.nome || '').toLowerCase().includes(q))
            .slice(0, max);
    };

    const enviarMensagem = () => {
        const conteudo = texto.trim();
        if (!conteudo || !socketRef.current) return;
        socketRef.current.emit('mensagem_consulta', {
            consulta_id: consultaId,
            mensagem: conteudo,
            nome: sessao.nome,
            remetenteTipo: sessao.remetenteTipo,
        });
        setTexto('');
    };

    const emitirReceitaEEncerrar = async () => {
        if (!sessao.isMedico || !sala) return;
        if (!clinico.diagnostico_principal.trim()) {
            toast.warning('Indique o diagnóstico principal.');
            return;
        }
        const linhas = medicamentos.filter((m) => m.nome_medicamento.trim() && m.dose_por_toma.trim());
        if (!linhas.length) {
            toast.warning('Adicione pelo menos um medicamento com nome e dose.');
            return;
        }

        setEnviandoReceita(true);
        const headers = { Authorization: `Bearer ${sessao.token}` };
        try {
            const payload = {
                consulta_id: sala.id,
                paciente_id: sala.paciente_id,
                medico_id: sala.medico_id,
                diagnostico_principal: clinico.diagnostico_principal.trim(),
                observacoes_clinicas: clinico.observacoes_clinicas?.trim() || null,
                gravidade: clinico.gravidade,
                proxima_consulta: clinico.proxima_consulta || null,
                tipo_receita: clinico.tipo_receita,
                notas_farmaceutico: clinico.notas_farmaceutico?.trim() || null,
                medicamentos: linhas.map((m) => {
                    const row = {
                        nome_medicamento: m.nome_medicamento.trim(),
                        forma_farmaceutica: m.forma_farmaceutica,
                        dose_por_toma: m.dose_por_toma.trim(),
                        frequencia: m.frequencia,
                        horarios: m.horarios?.trim() || '',
                        via_administracao: m.via_administracao,
                        condicao_toma: m.condicao_toma,
                        duracao_dias: m.duracao_dias !== '' ? Number(m.duracao_dias) : null,
                        quantidade_total: Number(m.quantidade_total) > 0 ? Number(m.quantidade_total) : 1,
                        instrucoes_adicionais: m.instrucoes_adicionais?.trim() || null,
                    };
                    if (m.catalogo_farmacia_id && m.catalogo_med_id) {
                        row.catalogo_farmacia_id = String(m.catalogo_farmacia_id).trim();
                        row.catalogo_med_id = Number.parseInt(String(m.catalogo_med_id), 10);
                    }
                    return row;
                }),
            };

            const res = await api.post('/receitas', payload, { headers });
            if (Array.isArray(res.data?.alertas) && res.data.alertas.length) {
                toast.warning(`Checks clínicos: ${res.data.alertas.map((a) => a.mensagem).join(' | ')}`, 9000);
            }

            await api.patch(`/consultas/${sala.id}/encerrar`, {}, { headers });
            socketRef.current?.emit('encerrar_consulta', { consulta_id: sala.id });
            toast.success('Receita emitida e consulta encerrada.');
            navigate('/dashboard');
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Falha ao emitir receita e encerrar consulta.');
        } finally {
            setEnviandoReceita(false);
        }
    };

    const uploadAnexo = async (file) => {
        if (!pedidoId || !file || !sessao.token) return;
        setUploading(true);
        try {
            const headers = { Authorization: `Bearer ${sessao.token}` };
            const formData = new FormData();
            formData.append('ficheiro', file);
            await api.post(`/consultas-online/pedidos/${pedidoId}/anexos`, formData, {
                headers: { ...headers, 'Content-Type': 'multipart/form-data' },
            });
            toast.success('Anexo carregado.');
            carregarAnexos(pedidoId);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao carregar anexo.');
        } finally {
            setUploading(false);
        }
    };

    if (loading) {
        return (
            <PageShell>
                <Card style={{ padding: 24 }}>A carregar consulta...</Card>
            </PageShell>
        );
    }

    return (
        <PageShell>
            <PageHeader
                title="Consulta Online"
                subtitle={sala ? `${sala.paciente_nome} â€¢ ${sala.medico_nome}` : 'Sala de teleconsulta MedPont'}
            />

            {pedidoId && (
                <Card style={{ marginBottom: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                        <div>
                            <div style={{ fontWeight: 800, color: theme.colors.text }}>Anexos da teleconsulta</div>
                            <div style={{ fontSize: 12, color: theme.colors.textMuted, marginTop: 4 }}>
                                Carregue PDFs/imagens para apoiar o diagnóstico (máx. 8MB).
                            </div>
                        </div>
                        <label style={{ cursor: uploading ? 'not-allowed' : 'pointer' }}>
                            <input
                                type="file"
                                style={{ display: 'none' }}
                                disabled={uploading}
                                onChange={(e) => uploadAnexo(e.target.files?.[0])}
                            />
                            <PrimaryButton disabled={uploading}>
                                <FileText size={16} style={{ marginRight: 8 }} />
                                {uploading ? 'A carregar...' : 'Carregar anexo'}
                            </PrimaryButton>
                        </label>
                    </div>

                    <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
                        {anexos.length ? (
                            anexos.slice(0, 8).map((a) => (
                                <div
                                    key={a.id}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 12,
                                        padding: '10px 12px',
                                        border: `1px solid ${theme.colors.border}`,
                                        borderRadius: 12,
                                        background: '#fbfdff',
                                    }}
                                >
                                    <div style={{ minWidth: 0 }}>
                                        <div
                                            style={{
                                                fontWeight: 700,
                                                color: theme.colors.text,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {a.nome}
                                        </div>
                                        <div style={{ fontSize: 12, color: theme.colors.textMuted, marginTop: 2 }}>
                                            {a.remetente_tipo} · {a.criado_em ? new Date(a.criado_em).toLocaleString() : ''}
                                        </div>
                                    </div>
                                    <a
                                        href={`${SOCKET_URL}${a.url || ''}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        style={{ fontWeight: 800, color: theme.colors.primary2, textDecoration: 'none' }}
                                    >
                                        Abrir
                                    </a>
                                </div>
                            ))
                        ) : (
                            <div style={{ fontSize: 13, color: theme.colors.textMuted }}>Nenhum anexo ainda.</div>
                        )}
                    </div>
                </Card>
            )}

            <div style={styles.topGrid}>
                <Card style={styles.videoCard}>
                    <div style={styles.blockTitle}>
                        <Video size={16} /> Videochamada (Jitsi)
                    </div>
                    <iframe
                        title="Sala de teleconsulta MedPont"
                        src={jitsiUrl}
                        style={styles.iframe}
                        allow="camera; microphone; fullscreen; display-capture"
                    />
                </Card>

                <Card style={styles.chatCard}>
                    <div style={styles.blockTitle}>
                        <MessageCircle size={16} /> Chat em tempo real
                    </div>
                    {socketErro && <div style={styles.socketWarn}>{socketErro}</div>}
                    <div style={styles.chatBody}>
                        {mensagens.length === 0 && <div style={styles.empty}>Sem mensagens ainda.</div>}
                        {mensagens.map((m, i) => (
                            <div key={`${m.criado_em || i}-${i}`} style={styles.msgItem}>
                                <div style={styles.msgMeta}>
                                    <strong>{m.nome || 'Utilizador'}</strong>{' '}
                                    <span style={{ color: theme.colors.textMuted }}>({m.remetenteTipo || 'chat'})</span>
                                </div>
                                <div style={styles.msgText}>{m.mensagem}</div>
                            </div>
                        ))}
                        <div ref={chatEndRef} />
                    </div>
                    <div style={styles.chatInputRow}>
                        <Input
                            placeholder="Escrever mensagem..."
                            value={texto}
                            onChange={(e) => setTexto(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && enviarMensagem()}
                        />
                        <PrimaryButton onClick={enviarMensagem}>
                            <Send size={14} />
                        </PrimaryButton>
                    </div>
                </Card>
            </div>

            {sessao.isMedico && (
                <Card style={styles.rxCard}>
                    <div style={styles.blockTitle}>
                        <FileText size={16} /> Formulário clínico e receita
                    </div>

                    <div style={styles.sectionTitle}>1. Diagnóstico</div>
                    <div style={styles.fieldGrid}>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <div style={styles.fieldLabel}>Diagnóstico principal *</div>
                            <Textarea
                                value={clinico.diagnostico_principal}
                                onChange={(e) => setClinico((p) => ({ ...p, diagnostico_principal: e.target.value }))}
                                placeholder="Texto clínico principal"
                            />
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <div style={styles.fieldLabel}>Observações clínicas</div>
                            <Textarea
                                value={clinico.observacoes_clinicas}
                                onChange={(e) => setClinico((p) => ({ ...p, observacoes_clinicas: e.target.value }))}
                                placeholder="Opcional"
                            />
                        </div>
                        <div>
                            <div style={styles.fieldLabel}>Gravidade</div>
                            <Select
                                value={clinico.gravidade}
                                onChange={(e) => setClinico((p) => ({ ...p, gravidade: e.target.value }))}
                            >
                                <option value="Leve">Leve</option>
                                <option value="Moderado">Moderado</option>
                                <option value="Grave">Grave</option>
                            </Select>
                        </div>
                    </div>

                    <div style={{ ...styles.sectionTitle, marginTop: 18 }}>2. Medicamentos da receita</div>
                    {medicamentos.map((med, idx) => (
                        <div key={idx} style={styles.medBlock}>
                            <div style={styles.medBlockHead}>
                                <span style={{ fontWeight: 800 }}>Medicamento {idx + 1}</span>
                                {medicamentos.length > 1 && (
                                    <button
                                        type="button"
                                        style={styles.removeBtn}
                                        onClick={() =>
                                            setMedicamentos((prev) => prev.filter((_, j) => j !== idx))
                                        }
                                    >
                                        <Trash2 size={14} /> Remover
                                    </button>
                                )}
                            </div>
                            <div style={styles.medGrid}>
                                <div style={{ gridColumn: '1 / -1', position: 'relative' }}>
                                    <div style={styles.fieldLabel}>Nome do medicamento *</div>
                                    <Input
                                        value={med.nome_medicamento}
                                        onFocus={() => setSugestIdx(idx)}
                                        onBlur={() => setTimeout(() => setSugestIdx((s) => (s === idx ? null : s)), 180)}
                                        onChange={(e) => {
                                            const v = e.target.value;
                                            setMedicamentos((prev) =>
                                                prev.map((m, j) =>
                                                    j === idx
                                                        ? {
                                                              ...m,
                                                              nome_medicamento: v,
                                                              catalogo_farmacia_id: '',
                                                              catalogo_med_id: '',
                                                          }
                                                        : m
                                                )
                                            );
                                        }}
                                        placeholder="Escreva ou escolha do catálogo agregado"
                                    />
                                    {sugestIdx === idx && sugestoesPara(med.nome_medicamento).length > 0 && (
                                        <div style={styles.suggestBox}>
                                            {sugestoesPara(med.nome_medicamento).map((c) => (
                                                <button
                                                    key={`${c.farmacia_id}-${c.id}-${c.nome}`}
                                                    type="button"
                                                    style={styles.suggestRow}
                                                    onMouseDown={(e) => e.preventDefault()}
                                                    onClick={() => {
                                                        setMedicamentos((prev) =>
                                                            prev.map((m, j) =>
                                                                j === idx
                                                                    ? {
                                                                          ...m,
                                                                          nome_medicamento: c.nome,
                                                                          catalogo_farmacia_id: c.farmacia_id,
                                                                          catalogo_med_id: c.id,
                                                                      }
                                                                    : m
                                                            )
                                                        );
                                                        setSugestIdx(null);
                                                    }}
                                                >
                                                    <strong>{c.nome}</strong>
                                                    <span style={styles.suggestMeta}>
                                                        {c.farmacia_nome}
                                                        {c.preco != null && Number.isFinite(Number(c.preco))
                                                            ? ` â€¢ ${Number(c.preco).toFixed(2)} MZN`
                                                            : ''}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <div style={styles.fieldLabel}>Forma farmacêutica</div>
                                    <Select
                                        value={med.forma_farmaceutica}
                                        onChange={(e) =>
                                            setMedicamentos((prev) =>
                                                prev.map((m, j) =>
                                                    j === idx ? { ...m, forma_farmaceutica: e.target.value } : m
                                                )
                                            )
                                        }
                                    >
                                        {FORMAS.map((f) => (
                                            <option key={f} value={f}>
                                                {f}
                                            </option>
                                        ))}
                                    </Select>
                                </div>
                                <div>
                                    <div style={styles.fieldLabel}>Dose por toma *</div>
                                    <Input
                                        placeholder="ex: 500mg, 1 comprimido"
                                        value={med.dose_por_toma}
                                        onChange={(e) =>
                                            setMedicamentos((prev) =>
                                                prev.map((m, j) =>
                                                    j === idx ? { ...m, dose_por_toma: e.target.value } : m
                                                )
                                            )
                                        }
                                    />
                                </div>
                                <div>
                                    <div style={styles.fieldLabel}>Frequência</div>
                                    <Select
                                        value={med.frequencia}
                                        onChange={(e) =>
                                            setMedicamentos((prev) =>
                                                prev.map((m, j) =>
                                                    j === idx ? { ...m, frequencia: e.target.value } : m
                                                )
                                            )
                                        }
                                    >
                                        {FREQUENCIAS.map((f) => (
                                            <option key={f} value={f}>
                                                {f}
                                            </option>
                                        ))}
                                    </Select>
                                </div>
                                <div>
                                    <div style={styles.fieldLabel}>Horários</div>
                                    <Input
                                        placeholder="ex: 08:00, 14:00, 20:00"
                                        value={med.horarios}
                                        onChange={(e) =>
                                            setMedicamentos((prev) =>
                                                prev.map((m, j) =>
                                                    j === idx ? { ...m, horarios: e.target.value } : m
                                                )
                                            )
                                        }
                                    />
                                </div>
                                <div>
                                    <div style={styles.fieldLabel}>Via de administração</div>
                                    <Select
                                        value={med.via_administracao}
                                        onChange={(e) =>
                                            setMedicamentos((prev) =>
                                                prev.map((m, j) =>
                                                    j === idx ? { ...m, via_administracao: e.target.value } : m
                                                )
                                            )
                                        }
                                    >
                                        {VIAS.map((f) => (
                                            <option key={f} value={f}>
                                                {f}
                                            </option>
                                        ))}
                                    </Select>
                                </div>
                                <div>
                                    <div style={styles.fieldLabel}>Condição de toma</div>
                                    <Select
                                        value={med.condicao_toma}
                                        onChange={(e) =>
                                            setMedicamentos((prev) =>
                                                prev.map((m, j) =>
                                                    j === idx ? { ...m, condicao_toma: e.target.value } : m
                                                )
                                            )
                                        }
                                    >
                                        {CONDICOES.map((f) => (
                                            <option key={f} value={f}>
                                                {f}
                                            </option>
                                        ))}
                                    </Select>
                                </div>
                                <div>
                                    <div style={styles.fieldLabel}>Duração (dias)</div>
                                    <Input
                                        type="number"
                                        min={0}
                                        value={med.duracao_dias}
                                        onChange={(e) =>
                                            setMedicamentos((prev) =>
                                                prev.map((m, j) =>
                                                    j === idx ? { ...m, duracao_dias: e.target.value } : m
                                                )
                                            )
                                        }
                                    />
                                </div>
                                <div>
                                    <div style={styles.fieldLabel}>Quantidade total</div>
                                    <Input
                                        type="number"
                                        min={1}
                                        value={med.quantidade_total}
                                        onChange={(e) =>
                                            setMedicamentos((prev) =>
                                                prev.map((m, j) =>
                                                    j === idx ? { ...m, quantidade_total: e.target.value } : m
                                                )
                                            )
                                        }
                                    />
                                </div>
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <div style={styles.fieldLabel}>Instruções adicionais</div>
                                    <Textarea
                                        value={med.instrucoes_adicionais}
                                        onChange={(e) =>
                                            setMedicamentos((prev) =>
                                                prev.map((m, j) =>
                                                    j === idx ? { ...m, instrucoes_adicionais: e.target.value } : m
                                                )
                                            )
                                        }
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                    <button
                        type="button"
                        style={styles.addMedBtn}
                        onClick={() => setMedicamentos((prev) => [...prev, emptyMedicamento()])}
                    >
                        <Plus size={16} /> Adicionar medicamento
                    </button>

                    <div style={{ ...styles.sectionTitle, marginTop: 18 }}>3. Dados finais</div>
                    <div style={styles.fieldGrid}>
                        <div>
                            <div style={styles.fieldLabel}>Próxima consulta (data)</div>
                            <Input
                                type="date"
                                value={clinico.proxima_consulta}
                                onChange={(e) => setClinico((p) => ({ ...p, proxima_consulta: e.target.value }))}
                            />
                        </div>
                        <div>
                            <div style={styles.fieldLabel}>Tipo de receita</div>
                            <Select
                                value={clinico.tipo_receita}
                                onChange={(e) => setClinico((p) => ({ ...p, tipo_receita: e.target.value }))}
                            >
                                <option value="Normal">Normal</option>
                                <option value="Manipulada">Manipulada</option>
                                <option value="Controlada">Controlada</option>
                            </Select>
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <div style={styles.fieldLabel}>Notas para o farmacêutico</div>
                            <Textarea
                                value={clinico.notas_farmaceutico}
                                onChange={(e) => setClinico((p) => ({ ...p, notas_farmaceutico: e.target.value }))}
                            />
                        </div>
                    </div>

                    <div style={{ marginTop: 18 }}>
                        <PrimaryButton onClick={emitirReceitaEEncerrar} disabled={enviandoReceita}>
                            <CheckCircle2 size={16} style={{ marginRight: 8 }} />
                            {enviandoReceita ? 'A processar...' : '✓ Emitir Receita e Encerrar Consulta'}
                        </PrimaryButton>
                    </div>
                </Card>
            )}
        </PageShell>
    );
}

const styles = {
    topGrid: {
        display: 'grid',
        gridTemplateColumns: '55fr 45fr',
        gap: 16,
        alignItems: 'stretch',
    },
    videoCard: { padding: 14, minHeight: 420 },
    chatCard: { padding: 14, minHeight: 420, display: 'flex', flexDirection: 'column' },
    blockTitle: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 14,
        fontWeight: 800,
        color: theme.colors.text,
        marginBottom: 10,
    },
    iframe: { width: '100%', height: 430, border: `1px solid ${theme.colors.border}`, borderRadius: 12, background: '#000' },
    chatBody: {
        flex: 1,
        overflowY: 'auto',
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 10,
        padding: 10,
        background: '#fbfdff',
    },
    msgItem: { padding: '8px 10px', borderRadius: 10, border: `1px solid ${theme.colors.border}`, background: '#fff', marginBottom: 8 },
    msgMeta: { fontSize: 11, color: theme.colors.textMuted, marginBottom: 5 },
    msgText: { fontSize: 14, color: theme.colors.text },
    chatInputRow: { display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, marginTop: 10 },
    empty: { color: theme.colors.textSoft, fontSize: 13 },
    socketWarn: { marginBottom: 8, fontSize: 12, color: '#9a3412', background: '#ffedd5', borderRadius: 8, padding: '6px 8px' },
    rxCard: { marginTop: 16, padding: 16 },
    fieldLabel: { fontSize: 12, fontWeight: 700, marginBottom: 6, color: theme.colors.text },
    sectionTitle: { fontSize: 13, fontWeight: 800, color: theme.colors.primary2, marginBottom: 10 },
    fieldGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 },
    medBlock: {
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 12,
        padding: 12,
        marginBottom: 12,
        background: '#fbfdff',
    },
    medBlockHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    removeBtn: {
        border: 'none',
        background: '#fee2e2',
        color: '#991b1b',
        borderRadius: 8,
        padding: '6px 10px',
        fontSize: 12,
        fontWeight: 700,
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
    },
    medGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 },
    addMedBtn: {
        marginTop: 4,
        border: `1px dashed ${theme.colors.border}`,
        background: '#fff',
        borderRadius: 10,
        padding: '10px 12px',
        fontWeight: 700,
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        color: theme.colors.primary2,
    },
    suggestBox: {
        position: 'absolute',
        zIndex: 5,
        left: 0,
        right: 0,
        top: '100%',
        marginTop: 4,
        background: '#fff',
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 10,
        maxHeight: 220,
        overflowY: 'auto',
        boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
    },
    suggestRow: {
        display: 'block',
        width: '100%',
        textAlign: 'left',
        padding: '8px 10px',
        border: 'none',
        borderBottom: `1px solid ${theme.colors.border}`,
        background: '#fff',
        cursor: 'pointer',
        fontSize: 13,
    },
    suggestMeta: { display: 'block', fontSize: 11, color: theme.colors.textMuted, marginTop: 4 },
};
