import { useEffect, useMemo, useState } from 'react';
import { Calendar, ClipboardPlus, LayoutGrid, MessageSquare, SendHorizonal } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import { DISTRITOS_SOFALA } from '../../constants/provincias';
import { theme } from '../../styles/theme';
import PatientLayout from '../../components/paciente/PatientLayout';

const AREAS = [
    'cabeca e pescoco',
    'peito e respiracao',
    'barriga e digestao',
    'ossos e musculos',
    'pele',
    'urinario e reprodutivo',
    'febre e sintomas gerais',
    'saude mental'
];

const SINTOMAS_GUIADOS = [
    'dor no peito',
    'falta de ar',
    'febre',
    'tosse persistente',
    'dor de cabeça intensa',
    'vómitos',
    'diarreia',
    'tonturas',
    'desmaio',
    'convulsão',
];

export default function ConsultasOnlinePaciente() {
    const navigate = useNavigate();
    const toast = useToast();
    const [searchParams] = useSearchParams();
    const [form, setForm] = useState({
        tipo: 'online',
        data_pretendida: '',
        distrito: '',
        triagem: {
            areas: [],
            sintomas: [],
            duracao: '',
            medicamento_usado: '',
            condicoes: [],
            descricao_livre: ''
        }
    });
    const [pedidos, setPedidos] = useState([]);
    const [pedidoSel, setPedidoSel] = useState(null);
    const [loadingSubmit, setLoadingSubmit] = useState(false);
    const [sugestaoTriagem, setSugestaoTriagem] = useState(null);
    const [sintomasTexto, setSintomasTexto] = useState('');
    const [chatTexto, setChatTexto] = useState('');
    const [chat, setChat] = useState([]);
    /** Lista completa (para saber se consulta_id do pedido já foi encerrada). */
    const [consultasPaciente, setConsultasPaciente] = useState([]);

    const token = localStorage.getItem('token_paciente');
    const authHeader = { authorization: `Bearer ${token}` };

    const carregarPedidos = async () => {
        try {
            const res = await api.get('/consultas-online/pedidos/me', { headers: authHeader });
            setPedidos(res.data);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao carregar pedidos.');
        }
    };

    const carregarConsultasPaciente = async () => {
        try {
            const res = await api.get('/pacientes/minhas-consultas', { headers: authHeader });
            setConsultasPaciente(Array.isArray(res.data) ? res.data : []);
        } catch (_) {
            setConsultasPaciente([]);
        }
    };

    const consultasEmCurso = useMemo(
        () => consultasPaciente.filter((c) => c.estado === 'Em curso'),
        [consultasPaciente]
    );

    const estadoPorConsultaId = useMemo(() => {
        const m = {};
        consultasPaciente.forEach((c) => {
            m[Number(c.id)] = c.estado;
        });
        return m;
    }, [consultasPaciente]);

    /** Evita "Em atendimento" no pedido quando a consulta já está Encerrada (ex.: receita pela sala Jitsi). */
    const rotuloEstadoPedido = (p) => {
        const ec = p.consulta_id ? estadoPorConsultaId[Number(p.consulta_id)] : null;
        if (ec === 'Encerrada') return 'Concluída';
        if (String(p.estado || '') === 'Concluida') return 'Concluída';
        return p.estado;
    };

    const carregarChat = async (pedidoId) => {
        try {
            const res = await api.get(`/consultas-online/pedidos/${pedidoId}/chat`, { headers: authHeader });
            setChat(res.data);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao abrir chat.');
        }
    };

    useEffect(() => {
        carregarPedidos();
        carregarConsultasPaciente();
    }, []);

    useEffect(() => {
        if (!pedidoSel) return undefined;
        const timer = setInterval(() => {
            carregarChat(pedidoSel);
            carregarPedidos();
            carregarConsultasPaciente();
        }, 5000);
        return () => clearInterval(timer);
    }, [pedidoSel]);

    const toggleArea = (area) => {
        const exists = form.triagem.areas.includes(area);
        setForm({
            ...form,
            triagem: {
                ...form.triagem,
                areas: exists ? form.triagem.areas.filter((a) => a !== area) : [...form.triagem.areas, area]
            }
        });
    };

    const toggleSintoma = (sintoma) => {
        const atual = form.triagem.sintomas || [];
        const exists = atual.includes(sintoma);
        const next = exists ? atual.filter((s) => s !== sintoma) : [...atual, sintoma];
        setForm({ ...form, triagem: { ...form.triagem, sintomas: next } });
    };

    useEffect(() => {
        if (form.tipo !== 'online') return;
        const freeText = sintomasTexto
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
        const sintomasFinal = [...new Set([...(form.triagem.sintomas || []), ...freeText])];
        const triagemProbe = { ...form.triagem, sintomas: sintomasFinal };
        if (!sintomasFinal.length && !(form.triagem.areas || []).length) {
            setSugestaoTriagem(null);
            return;
        }
        const t = setTimeout(async () => {
            try {
                const r = await api.post('/consultas-online/triagem/sugerir', { triagem: triagemProbe }, { headers: authHeader });
                setSugestaoTriagem(r.data || null);
            } catch (_) {
                setSugestaoTriagem(null);
            }
        }, 250);
        return () => clearTimeout(t);
    }, [form.tipo, form.triagem, sintomasTexto]);

    const submeterPedido = async () => {
        if (!form.data_pretendida || !form.distrito) {
            toast.warning('Preencha data pretendida e distrito.');
            return;
        }
        if (form.tipo === 'online' && !(form.triagem.sintomas?.length || sintomasTexto.trim())) {
            toast.warning('Descreva pelo menos um sintoma para a triagem automática.');
            return;
        }

        try {
            setLoadingSubmit(true);
            const sintomasArr = sintomasTexto
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            const triagemFinal =
                form.tipo === 'online'
                    ? { ...form.triagem, sintomas: [...new Set([...(form.triagem.sintomas || []), ...sintomasArr])] }
                    : null;
            const payload = {
                ...form,
                triagem: triagemFinal,
                // Compatibilidade com backend legado que ainda espera "provincia"
                provincia: form.distrito
            };
            await api.post('/consultas-online/pedidos', payload, { headers: authHeader });
            toast.success('Pedido enviado com sucesso. O médico será notificado.');
            setForm({
                ...form,
                data_pretendida: '',
                triagem: { ...form.triagem, areas: [], sintomas: [], descricao_livre: '' }
            });
            setSintomasTexto('');
            carregarPedidos();
        } catch (err) {
            const status = err.response?.status;
            const backendMsg = err.response?.data?.mensagem;
            const code = err.code;
            toast.error(
                backendMsg || `Não foi possível submeter o pedido. ${status ? `HTTP ${status}.` : ''} ${code ? `Código: ${code}.` : ''}`.trim()
            );
        } finally {
            setLoadingSubmit(false);
        }
    };

    const enviarMensagem = async () => {
        if (!pedidoSel || !chatTexto.trim()) return;
        try {
            await api.post(`/consultas-online/pedidos/${pedidoSel}/chat`, { mensagem: chatTexto }, { headers: authHeader });
            setChatTexto('');
            carregarChat(pedidoSel);
            toast.success('Mensagem enviada.', 3500);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao enviar mensagem.');
        }
    };

    const menu = [
        { id: 'portal', label: 'Portal', icon: <LayoutGrid size={16} /> },
        { id: 'online', label: 'Consulta Online', icon: <ClipboardPlus size={16} /> }
    ];

    const onTabChange = (tab) => {
        if (tab === 'portal') return navigate('/paciente/portal');
    };

    useEffect(() => {
        const tipoFromQuery = searchParams.get('tipo');
        if (tipoFromQuery === 'presencial' || tipoFromQuery === 'online') {
            setForm((prev) => ({ ...prev, tipo: tipoFromQuery }));
        }
    }, [searchParams]);

    return (
        <PatientLayout
            title={form.tipo === 'presencial' ? 'Consulta Presencial' : 'Consulta Online'}
            subtitle={form.tipo === 'presencial'
                ? 'Marcação presencial para atendimento no Hospital da Ponta-Gêa (Beira).'
                : 'Submeta triagem e acompanhe o chat assíncrono com o médico.'}
            menu={menu}
            activeTab="online"
            onTabChange={onTabChange}
        >
            <div style={styles.layout}>
                <section style={styles.card}>
                    <h3 style={styles.h3}><ClipboardPlus size={16} color={theme.colors.primary2} /> Nova triagem</h3>
                    <div style={styles.formGrid}>
                        <select style={styles.input} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                            <option value="online">Consulta online</option>
                            <option value="presencial">Consulta presencial</option>
                        </select>
                        <input style={styles.input} type="date" value={form.data_pretendida} onChange={(e) => setForm({ ...form, data_pretendida: e.target.value })} />
                        <select style={styles.input} value={form.distrito} onChange={(e) => setForm({ ...form, distrito: e.target.value })}>
                            <option value="">Distrito (Sofala)</option>
                            {DISTRITOS_SOFALA.map((p) => <option key={p} value={p}>{p}</option>)}
                        </select>
                    </div>

                    {form.tipo === 'online' && (
                        <>
                            <div style={{ marginTop: 10 }}>
                                <div style={styles.label}>Área afectada</div>
                                <div style={styles.checks}>
                                    {AREAS.map((a) => (
                                        <label key={a} style={styles.checkItem}>
                                            <input type="checkbox" checked={form.triagem.areas.includes(a)} onChange={() => toggleArea(a)} /> {a}
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div style={{ marginTop: 8 }}>
                                <div style={styles.label}>Sintomas mais comuns (toque para marcar)</div>
                                <div style={styles.chips}>
                                    {SINTOMAS_GUIADOS.map((s) => {
                                        const active = (form.triagem.sintomas || []).includes(s);
                                        return (
                                            <button
                                                type="button"
                                                key={s}
                                                style={{
                                                    ...styles.chip,
                                                    ...(active ? styles.chipActive : {}),
                                                }}
                                                onClick={() => toggleSintoma(s)}
                                            >
                                                {active ? '✓ ' : ''}{s}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                            <input
                                style={styles.input}
                                placeholder="Outros sintomas (separados por vírgula)"
                                value={sintomasTexto}
                                onChange={(e) => setSintomasTexto(e.target.value)}
                            />
                            <div style={styles.formGrid}>
                                <select style={styles.input} value={form.triagem.duracao} onChange={(e) => setForm({ ...form, triagem: { ...form.triagem, duracao: e.target.value } })}>
                                    <option value="">Duração</option>
                                    <option value="menos de 24 horas">menos de 24 horas</option>
                                    <option value="2 a 3 dias">2 a 3 dias</option>
                                    <option value="4 a 7 dias">4 a 7 dias</option>
                                    <option value="mais de 1 semana">mais de 1 semana</option>
                                    <option value="mais de 1 mes">mais de 1 mes</option>
                                </select>
                            </div>

                            <textarea style={styles.textarea} maxLength={200} placeholder="Descrição livre (máx 200 caracteres)" value={form.triagem.descricao_livre} onChange={(e) => setForm({ ...form, triagem: { ...form.triagem, descricao_livre: e.target.value } })} />
                        </>
                    )}

                    {form.tipo === 'presencial' && (
                        <div style={styles.presencialInfo}>
                            Marcação presencial seleccionada. Apenas data e distrito são obrigatórios.
                        </div>
                    )}

                    <button style={styles.cta} onClick={submeterPedido} disabled={loadingSubmit}>
                        {loadingSubmit ? 'A submeter...' : 'Submeter pedido'}
                    </button>
                </section>

                <section style={styles.card}>
                    <h3 style={styles.h3}><Calendar size={16} color={theme.colors.primary2} /> Meus pedidos</h3>
                    {consultasEmCurso.length > 0 && (
                        <div style={styles.liveWrap}>
                            <div style={styles.liveTitle}>Consultas online em curso</div>
                            {consultasEmCurso.map((c) => (
                                <button
                                    key={`live-${c.id}`}
                                    style={styles.joinBtnStrong}
                                    onClick={() => navigate(`/consulta-online/${c.id}`)}
                                >
                                    Entrar na consulta
                                </button>
                            ))}
                        </div>
                    )}
                    <div style={styles.requestList}>
                        {pedidos.map((p) => (
                            <div key={p.id} style={styles.request}>
                                <div style={{ fontWeight: 700, color: theme.colors.text }}>Solicitação • {rotuloEstadoPedido(p)}</div>
                                <div style={styles.meta}>Tipo: {p.tipo}</div>
                                <button
                                    style={styles.linkBtn}
                                    onClick={() => {
                                        setPedidoSel(p.id);
                                        carregarChat(p.id);
                                        setTimeout(() => document.getElementById('chat-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
                                    }}
                                >
                                    Abrir chat
                                </button>
                                {p.consulta_id && estadoPorConsultaId[Number(p.consulta_id)] === 'Em curso' && (
                                    <button
                                        style={styles.joinBtn}
                                        onClick={() => navigate(`/consulta-online/${p.consulta_id}`)}
                                    >
                                        Entrar na consulta online
                                    </button>
                                )}
                                {p.consulta_id &&
                                    estadoPorConsultaId[Number(p.consulta_id)] &&
                                    estadoPorConsultaId[Number(p.consulta_id)] !== 'Em curso' && (
                                        <div style={styles.closedHint}>
                                            Videochamada indisponível — consulta {estadoPorConsultaId[Number(p.consulta_id)]}.
                                        </div>
                                    )}
                            </div>
                        ))}
                        {pedidos.length === 0 && <p style={styles.meta}>Nenhum pedido enviado.</p>}
                    </div>
                </section>
            </div>

            <section id="chat-section" style={styles.card}>
                <h3 style={styles.h3}><MessageSquare size={16} color={theme.colors.primary2} /> Chat do pedido</h3>
                {!pedidoSel ? <p style={styles.meta}>Selecione um pedido para abrir o chat.</p> : (
                    <>
                        <div style={styles.chatBox}>
                            {chat.map((m) => (
                                <div key={m.id} style={{ ...styles.bubble, marginLeft: m.remetente_tipo === 'Paciente' ? 'auto' : 0, background: m.remetente_tipo === 'Paciente' ? '#eaf3ff' : '#f8fafc' }}>
                                    <div style={styles.bubbleAuthor}>{m.remetente_tipo}</div>
                                    <div>{m.mensagem}</div>
                                </div>
                            ))}
                        </div>
                        <div style={styles.chatInputWrap}>
                            <input style={styles.input} value={chatTexto} onChange={(e) => setChatTexto(e.target.value)} placeholder="Escreva uma mensagem" />
                            <button style={styles.sendBtn} onClick={enviarMensagem}><SendHorizonal size={15} /></button>
                        </div>
                    </>
                )}
            </section>
        </PatientLayout>
    );
}

const styles = {
    layout: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginBottom: 16 },
    card: { background: '#fff', border: `1px solid ${theme.colors.border}`, borderRadius: 16, padding: 16 },
    h3: { margin: '0 0 12px', color: theme.colors.text, display: 'flex', alignItems: 'center', gap: 8, fontSize: 17 },
    formGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 10 },
    input: { height: 42, border: `1px solid ${theme.colors.border}`, borderRadius: 10, padding: '0 12px', outline: 'none', width: '100%', boxSizing: 'border-box' },
    textarea: { minHeight: 90, border: `1px solid ${theme.colors.border}`, borderRadius: 10, padding: '10px 12px', outline: 'none', width: '100%', boxSizing: 'border-box', resize: 'vertical', marginTop: 10 },
    checks: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginBottom: 10 },
    chips: { display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
    chip: { border: `1px solid ${theme.colors.border}`, background: '#fff', color: theme.colors.textSoft, borderRadius: 999, padding: '7px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer' },
    chipActive: { borderColor: theme.colors.primary2, background: '#eaf3ff', color: theme.colors.primary2 },
    checkItem: { fontSize: 13, color: theme.colors.textSoft, display: 'flex', gap: 8, alignItems: 'center' },
    label: { fontSize: 12, color: theme.colors.textMuted, marginBottom: 8, fontWeight: 700 },
    cta: { marginTop: 12, border: 'none', borderRadius: 10, background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`, color: '#fff', padding: '10px 14px', fontWeight: 700, cursor: 'pointer' },
    presencialInfo: { marginTop: 4, marginBottom: 6, padding: '10px 12px', borderRadius: 10, background: '#f8fafc', border: `1px solid ${theme.colors.border}`, fontSize: 13, color: theme.colors.textSoft },
    alertaTriagem: {
        marginTop: 10,
        padding: '10px 12px',
        borderRadius: 10,
        border: '1px solid rgba(34, 197, 94, 0.35)',
        background: 'rgba(34, 197, 94, 0.08)',
        fontSize: 13,
        color: '#14532d',
        lineHeight: 1.35,
    },
    requestList: { display: 'grid', gap: 10 },
    liveWrap: { marginBottom: 12, border: `1px solid ${theme.colors.border}`, borderRadius: 10, padding: 10, background: '#f0fdf4' },
    liveTitle: { fontSize: 12, fontWeight: 800, color: '#166534', marginBottom: 8 },
    request: { border: `1px solid ${theme.colors.border}`, borderRadius: 10, padding: 10, background: '#fbfdff' },
    meta: { fontSize: 12, color: theme.colors.textMuted, marginTop: 4 },
    linkBtn: { border: 'none', background: '#eaf3ff', color: theme.colors.primary2, borderRadius: 8, padding: '6px 10px', fontWeight: 700, cursor: 'pointer', marginTop: 8 },
    joinBtn: { border: 'none', background: '#16a34a', color: '#fff', borderRadius: 8, padding: '6px 10px', fontWeight: 700, cursor: 'pointer', marginTop: 8, marginLeft: 8 },
    joinBtnStrong: { border: 'none', background: '#15803d', color: '#fff', borderRadius: 8, padding: '7px 10px', fontWeight: 800, cursor: 'pointer', marginRight: 8, marginBottom: 6 },
    closedHint: {
        marginTop: 8,
        fontSize: 12,
        color: '#64748b',
        fontWeight: 600,
        lineHeight: 1.4,
        padding: '6px 8px',
        background: '#f1f5f9',
        borderRadius: 8,
    },
    chatBox: { minHeight: 220, maxHeight: 300, overflowY: 'auto', border: `1px solid ${theme.colors.border}`, borderRadius: 12, padding: 10, display: 'grid', gap: 8, background: '#fbfdff' },
    bubble: { maxWidth: '78%', borderRadius: 12, padding: '8px 10px', fontSize: 14, color: theme.colors.text },
    bubbleAuthor: { fontSize: 11, fontWeight: 700, color: theme.colors.textMuted, marginBottom: 2 },
    chatInputWrap: { marginTop: 10, display: 'flex', gap: 10, alignItems: 'center' },
    sendBtn: { width: 42, height: 42, border: 'none', borderRadius: 10, background: theme.colors.primary2, color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }
};
