import { useEffect, useState } from 'react';
import { Mail, Plus, Save, ShieldCheck, Stethoscope, Trash2, UserCog } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card, DangerButton, Input, PageHeader, PageShell, PrimaryButton, SimpleTable } from '../../components/ui';
import { theme } from '../../styles/theme';

export default function GestaoMedicos() {
    const toast = useToast();
    const [medicos, setMedicos] = useState([]);
    const [mostrarForm, setMostrarForm] = useState(false);
    const [form, setForm] = useState({
        nome: '', especialidade: '',
        numero_ordem: '', email: '', senha: ''
    });

    useEffect(() => { carregarMedicos(); }, []);

    const carregarMedicos = async () => {
        const res = await api.get('/medicos');
        setMedicos(res.data);
    };

    const mostrarMsg = (texto, tipo = 'sucesso') => {
        if (tipo === 'erro') toast.error(texto);
        else toast.success(texto);
    };

    const handleSubmit = async () => {
        try {
            await api.post('/medicos', form);
            mostrarMsg('Médico cadastrado com sucesso.');
            setForm({ nome: '', especialidade: '', numero_ordem: '', email: '', senha: '' });
            setMostrarForm(false);
            carregarMedicos();
        } catch (err) {
            mostrarMsg(err.response?.data?.mensagem || 'Erro ao cadastrar médico.', 'erro');
        }
    };

    const handleEliminar = async (id) => {
        if (!window.confirm('Eliminar este médico?')) return;
        try {
            await api.delete(`/medicos/${id}`);
            mostrarMsg('Médico eliminado.');
            carregarMedicos();
        } catch (err) {
            mostrarMsg('Erro ao eliminar médico.', 'erro');
        }
    };

    return (
        <PageShell>
            <PageHeader
                title="Gestão de Médicos"
                subtitle="Administração da equipa clínica, especialidades e números de ordem."
                actions={[
                    <PrimaryButton key="novo" onClick={() => setMostrarForm(!mostrarForm)}>
                        <Plus size={16} style={{ marginRight: 8 }} />
                        {mostrarForm ? 'Fechar formulário' : 'Novo médico'}
                    </PrimaryButton>
                ]}
            />

            {mostrarForm && (
                <Card style={{ padding: 24 }}>
                    <div style={styles.formHead}>
                        <div style={styles.iconWrap}><UserCog size={18} color={theme.colors.primary2} /></div>
                        <div>
                            <div style={styles.heading}>Cadastrar Médico</div>
                            <div style={styles.sub}>Crie contas médicas com especialidade e credenciais provisórias.</div>
                        </div>
                    </div>
                    <div style={styles.grid}>
                        <Input placeholder="Nome completo *" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
                        <Input placeholder="Especialidade" value={form.especialidade} onChange={(e) => setForm({ ...form, especialidade: e.target.value })} />
                        <Input placeholder="Número de Ordem" value={form.numero_ordem} onChange={(e) => setForm({ ...form, numero_ordem: e.target.value })} />
                        <Input type="email" placeholder="Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                        <Input type="password" placeholder="Senha provisória *" value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} />
                    </div>
                    <div style={{ marginTop: 18 }}>
                        <PrimaryButton onClick={handleSubmit}>
                            <Save size={16} style={{ marginRight: 8 }} />
                            Cadastrar médico
                        </PrimaryButton>
                    </div>
                </Card>
            )}

            <SimpleTable
                columns={['Médico', 'Especialidade', 'Nº Ordem', 'Email', 'Acções']}
                rows={medicos}
                emptyText="Nenhum médico cadastrado."
                renderRow={(m) => (
                    <div key={m.id} style={styles.row}>
                        <div style={styles.primaryCell}>
                            <div style={styles.avatar}><Stethoscope size={15} color={theme.colors.primary2} /></div>
                            <div>
                                <div style={styles.rowTitle}>{m.nome}</div>
                                <div style={styles.rowSub}>Registado na equipa clínica</div>
                            </div>
                        </div>
                        <div style={styles.cell}>{m.especialidade || '—'}</div>
                        <div style={styles.cell}>{m.numero_ordem || '—'}</div>
                        <div style={styles.cell}>{m.email}</div>
                        <div style={styles.cell}>
                            <DangerButton onClick={() => handleEliminar(m.id)}>
                                <Trash2 size={15} style={{ marginRight: 6 }} />
                                Eliminar
                            </DangerButton>
                        </div>
                    </div>
                )}
            />
        </PageShell>
    );
}

const styles = {
    formHead: { display: 'flex', gap: 14, marginBottom: 18, alignItems: 'center' },
    iconWrap: { width: 44, height: 44, borderRadius: 14, background: '#eef4ff', display: 'grid', placeItems: 'center' },
    heading: { fontSize: 18, fontWeight: 800, color: theme.colors.text },
    sub: { fontSize: 13, color: theme.colors.textSoft, marginTop: 4 },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 },
    row: { display: 'grid', gridTemplateColumns: '1.2fr 1fr 0.9fr 1fr 0.8fr', minWidth: 960, padding: '16px 18px', borderBottom: `1px solid ${theme.colors.border}`, alignItems: 'center' },
    primaryCell: { display: 'flex', alignItems: 'center', gap: 12 },
    avatar: { width: 38, height: 38, borderRadius: 12, background: '#eef4ff', display: 'grid', placeItems: 'center' },
    rowTitle: { fontSize: 14, fontWeight: 700, color: theme.colors.text },
    rowSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
    cell: { fontSize: 14, color: theme.colors.textSoft }
};