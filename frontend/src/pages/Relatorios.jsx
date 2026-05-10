import { useState } from 'react';
import { CalendarRange, FileBarChart2, Users } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import { Card, Input, PageHeader, PageShell, PrimaryButton } from '../components/ui';
import { theme } from '../styles/theme';

export default function Relatorios() {
    const toast = useToast();
    const hoje = new Date().toISOString().slice(0, 10);
    const [inicio, setInicio] = useState(hoje);
    const [fim, setFim] = useState(hoje);
    const [pacientes, setPacientes] = useState([]);
    const [medicamentos, setMedicamentos] = useState([]);
    const [loading, setLoading] = useState(false);
    const carregar = async () => {
        try {
            setLoading(true);
            const [pRes, mRes] = await Promise.all([
                api.get(`/relatorios/pacientes-atendidos?inicio=${inicio}&fim=${fim}`),
                api.get(`/relatorios/medicamentos-prescritos?inicio=${inicio}&fim=${fim}`)
            ]);
            setPacientes(pRes.data);
            setMedicamentos(mRes.data);
            toast.success('Relatório actualizado para o período seleccionado.', 4000);
        } catch (e) {
            toast.error('Não foi possível gerar o relatório para o período seleccionado.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <PageShell>
            <PageHeader
                title="Relatórios"
                subtitle="Análise temporal de atendimento e comportamento de prescrição."
            />

            <Card style={{ padding: 18 }}>
                <div style={styles.filters}>
                    <div style={styles.filterLabel}><CalendarRange size={16} /> Intervalo</div>
                    <Input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
                    <Input type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
                    <PrimaryButton onClick={carregar}>{loading ? 'A gerar...' : 'Gerar relatório'}</PrimaryButton>
                </div>
            </Card>

            <div style={styles.grid}>
                <Card style={{ padding: 22 }}>
                    <div style={styles.title}><Users size={18} color={theme.colors.primary2} /> Pacientes atendidos</div>
                    <div style={styles.metric}>{pacientes.reduce((acc, item) => acc + Number(item.total_pacientes || 0), 0)}</div>
                    <div style={styles.list}>
                        {pacientes.map((item) => (
                            <div key={item.data} style={styles.listRow}>
                                <span>{item.data?.slice(0, 10)}</span>
                                <strong>{item.total_pacientes}</strong>
                            </div>
                        ))}
                        {!loading && pacientes.length === 0 && <div style={styles.empty}>Sem registos no período.</div>}
                    </div>
                </Card>
                <Card style={{ padding: 22 }}>
                    <div style={styles.title}><FileBarChart2 size={18} color={theme.colors.primary2} /> Medicamentos mais prescritos</div>
                    <div style={styles.metric}>{medicamentos.length}</div>
                    <div style={styles.list}>
                        {medicamentos.map((item) => (
                            <div key={item.medicamento} style={styles.listRow}>
                                <span>{item.medicamento}</span>
                                <strong>{item.total}</strong>
                            </div>
                        ))}
                        {!loading && medicamentos.length === 0 && <div style={styles.empty}>Sem prescrições no período.</div>}
                    </div>
                </Card>
            </div>
        </PageShell>
    );
}

const styles = {
    filters: { display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' },
    filterLabel: { display: 'flex', alignItems: 'center', gap: 8, color: theme.colors.text, fontWeight: 700, minWidth: 100 },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 },
    title: { display: 'flex', alignItems: 'center', gap: 8, color: theme.colors.text, fontWeight: 800, fontSize: 18 },
    metric: { fontSize: 34, fontWeight: 800, color: theme.colors.text, margin: '18px 0 14px' },
    list: { display: 'grid', gap: 10 },
    listRow: {
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '12px 14px', borderRadius: 14, background: '#f8fbff', color: theme.colors.textSoft, border: `1px solid ${theme.colors.border}`
    },
    empty: { fontSize: 13, color: theme.colors.textMuted, padding: '6px 2px' }
};
