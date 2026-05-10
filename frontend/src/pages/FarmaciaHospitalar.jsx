import { useEffect, useMemo, useState } from 'react';
import { ClipboardPlus, History, Package, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, DangerButton, Input, PageHeader, PageShell, PrimaryButton, SearchField, SecondaryButton, Select, SimpleTable } from '../components/ui';
import { theme } from '../styles/theme';
import { formatDateTimeMz } from '../utils/dateTimeMz';

export default function FarmaciaHospitalar() {
    const toast = useToast();
    const [lista, setLista] = useState([]);
    const [movimentos, setMovimentos] = useState([]);
    const [pesquisa, setPesquisa] = useState('');
    const [mostrarForm, setMostrarForm] = useState(false);
    const [editandoId, setEditandoId] = useState(null);
    const [form, setForm] = useState({
        nome: '',
        principio_ativo: '',
        forma_farmaceutica: '',
        dosagem: '',
        lote: '',
        validade: '',
        quantidade: 0,
        servico_destino: '',
        preco_referencia: 5,
        ativo: true,
    });

    const carregar = async () => {
        try {
            const res = await api.get('/farmacia-hospitalar/medicamentos');
            setLista(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao carregar medicamentos da farmácia hospitalar.');
        }
    };

    const carregarMovimentos = async () => {
        try {
            const res = await api.get('/farmacia-hospitalar/movimentos');
            setMovimentos(Array.isArray(res.data) ? res.data : []);
        } catch {
            setMovimentos([]);
        }
    };

    useEffect(() => {
        carregar();
        carregarMovimentos();
    }, []);

    const limpar = () => {
        setForm({
            nome: '',
            principio_ativo: '',
            forma_farmaceutica: '',
            dosagem: '',
            lote: '',
            validade: '',
            quantidade: 0,
            servico_destino: '',
            preco_referencia: 5,
            ativo: true,
        });
        setEditandoId(null);
    };

    const guardar = async () => {
        if (!String(form.nome || '').trim()) {
            toast.error('Informe o nome do medicamento.');
            return;
        }
        try {
            const payload = {
                ...form,
                quantidade: Number.parseInt(String(form.quantidade || 0), 10) || 0,
            };
            if (editandoId) {
                await api.put(`/farmacia-hospitalar/medicamentos/${editandoId}`, payload);
                toast.success('Medicamento actualizado.');
            } else {
                await api.post('/farmacia-hospitalar/medicamentos', payload);
                toast.success('Medicamento cadastrado.');
            }
            limpar();
            setMostrarForm(false);
            carregar();
            carregarMovimentos();
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao guardar medicamento hospitalar.');
        }
    };

    const editar = (m) => {
        setForm({
            nome: m.nome || '',
            principio_ativo: m.principio_ativo || '',
            forma_farmaceutica: m.forma_farmaceutica || '',
            dosagem: m.dosagem || '',
            lote: m.lote || '',
            validade: m.validade ? String(m.validade).slice(0, 10) : '',
            quantidade: m.quantidade ?? 0,
            servico_destino: m.servico_destino || '',
            preco_referencia: m.preco_referencia ?? 5,
            ativo: Boolean(m.ativo),
        });
        setEditandoId(m.id);
        setMostrarForm(true);
    };

    const eliminar = async (id) => {
        if (!window.confirm('Deseja eliminar este medicamento da farmácia hospitalar?')) return;
        try {
            await api.delete(`/farmacia-hospitalar/medicamentos/${id}`);
            toast.success('Medicamento eliminado.');
            carregar();
            carregarMovimentos();
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao eliminar medicamento hospitalar.');
        }
    };

    const linhas = useMemo(() => {
        const t = pesquisa.trim().toLowerCase();
        if (!t) return lista;
        return lista.filter((m) =>
            `${m.nome || ''} ${m.principio_ativo || ''} ${m.lote || ''} ${m.servico_destino || ''}`.toLowerCase().includes(t)
        );
    }, [lista, pesquisa]);

    const rotuloTipoMovimento = (t) => {
        if (t === 'dispensa') return 'Dispensa';
        if (t === 'entrada') return 'Entrada';
        if (t === 'ajuste') return 'Ajuste';
        return t || '—';
    };

    return (
        <PageShell>
            <PageHeader
                title="Farmácia Hospitalar"
                subtitle="Cadastro e controlo de stock por lote, validade e serviço."
                actions={[
                    <PrimaryButton key="novo" onClick={() => {
                        setMostrarForm(!mostrarForm);
                        if (!mostrarForm) limpar();
                    }}>
                        <Plus size={16} style={{ marginRight: 8 }} />
                        {mostrarForm ? 'Fechar formulário' : 'Novo medicamento'}
                    </PrimaryButton>,
                ]}
            />

            {mostrarForm && (
                <Card style={{ padding: 20 }}>
                    <div style={styles.formHead}>
                        <div style={styles.icon}><ClipboardPlus size={18} color={theme.colors.primary2} /></div>
                        <div>
                            <div style={styles.formTitle}>{editandoId ? 'Editar medicamento' : 'Cadastrar medicamento'}</div>
                            <div style={styles.formSub}>Evita faltas em atendimento e melhora a reconciliação terapêutica.</div>
                        </div>
                    </div>
                    <div style={styles.grid}>
                        <Input placeholder="Nome do medicamento *" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
                        <Input placeholder="Princípio activo" value={form.principio_ativo} onChange={(e) => setForm({ ...form, principio_ativo: e.target.value })} />
                        <Input placeholder="Forma farmacêutica" value={form.forma_farmaceutica} onChange={(e) => setForm({ ...form, forma_farmaceutica: e.target.value })} />
                        <Input placeholder="Dosagem" value={form.dosagem} onChange={(e) => setForm({ ...form, dosagem: e.target.value })} />
                        <Input placeholder="Lote" value={form.lote} onChange={(e) => setForm({ ...form, lote: e.target.value })} />
                        <Input type="date" value={form.validade} onChange={(e) => setForm({ ...form, validade: e.target.value })} />
                        <Input type="number" min={0} placeholder="Quantidade em stock" value={form.quantidade} onChange={(e) => setForm({ ...form, quantidade: e.target.value })} />
                        <Input type="number" min={0} step="0.01" placeholder="Taxa moderadora (MZN)" value={form.preco_referencia} onChange={(e) => setForm({ ...form, preco_referencia: e.target.value })} />
                        <Input placeholder="Serviço destino (ex.: Pediatria)" value={form.servico_destino} onChange={(e) => setForm({ ...form, servico_destino: e.target.value })} />
                        <Select value={String(form.ativo)} onChange={(e) => setForm({ ...form, ativo: e.target.value === 'true' })}>
                            <option value="true">Activo</option>
                            <option value="false">Inactivo</option>
                        </Select>
                    </div>
                    <div style={{ marginTop: 14 }}>
                        <PrimaryButton onClick={guardar}>
                            <Save size={16} style={{ marginRight: 8 }} />
                            {editandoId ? 'Guardar alterações' : 'Cadastrar medicamento'}
                        </PrimaryButton>
                    </div>
                </Card>
            )}

            <Card style={{ padding: 16 }}>
                <div style={styles.toolbar}>
                    <SearchField placeholder="Pesquisar por nome, princípio activo, lote ou serviço..." value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} />
                    <div style={styles.kpi}>
                        <span style={styles.kpiV}>{linhas.length}</span>
                        <span style={styles.kpiL}>Itens</span>
                    </div>
                </div>
            </Card>

            <SimpleTable
                columns={['Medicamento', 'Lote/Validade', 'Stock', 'Taxa', 'Serviço', 'Acções']}
                rows={linhas}
                emptyText="Nenhum medicamento cadastrado na farmácia hospitalar."
                renderRow={(m) => (
                    <div key={m.id} style={styles.row}>
                        <div style={styles.firstCell}>
                            <div style={styles.iconSmall}><Package size={15} color={theme.colors.primary2} /></div>
                            <div>
                                <div style={styles.tt}>{m.nome}</div>
                                <div style={styles.sub}>{m.principio_ativo || 'Sem princípio activo informado'}</div>
                            </div>
                        </div>
                        <div style={styles.cell}>{m.lote || '—'} {m.validade ? `• ${String(m.validade).slice(0, 10)}` : ''}</div>
                        <div style={styles.cell}>{m.quantidade ?? 0}</div>
                        <div style={styles.cell}>{m.preco_referencia != null ? `${Number(m.preco_referencia).toFixed(2)} MZN` : '5.00 MZN'}</div>
                        <div style={styles.cell}>{m.servico_destino || 'Geral'}</div>
                        <div style={{ ...styles.cell, display: 'flex', gap: 8 }}>
                            <SecondaryButton style={{ height: 36 }} onClick={() => editar(m)}>
                                <Pencil size={14} style={{ marginRight: 6 }} />
                                Editar
                            </SecondaryButton>
                            <DangerButton onClick={() => eliminar(m.id)}>
                                <Trash2 size={14} style={{ marginRight: 6 }} />
                                Eliminar
                            </DangerButton>
                        </div>
                    </div>
                )}
            />

            <Card style={{ padding: '14px 18px', marginTop: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <History size={18} color={theme.colors.primary2} />
                    <div style={{ fontSize: 16, fontWeight: 800, color: theme.colors.text }}>Registo de movimentos</div>
                </div>
                <div style={{ fontSize: 13, color: theme.colors.textSoft }}>Dispensas ao paciente, entradas no cadastro e futuros ajustes.</div>
            </Card>

            <SimpleTable
                columns={['Data', 'Tipo', 'Medicamento', 'Quantidade', 'Lote', 'Paciente', 'Detalhe']}
                rows={movimentos}
                emptyText="Ainda não há movimentos registados."
                renderRow={(mv) => (
                    <div key={mv._key ?? `${mv.quando}-${mv.tipo}-${mv.medicamento}`} style={styles.rowMov}>
                        <div style={styles.cell}>{mv.quando ? formatDateTimeMz(mv.quando) : '—'}</div>
                        <div style={styles.cell}>{rotuloTipoMovimento(mv.tipo)}</div>
                        <div style={styles.cell}>{mv.medicamento}</div>
                        <div style={styles.cell}>{mv.quantidade ?? '—'}</div>
                        <div style={styles.cell}>{mv.lote || '—'}</div>
                        <div style={styles.cell}>{mv.paciente || '—'}</div>
                        <div style={styles.cellMuted}>{mv.linha_receita || mv.observacao || '—'}</div>
                    </div>
                )}
            />
        </PageShell>
    );
}

const styles = {
    formHead: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 },
    icon: { width: 40, height: 40, borderRadius: 12, background: '#ecf3ff', display: 'grid', placeItems: 'center' },
    formTitle: { fontSize: 17, fontWeight: 800, color: theme.colors.text },
    formSub: { fontSize: 13, color: theme.colors.textSoft, marginTop: 3 },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 },
    toolbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
    kpi: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' },
    kpiV: { fontSize: 20, fontWeight: 800, color: theme.colors.text },
    kpiL: { fontSize: 12, color: theme.colors.textMuted },
    row: { display: 'grid', gridTemplateColumns: '1.3fr 1fr 0.6fr 0.7fr 0.9fr 1fr', minWidth: 1160, padding: '15px 18px', borderBottom: `1px solid ${theme.colors.border}`, alignItems: 'center' },
    firstCell: { display: 'flex', alignItems: 'center', gap: 10 },
    iconSmall: { width: 34, height: 34, borderRadius: 10, background: '#eef4ff', display: 'grid', placeItems: 'center' },
    tt: { fontSize: 14, fontWeight: 700, color: theme.colors.text },
    sub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
    cell: { fontSize: 14, color: theme.colors.textSoft },
    cellMuted: { fontSize: 13, color: theme.colors.textMuted, lineHeight: 1.35 },
    rowMov: {
        display: 'grid',
        gridTemplateColumns: '1fr 0.75fr 1.1fr 0.55fr 0.7fr 0.9fr 1.25fr',
        minWidth: 1180,
        padding: '14px 18px',
        borderBottom: `1px solid ${theme.colors.border}`,
        alignItems: 'center',
        gap: 8,
    },
};

