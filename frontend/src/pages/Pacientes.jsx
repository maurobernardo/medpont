import { useEffect, useState } from 'react';
import { AlertTriangle, Pencil, Plus, Save, Trash2, UserRound, FlaskConical, PillBottle } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, DangerButton, Input, PageHeader, PageShell, PrimaryButton, SearchField, SecondaryButton, Select, SimpleTable } from '../components/ui';
import { theme } from '../styles/theme';

export default function Pacientes() {
    const toast = useToast();
    const [pacientes, setPacientes] = useState([]);
    const [pesquisa, setPesquisa] = useState('');
    const [mostrarForm, setMostrarForm] = useState(false);
    const [editando, setEditando] = useState(null);
    const [form, setForm] = useState({
        nome: '', data_nascimento: '',
        genero: '', contacto: '',
        endereco: '', alergias: ''
    });
    const [mensagem, setMensagem] = useState('');
    const [painelPaciente, setPainelPaciente] = useState(null);
    const [alergiasEstruturadas, setAlergiasEstruturadas] = useState([]);
    const [medicacaoAtiva, setMedicacaoAtiva] = useState([]);
    const [novaAlergia, setNovaAlergia] = useState({ alergeno: '', gravidade: 'Moderada', reacao: '' });
    const [novaMed, setNovaMed] = useState({
        nome_medicamento: '',
        principio_ativo: '',
        dose: '',
        frequencia: '',
        inicio_em: '',
        fim_em: '',
        fonte: 'Paciente',
    });

    useEffect(() => { carregarPacientes(); }, []);

    const carregarPacientes = async () => {
        try {
            const res = await api.get('/pacientes');
            setPacientes(res.data);
        } catch (err) {
            console.error('Erro ao carregar pacientes:', err);
        }
    };

    const pesquisarPaciente = async (valor) => {
        setPesquisa(valor);
        if (valor.trim() === '') return carregarPacientes();
        try {
            const res = await api.get(`/pacientes/pesquisar?nome=${valor}`);
            setPacientes(res.data);
        } catch (err) {
            console.error('Erro ao pesquisar:', err);
        }
    };

    const handleSubmit = async () => {
        try {
            if (editando) {
                await api.put(`/pacientes/${editando}`, form);
                toast.success('Paciente actualizado com sucesso.');
            } else {
                await api.post('/pacientes', form);
                toast.success('Paciente criado com sucesso.');
            }
            setForm({ nome: '', data_nascimento: '', genero: '', contacto: '', endereco: '', alergias: '' });
            setMostrarForm(false);
            setEditando(null);
            carregarPacientes();
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao guardar paciente.');
        }
    };

    const handleEditar = (paciente) => {
        setForm({
            nome: paciente.nome,
            data_nascimento: paciente.data_nascimento?.split('T')[0],
            genero: paciente.genero,
            contacto: paciente.contacto,
            endereco: paciente.endereco,
            alergias: paciente.alergias
        });
        setEditando(paciente.id);
        setMostrarForm(true);
    };

    const handleEliminar = async (id) => {
        if (!window.confirm('Tem a certeza que deseja eliminar este paciente?')) return;
        try {
            await api.delete(`/pacientes/${id}`);
            toast.success('Paciente eliminado.');
            carregarPacientes();
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao eliminar paciente.');
        }
    };

    const abrirPainelClinico = async (paciente) => {
        setPainelPaciente(paciente);
        try {
            const [aRes, mRes] = await Promise.all([
                api.get(`/pacientes/${paciente.id}/alergias`),
                api.get(`/pacientes/${paciente.id}/medicacao-ativa`),
            ]);
            setAlergiasEstruturadas(Array.isArray(aRes.data) ? aRes.data : []);
            setMedicacaoAtiva(Array.isArray(mRes.data) ? mRes.data : []);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao carregar reconciliação clínica.');
            setAlergiasEstruturadas([]);
            setMedicacaoAtiva([]);
        }
    };

    const adicionarAlergiaEstruturada = async () => {
        if (!painelPaciente) return;
        if (!novaAlergia.alergeno.trim()) return toast.warning('Indique o alergéneo.');
        try {
            await api.post(`/pacientes/${painelPaciente.id}/alergias`, novaAlergia);
            setNovaAlergia({ alergeno: '', gravidade: 'Moderada', reacao: '' });
            abrirPainelClinico(painelPaciente);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao adicionar alergia.');
        }
    };

    const removerAlergiaEstruturada = async (alergiaId) => {
        if (!painelPaciente) return;
        try {
            await api.delete(`/pacientes/${painelPaciente.id}/alergias/${alergiaId}`);
            abrirPainelClinico(painelPaciente);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao remover alergia.');
        }
    };

    const adicionarMedicacaoAtiva = async () => {
        if (!painelPaciente) return;
        if (!novaMed.nome_medicamento.trim()) return toast.warning('Indique o nome do medicamento.');
        try {
            await api.post(`/pacientes/${painelPaciente.id}/medicacao-ativa`, novaMed);
            setNovaMed({
                nome_medicamento: '',
                principio_ativo: '',
                dose: '',
                frequencia: '',
                inicio_em: '',
                fim_em: '',
                fonte: 'Paciente',
            });
            abrirPainelClinico(painelPaciente);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao adicionar medicação.');
        }
    };

    const removerMedicacaoAtiva = async (medId) => {
        if (!painelPaciente) return;
        try {
            await api.delete(`/pacientes/${painelPaciente.id}/medicacao-ativa/${medId}`);
            abrirPainelClinico(painelPaciente);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao remover medicação.');
        }
    };

    return (
        <PageShell>
            <PageHeader
                title="Pacientes"
                subtitle="Gestão centralizada de pacientes, contactos e histórico de alergias."
                actions={[
                    <PrimaryButton key="novo" onClick={() => {
                        setMostrarForm(!mostrarForm);
                        setEditando(null);
                        setForm({ nome: '', data_nascimento: '', genero: '', contacto: '', endereco: '', alergias: '' });
                    }}>
                        <Plus size={16} style={{ marginRight: 8 }} />
                        {mostrarForm ? 'Fechar formulário' : 'Novo paciente'}
                    </PrimaryButton>
                ]}
            />

            {mostrarForm && (
                <Card style={{ padding: 24 }}>
                    <div style={styles.formTitle}>
                        <div style={styles.formIcon}><UserRound size={18} color={theme.colors.primary2} /></div>
                        <div>
                            <div style={styles.formHeading}>{editando ? 'Editar Paciente' : 'Novo Paciente'}</div>
                            <div style={styles.formSub}>Actualize os dados clínicos e de contacto com consistência visual e operacional.</div>
                        </div>
                    </div>
                    <div style={styles.grid}>
                        <Input placeholder="Nome completo *" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
                        <Input type="date" value={form.data_nascimento} onChange={(e) => setForm({ ...form, data_nascimento: e.target.value })} />
                        <Select value={form.genero} onChange={(e) => setForm({ ...form, genero: e.target.value })}>
                            <option value="">Género *</option>
                            <option value="Masculino">Masculino</option>
                            <option value="Feminino">Feminino</option>
                        </Select>
                        <Input placeholder="Contacto" value={form.contacto} onChange={(e) => setForm({ ...form, contacto: e.target.value })} />
                        <Input placeholder="Endereço" value={form.endereco} onChange={(e) => setForm({ ...form, endereco: e.target.value })} />
                        <Input placeholder="Alergias conhecidas" value={form.alergias} onChange={(e) => setForm({ ...form, alergias: e.target.value })} />
                    </div>
                    <div style={{ marginTop: 18 }}>
                        <PrimaryButton onClick={handleSubmit}>
                            <Save size={16} style={{ marginRight: 8 }} />
                            {editando ? 'Actualizar paciente' : 'Guardar paciente'}
                        </PrimaryButton>
                    </div>
                </Card>
            )}

            <Card style={{ padding: 18 }}>
                <div style={styles.toolbar}>
                    <SearchField placeholder="Pesquisar paciente por nome..." value={pesquisa} onChange={(e) => pesquisarPaciente(e.target.value)} />
                    <div style={styles.kpi}>
                        <span style={styles.kpiValue}>{pacientes.length}</span>
                        <span style={styles.kpiLabel}>Registos visíveis</span>
                    </div>
                </div>
            </Card>

            <SimpleTable
                columns={['Paciente', 'Género', 'Contacto', 'Alergias', 'Acções']}
                rows={pacientes}
                emptyText="Nenhum paciente encontrado."
                renderRow={(p) => (
                    <div key={p.id} style={styles.row}>
                        <div style={styles.primaryCell}>
                            <div style={styles.avatar}><UserRound size={16} color={theme.colors.primary2} /></div>
                            <div>
                                <div style={styles.rowTitle}>{p.nome}</div>
                                <div style={styles.rowSub}>Ficha de paciente</div>
                            </div>
                        </div>
                        <div style={styles.cell}>{p.genero || '—'}</div>
                        <div style={styles.cell}>{p.contacto || '—'}</div>
                        <div style={styles.cell}>
                            {p.alergias ? (
                                <span style={styles.warningTag}>
                                    <AlertTriangle size={13} />
                                    {p.alergias}
                                </span>
                            ) : '—'}
                        </div>
                        <div style={{ ...styles.cell, display: 'flex', gap: 8 }}>
                            <SecondaryButton style={{ height: 36 }} onClick={() => handleEditar(p)}>
                                <Pencil size={15} style={{ marginRight: 6 }} />
                                Editar
                            </SecondaryButton>
                            <SecondaryButton style={{ height: 36 }} onClick={() => abrirPainelClinico(p)}>
                                <FlaskConical size={15} style={{ marginRight: 6 }} />
                                Reconciliação
                            </SecondaryButton>
                            <DangerButton onClick={() => handleEliminar(p.id)}>
                                <Trash2 size={15} style={{ marginRight: 6 }} />
                                Eliminar
                            </DangerButton>
                        </div>
                    </div>
                )}
            />

            {painelPaciente && (
                <Card style={{ padding: 20 }}>
                    <div style={styles.panelHeader}>
                        <div>
                            <div style={styles.panelTitle}>Reconciliação clínica — {painelPaciente.nome}</div>
                            <div style={styles.panelSub}>Alergias estruturadas e medicação ativa para checks de prescrição.</div>
                        </div>
                        <SecondaryButton onClick={() => setPainelPaciente(null)}>Fechar</SecondaryButton>
                    </div>

                    <div style={styles.panelGrid}>
                        <div>
                            <div style={styles.sectionTitle}><AlertTriangle size={14} /> Alergias estruturadas</div>
                            <div style={styles.formRow}>
                                <Input placeholder="Alergéneo" value={novaAlergia.alergeno} onChange={(e) => setNovaAlergia({ ...novaAlergia, alergeno: e.target.value })} />
                                <Select value={novaAlergia.gravidade} onChange={(e) => setNovaAlergia({ ...novaAlergia, gravidade: e.target.value })}>
                                    <option value="Leve">Leve</option>
                                    <option value="Moderada">Moderada</option>
                                    <option value="Grave">Grave</option>
                                </Select>
                                <Input placeholder="Reação (opcional)" value={novaAlergia.reacao} onChange={(e) => setNovaAlergia({ ...novaAlergia, reacao: e.target.value })} />
                                <PrimaryButton onClick={adicionarAlergiaEstruturada}>Adicionar</PrimaryButton>
                            </div>
                            <div style={styles.listWrap}>
                                {alergiasEstruturadas.length ? alergiasEstruturadas.map((a) => (
                                    <div key={a.id} style={styles.listItem}>
                                        <div>
                                            <div style={styles.itemTitle}>{a.alergeno} <span style={styles.badge}>{a.gravidade || 'N/D'}</span></div>
                                            <div style={styles.itemSub}>{a.reacao || 'Sem reação detalhada'}</div>
                                        </div>
                                        <DangerButton onClick={() => removerAlergiaEstruturada(a.id)}>Remover</DangerButton>
                                    </div>
                                )) : <div style={styles.emptyText}>Sem alergias estruturadas.</div>}
                            </div>
                        </div>

                        <div>
                            <div style={styles.sectionTitle}><PillBottle size={14} /> Medicação ativa</div>
                            <div style={styles.formRow}>
                                <Input placeholder="Medicamento" value={novaMed.nome_medicamento} onChange={(e) => setNovaMed({ ...novaMed, nome_medicamento: e.target.value })} />
                                <Input placeholder="Princípio ativo" value={novaMed.principio_ativo} onChange={(e) => setNovaMed({ ...novaMed, principio_ativo: e.target.value })} />
                                <Input placeholder="Dose" value={novaMed.dose} onChange={(e) => setNovaMed({ ...novaMed, dose: e.target.value })} />
                                <Input placeholder="Frequência" value={novaMed.frequencia} onChange={(e) => setNovaMed({ ...novaMed, frequencia: e.target.value })} />
                                <Input type="date" value={novaMed.inicio_em} onChange={(e) => setNovaMed({ ...novaMed, inicio_em: e.target.value })} />
                                <Input type="date" value={novaMed.fim_em} onChange={(e) => setNovaMed({ ...novaMed, fim_em: e.target.value })} />
                                <Select value={novaMed.fonte} onChange={(e) => setNovaMed({ ...novaMed, fonte: e.target.value })}>
                                    <option value="Paciente">Paciente</option>
                                    <option value="Medico">Médico</option>
                                    <option value="Sistema">Sistema</option>
                                </Select>
                                <PrimaryButton onClick={adicionarMedicacaoAtiva}>Adicionar</PrimaryButton>
                            </div>
                            <div style={styles.listWrap}>
                                {medicacaoAtiva.length ? medicacaoAtiva.map((m) => (
                                    <div key={m.id} style={styles.listItem}>
                                        <div>
                                            <div style={styles.itemTitle}>{m.nome_medicamento} <span style={styles.badge}>{m.fonte}</span></div>
                                            <div style={styles.itemSub}>
                                                {m.principio_ativo || '—'} · {m.dose || 'sem dose'} · {m.frequencia || 'sem frequência'}
                                            </div>
                                        </div>
                                        <DangerButton onClick={() => removerMedicacaoAtiva(m.id)}>Remover</DangerButton>
                                    </div>
                                )) : <div style={styles.emptyText}>Sem medicação ativa registada.</div>}
                            </div>
                        </div>
                    </div>
                </Card>
            )}
        </PageShell>
    );
}

