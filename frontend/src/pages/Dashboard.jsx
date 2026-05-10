import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, ClipboardList, Pill, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Card, PageHeader, PageShell, SectionTitle, StatCard } from '../components/ui';
import { theme } from '../styles/theme';

export default function Dashboard() {
    const navigate = useNavigate();
    const [totais, setTotais] = useState({
        pacientes: 0,
        consultasDia: 0,
        receitas: 0,
        pendentes: 0,
        urgentes: 0
    });
    const [consultasOnline, setConsultasOnline] = useState([]);

    useEffect(() => {
        carregarTotais();
        carregarConsultasOnline();
    }, []);

    const carregarTotais = async () => {
        try {
            const { data } = await api.get('/dashboard/indicadores');
            setTotais({
                pacientes: data.total_pacientes || 0,
                consultasDia: data.consultas_do_dia || 0,
                receitas: data.receitas_emitidas || 0,
                pendentes: data.pedidos_pendentes || 0,
                urgentes: data.pedidos_urgentes || 0
            });
        } catch (err) {
            console.error('Erro ao carregar totais:', err);
        }
    };

    const carregarConsultasOnline = async () => {
        try {
            const { data } = await api.get('/consultas');
            const lista = Array.isArray(data) ? data : [];
            setConsultasOnline(
                lista
                    .filter((c) => String(c.status_online || 'Agendada') !== 'Encerrada')
                    .slice(0, 8)
            );
        } catch {
            setConsultasOnline([]);
        }
    };

    const cards = [
        { label: 'Total de Pacientes', valor: totais.pacientes, accent: '#e7edff', icon: <Users size={20} color={theme.colors.primary2} />, hint: 'Base activa de utentes', onClick: () => navigate('/pacientes') },
        { label: 'Consultas do Dia', valor: totais.consultasDia, accent: '#dbfce7', icon: <Activity size={20} color={theme.colors.success} />, hint: 'Atendimento realizado hoje', onClick: () => navigate('/consultas') },
        { label: 'Receitas Emitidas', valor: totais.receitas, accent: '#e0f2fe', icon: <Pill size={20} color={theme.colors.primary2} />, hint: 'Emissões no dia corrente', onClick: () => navigate('/receitas') },
        { label: 'Pedidos Pendentes', valor: totais.pendentes, accent: '#fff4d6', icon: <ClipboardList size={20} color={theme.colors.warning} />, hint: 'Aguardam resposta médica', onClick: () => navigate('/consultas-online') },
        { label: 'Pedidos Urgentes', valor: totais.urgentes, accent: '#fee2e2', icon: <AlertTriangle size={20} color={theme.colors.danger} />, hint: 'Alta prioridade clínica', onClick: () => navigate('/consultas-online?prioridade=alta') },
    ];

    return (
        <PageShell>
            <PageHeader
                title="Dashboard"
                subtitle="Visão executiva em tempo real do ecossistema clínico MedPont."
            />

            <div style={styles.grid}>
                {cards.map((card) => (
                    <StatCard key={card.label} label={card.label} value={card.valor} icon={card.icon} accent={card.accent} hint={card.hint} onClick={card.onClick} />
                ))}
            </div>

            <div style={styles.analyticsGrid}>
                <Card style={{ padding: 24 }}>
                    <SectionTitle title="Resumo Operacional" subtitle="Distribuição do estado actual dos serviços." />
                    <div style={styles.progressList}>
                        {[
                            { label: 'Captação de pacientes', value: totais.pacientes, color: theme.colors.primary2, width: '88%' },
                            { label: 'Fluxo de consultas', value: totais.consultasDia, color: theme.colors.success, width: '62%' },
                            { label: 'Receitas emitidas', value: totais.receitas, color: theme.colors.accent, width: '76%' },
                            { label: 'Alertas urgentes', value: totais.urgentes, color: theme.colors.danger, width: '34%' }
                        ].map((item) => (
                            <div key={item.label} style={{ display: 'grid', gap: 8 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                                    <span style={{ color: theme.colors.text, fontWeight: 600 }}>{item.label}</span>
                                    <span style={{ color: theme.colors.textSoft }}>{item.value}</span>
                                </div>
                                <div style={styles.progressBg}>
                                    <div style={{ ...styles.progressFill, width: item.width, background: item.color }} />
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>

                <Card style={{ padding: 24 }}>
                    <SectionTitle title="Foco do Dia" subtitle="Indicadores para decisão rápida no painel administrativo." />
                    <div style={styles.focusWrap}>
                        <div style={styles.ring}>
                            <div style={styles.ringInner}>
                                <div style={{ fontSize: 30, fontWeight: 800, color: theme.colors.text }}>{totais.pendentes}</div>
                                <div style={{ fontSize: 12, color: theme.colors.textSoft }}>Pendentes</div>
                            </div>
                        </div>
                        <div style={{ display: 'grid', gap: 12, flex: 1 }}>
                            <div style={styles.infoRow}>
                                <span style={styles.dot(theme.colors.primary2)} />
                                <div>
                                    <div style={styles.infoTitle}>Resposta clínica</div>
                                    <div style={styles.infoSub}>Priorizar pendentes e concluir chats abertos.</div>
                                </div>
                            </div>
                            <div style={styles.infoRow}>
                                <span style={styles.dot(theme.colors.warning)} />
                                <div>
                                    <div style={styles.infoTitle}>FarmaVida</div>
                                    <div style={styles.infoSub}>Receitas offline são reenviadas automaticamente.</div>
                                </div>
                            </div>
                            <div style={styles.infoRow}>
                                <span style={styles.dot(theme.colors.danger)} />
                                <div>
                                    <div style={styles.infoTitle}>Casos urgentes</div>
                                    <div style={styles.infoSub}>{totais.urgentes} pedido(s) com prioridade alta ou crítica.</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </Card>
            </div>

            <Card style={{ padding: 24, marginTop: 18 }}>
                <SectionTitle title="Consultas online do dia" subtitle="Inicie rapidamente as consultas agendadas." />
                <div style={{ display: 'grid', gap: 10 }}>
                    {consultasOnline.length === 0 && (
                        <div style={{ fontSize: 13, color: theme.colors.textSoft }}>Sem consultas online em aberto.</div>
                    )}
                    {consultasOnline.map((c) => {
                        const estado = c.status_online || 'Agendada';
                        const podeIniciar = estado === 'Agendada' || estado === 'Em curso';
                        return (
                            <div key={c.id} style={styles.onlineRow}>
                                <div>
                                    <div style={{ fontWeight: 700, color: theme.colors.text }}>{c.paciente}</div>
                                    <div style={{ fontSize: 12, color: theme.colors.textMuted }}>
                                        {new Date(c.data_consulta).toLocaleString('pt-PT')} • {estado}
                                    </div>
                                </div>
                                {podeIniciar && (
                                    <button style={styles.btnOnline} onClick={() => navigate(`/consulta-online/${c.id}`)}>
                                        Iniciar Consulta Online
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </Card>
        </PageShell>
    );
}

const styles = {
    grid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '20px'
    },
    analyticsGrid: {
        display: 'grid',
        gridTemplateColumns: '1.2fr 1fr',
        gap: 20
    },
    progressList: { display: 'grid', gap: 18 },
    progressBg: { width: '100%', height: 10, background: '#edf2f8', borderRadius: 999 },
    progressFill: { height: '100%', borderRadius: 999 },
    focusWrap: { display: 'flex', alignItems: 'center', gap: 24 },
    ring: {
        width: 180,
        height: 180,
        borderRadius: '50%',
        background: `conic-gradient(${theme.colors.primary2} 0 40%, #dbeafe 40% 70%, ${theme.colors.warning} 70% 100%)`,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0
    },
    ringInner: {
        width: 124,
        height: 124,
        borderRadius: '50%',
        background: '#fff',
        display: 'grid',
        placeItems: 'center',
        textAlign: 'center'
    },
    infoRow: { display: 'flex', gap: 12, alignItems: 'flex-start' },
    infoTitle: { fontSize: 14, fontWeight: 700, color: theme.colors.text },
    infoSub: { fontSize: 13, color: theme.colors.textSoft, marginTop: 2 },
    dot: (color) => ({ width: 12, height: 12, borderRadius: '50%', background: color, marginTop: 4, display: 'inline-block' }),
    onlineRow: {
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 12,
        padding: 12,
        background: '#fbfdff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
    },
    btnOnline: {
        border: 'none',
        background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`,
        color: '#fff',
        borderRadius: 10,
        padding: '8px 12px',
        fontWeight: 700,
        cursor: 'pointer',
    },
};