const styles = {
    formTitle: { display: 'flex', gap: 14, alignItems: 'center', marginBottom: 18 },
    formIcon: { width: 44, height: 44, borderRadius: 14, background: '#ecf3ff', display: 'grid', placeItems: 'center' },
    formHeading: { fontSize: 18, fontWeight: 800, color: theme.colors.text },
    formSub: { fontSize: 13, color: theme.colors.textSoft, marginTop: 4 },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 },
    toolbar: { display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center', flexWrap: 'wrap' },
    kpi: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' },
    kpiValue: { fontSize: 22, fontWeight: 800, color: theme.colors.text },
    kpiLabel: { fontSize: 12, color: theme.colors.textMuted },
    row: { display: 'grid', gridTemplateColumns: '1.3fr 0.7fr 0.9fr 1fr 1fr', minWidth: 980, padding: '16px 18px', borderBottom: `1px solid ${theme.colors.border}`, alignItems: 'center' },
    primaryCell: { display: 'flex', alignItems: 'center', gap: 12 },
    avatar: { width: 38, height: 38, borderRadius: 12, display: 'grid', placeItems: 'center', background: '#eef4ff' },
    rowTitle: { fontSize: 14, fontWeight: 700, color: theme.colors.text },
    rowSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
    cell: { fontSize: 14, color: theme.colors.textSoft },
    warningTag: { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 999, background: '#fff7dd', color: '#9a6700', fontSize: 12, fontWeight: 700 },
    panelHeader: { display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', marginBottom: 14 },
    panelTitle: { fontSize: 17, fontWeight: 900, color: theme.colors.text },
    panelSub: { marginTop: 4, fontSize: 13, color: theme.colors.textSoft },
    panelGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 14 },
    sectionTitle: { display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: theme.colors.text, marginBottom: 10 },
    formRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 },
    listWrap: { marginTop: 12, display: 'grid', gap: 8 },
    listItem: { border: `1px solid ${theme.colors.border}`, borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, background: '#fbfdff' },
    itemTitle: { fontSize: 14, fontWeight: 800, color: theme.colors.text },
    itemSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 3 },
    badge: { marginLeft: 8, display: 'inline-block', fontSize: 11, padding: '2px 7px', borderRadius: 999, background: '#eef4ff', color: theme.colors.primary2, fontWeight: 800 },
    emptyText: { fontSize: 13, color: theme.colors.textMuted, padding: '8px 0' },
};