import { useEffect, useState } from 'react';
import { CalendarClock, FileText, Pencil, Plus, Save, Stethoscope, Trash2, FlaskConical, Activity } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, DangerButton, Input, PageHeader, PageShell, PrimaryButton, SecondaryButton, Select, SimpleTable, Textarea } from '../components/ui';
import { theme } from '../styles/theme';

export default function Consultas() {
    const toast = useToast();
    const [consultas, setConsultas] = useState([]);
    const [marcacoesPresenciais, setMarcacoesPresenciais] = useState([]);
    const [pacientes, setPacientes] = useState([]);
    const [medicos, setMedicos] = useState([]);
    const [mostrarForm, setMostrarForm] = useState(false);
    const [editando, setEditando] = useState(null);
    const [pedidoOrigem, setPedidoOrigem] = useState(null);
    const [form, setForm] = useState({
        paciente_id: '', medico_id: '',
        data_consulta: '', diagnostico: '', observacoes: ''
    });
    const [consultaEhr, setConsultaEhr] = useState(null);
    const [episodioEhrId, setEpisodioEhrId] = useState(null);
    const [exames, setExames] = useState([]);
    const [resultadosExame, setResultadosExame] = useState([]);
    const [exameSel, setExameSel] = useState(null);
    const [novoExame, setNovoExame] = useState({ tipo: '', prioridade: 'Rotina', observacoes: '' });
    const [novoResultado, setNovoResultado] = useState({ resumo: '', anexo_url: '', critico: false, valores: '' });

    useEffect(() => {
        carregarConsultas();
        carregarMarcacoesPresenciais();
        carregarPacientes();
        carregarMedicos();
    }, []);

    const carregarConsultas = async () => {
        try {
            const res = await api.get('/consultas');
            setConsultas(res.data);
        } catch (err) {
            console.error('Erro ao carregar consultas:', err);
        }
    };

    const carregarMarcacoesPresenciais = async () => {
        try {
            const res = await api.get('/consultas-online/pedidos/presenciais');
            setMarcacoesPresenciais(res.data);
        } catch (err) {
            console.error('Erro ao carregar marcações presenciais:', err);
            const status = err.response?.status;
            if (status === 404) {
                mostrarMensagem('Backend desactualizado: reinicie o servidor para activar marcações presenciais.', 'erro');
            } else {
                mostrarMensagem(err.response?.data?.mensagem || 'Erro ao carregar marcações presenciais.', 'erro');
            }
        }
    };

    const carregarPacientes = async () => {
        try {
            const res = await api.get('/pacientes');
            setPacientes(res.data);
        } catch (err) {
            console.error('Erro ao carregar pacientes:', err);
        }
    };

    const carregarMedicos = async () => {
        try {
            const res = await api.get('/medicos');
            setMedicos(res.data);
        } catch (err) {
            console.error('Erro ao carregar médicos:', err);
        }
    };

    const mostrarMensagem = (texto, tipo = 'sucesso') => {
        if (tipo === 'erro') toast.error(texto);
        else if (tipo === 'aviso') toast.warning(texto);
        else toast.success(texto);
    };

    const handleSubmit = async () => {
        try {
            if (editando) {
                await api.put(`/consultas/${editando}`, form);
                mostrarMensagem('Consulta actualizada com sucesso.');
            } else {
                const res = await api.post('/consultas', pedidoOrigem ? { ...form, pedido_id: pedidoOrigem } : form);
                if (res.data.alerta_alergias) {
                    mostrarMensagem(`⚠️ ${res.data.alerta_alergias}`, 'aviso');
                } else {
                    mostrarMensagem('Consulta criada com sucesso.');
                }
            }
            setForm({ paciente_id: '', medico_id: '', data_consulta: '', diagnostico: '', observacoes: '' });
            setMostrarForm(false);
            setEditando(null);
            setPedidoOrigem(null);
            carregarConsultas();
            carregarMarcacoesPresenciais();
        } catch (err) {
            mostrarMensagem('Erro ao guardar consulta.', 'erro');
        }
    };

    const handleEditar = (consulta) => {
        setForm({
            paciente_id: consulta.paciente_id,
            medico_id: consulta.medico_id,
            data_consulta: consulta.data_consulta?.split('T')[0],
            diagnostico: consulta.diagnostico,
            observacoes: consulta.observacoes
        });
        setEditando(consulta.id);
        setMostrarForm(true);
        setPedidoOrigem(null);
    };

    const iniciarRegistroDeMarcacao = (m) => {
        const d = (m.data_pretendida || '').slice(0, 10);
        const dataLocal = d ? `${d}T09:00` : '';
        setForm({
            paciente_id: m.paciente_id || '',
            medico_id: '',
            data_consulta: dataLocal,
            diagnostico: '',
            observacoes: `Consulta presencial marcada (${m.distrito || 'N/D'}).`
        });
        setPedidoOrigem(m.id);
        setEditando(null);
        setMostrarForm(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleEliminar = async (id) => {
        if (!window.confirm('Tem a certeza que deseja eliminar esta consulta?')) return;
        try {
            await api.delete(`/consultas/${id}`);
            mostrarMensagem('Consulta eliminada.');
            carregarConsultas();
        } catch (err) {
            mostrarMensagem('Erro ao eliminar consulta.', 'erro');
        }
    };

    const abrirEhr = async (consulta) => {
        setConsultaEhr(consulta);
        setExameSel(null);
        setResultadosExame([]);
        try {
            const epiRes = await api.get(`/ehr/pacientes/${consulta.paciente_id}/episodios`);
            const lista = Array.isArray(epiRes.data) ? epiRes.data : [];
            let episodio = lista.find((e) => Number(e.consulta_id) === Number(consulta.id));
            if (!episodio) {
                const c = await api.post(`/ehr/pacientes/${consulta.paciente_id}/episodios`, {
                    consulta_id: consulta.id,
                    tipo: 'Ambulatorio',
                    motivo: consulta.diagnostico || 'Seguimento de consulta',
                });
                episodio = { id: c.data?.id, consulta_id: consulta.id };
            }
            const episodioId = Number(episodio?.id);
            setEpisodioEhrId(episodioId || null);
            if (episodioId) {
                const exRes = await api.get(`/ehr/episodios/${episodioId}/exames`);
                setExames(Array.isArray(exRes.data) ? exRes.data : []);
            } else {
                setExames([]);
            }
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao abrir EHR da consulta.');
            setEpisodioEhrId(null);
            setExames([]);
        }
    };

    const criarExame = async () => {
        if (!episodioEhrId) return toast.warning('Episódio clínico não encontrado.');
        if (!novoExame.tipo.trim()) return toast.warning('Indique o tipo de exame.');
        try {
            await api.post(`/ehr/episodios/${episodioEhrId}/exames`, novoExame);
            setNovoExame({ tipo: '', prioridade: 'Rotina', observacoes: '' });
            const exRes = await api.get(`/ehr/episodios/${episodioEhrId}/exames`);
            setExames(Array.isArray(exRes.data) ? exRes.data : []);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao criar exame.');
        }
    };

    const abrirResultados = async (exame) => {
        setExameSel(exame);
        try {
            const r = await api.get(`/ehr/exames/${exame.id}/resultados`);
            setResultadosExame(Array.isArray(r.data) ? r.data : []);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao listar resultados.');
            setResultadosExame([]);
        }
    };

    const registarResultado = async () => {
        if (!exameSel?.id) return toast.warning('Seleccione um exame.');
        try {
            let valores = null;
            if (novoResultado.valores.trim()) {
                try {
                    valores = JSON.parse(novoResultado.valores);
                } catch {
                    return toast.warning('Valores JSON inválidos.');
                }
            }
            await api.post(`/ehr/exames/${exameSel.id}/resultados`, {
                resumo: novoResultado.resumo || null,
                anexo_url: novoResultado.anexo_url || null,
                critico: novoResultado.critico,
                valores,
            });
            setNovoResultado({ resumo: '', anexo_url: '', critico: false, valores: '' });
            abrirResultados(exameSel);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao registar resultado.');
        }
    };

    const corMensagem = {
        sucesso: { backgroundColor: '#d4edda', color: '#155724' },
        aviso: { backgroundColor: '#fff3cd', color: '#856404' },
        erro: { backgroundColor: '#f8d7da', color: '#721c24' }
    };

    return (
        <PageShell>
            <PageHeader
                title="Consultas"
                subtitle="Agenda clínica, registo de diagnóstico e acompanhamento rápido."
                actions={[
                    <PrimaryButton key="nova" onClick={() => {
                        setMostrarForm(!mostrarForm);
                        setEditando(null);
                        setForm({ paciente_id: '', medico_id: '', data_consulta: '', diagnostico: '', observacoes: '' });
                    }}>
                        <Plus size={16} style={{ marginRight: 8 }} />
                        {mostrarForm ? 'Fechar formulário' : 'Nova consulta'}
                    </PrimaryButton>
                ]}
            />

            <Card style={{ padding: 18, marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'center' }}>
                    <div>
                        <div style={{ fontSize: 16, fontWeight: 900, color: theme.colors.text }}>Marcações presenciais</div>
                        <div style={{ fontSize: 13, color: theme.colors.textSoft, marginTop: 4 }}>Pedidos presenciais enviados pelo portal do paciente.</div>
                    </div>
                    <div style={{ fontSize: 12, color: theme.colors.textMuted, fontWeight: 800 }}>{marcacoesPresenciais.length} pendente(s)</div>
                </div>
                <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
                    {marcacoesPresenciais.length === 0 ? (
                        <div style={{ color: theme.colors.textSoft, fontSize: 13 }}>Nenhuma marcação presencial pendente.</div>
                    ) : marcacoesPresenciais.map((m) => (
                        <div key={m.id} style={{ border: `1px solid ${theme.colors.border}`, borderRadius: 14, padding: 12, background: '#fbfdff', display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                            <div>
                                <div style={{ fontWeight: 900, color: theme.colors.text }}>{m.paciente}</div>
                                <div style={{ fontSize: 12, color: theme.colors.textMuted, marginTop: 4 }}>
                                    {m.estado} • {m.distrito || 'N/D'} • {m.data_pretendida ? new Date(m.data_pretendida).toLocaleDateString('pt-PT') : 'N/D'}
                                </div>
                            </div>
                            <SecondaryButton style={{ height: 36 }} onClick={() => iniciarRegistroDeMarcacao(m)}>
                                <FileText size={15} style={{ marginRight: 6 }} />
                                Registar consulta
                            </SecondaryButton>
                        </div>
                    ))}
                </div>
            </Card>

            {mostrarForm && (
                <Card style={{ padding: 24 }}>
                    <div style={styles.headerForm}>
                        <div style={styles.iconWrap}><Stethoscope size={18} color={theme.colors.primary2} /></div>
                        <div>
                            <div style={styles.heading}>{editando ? 'Editar Consulta' : 'Nova Consulta'}</div>
                            <div style={styles.sub}>
                                {pedidoOrigem ? 'A registar a partir de marcação presencial.' : 'Associe paciente, médico e diagnóstico num fluxo claro e legível.'}
                            </div>
                        </div>
                    </div>
                    <div style={styles.grid}>
                        <Select value={form.paciente_id} onChange={(e) => setForm({ ...form, paciente_id: e.target.value })}>
                            <option value="">Seleccionar Paciente *</option>
                            {pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                        </Select>
                        <Select value={form.medico_id} onChange={(e) => setForm({ ...form, medico_id: e.target.value })}>
                            <option value="">Seleccionar Médico *</option>
                            {medicos.map((m) => <option key={m.id} value={m.id}>{m.nome} — {m.especialidade}</option>)}
                        </Select>
                        <Input type="datetime-local" value={form.data_consulta} onChange={(e) => setForm({ ...form, data_consulta: e.target.value })} />
                    </div>
                    <div style={{ marginTop: 14, display: 'grid', gap: 14 }}>
                        <Textarea placeholder="Diagnóstico *" value={form.diagnostico} onChange={(e) => setForm({ ...form, diagnostico: e.target.value })} />
                        <Textarea placeholder="Observações" value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} />
                    </div>
                    <div style={{ marginTop: 18 }}>
                        <PrimaryButton onClick={handleSubmit}>
                            <Save size={16} style={{ marginRight: 8 }} />
                            {editando ? 'Actualizar consulta' : 'Guardar consulta'}
                        </PrimaryButton>
                    </div>
                </Card>
            )}

            <SimpleTable
                columns={['Paciente', 'Médico', 'Data', 'Diagnóstico', 'Acções']}
                rows={consultas}
                emptyText="Nenhuma consulta encontrada."
                renderRow={(c) => (
                    <div key={c.id} style={styles.row}>
                        <div style={styles.primaryCell}>
                            <div style={styles.iconWrapSmall}><Stethoscope size={15} color={theme.colors.primary2} /></div>
                            <div>
                                <div style={styles.rowTitle}>{c.paciente}</div>
                                <div style={styles.rowSub}>Consulta clínica</div>
                            </div>
                        </div>
                        <div style={styles.cell}>{c.medico}</div>
                        <div style={styles.cell}><CalendarClock size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />{new Date(c.data_consulta).toLocaleDateString('pt-PT')}</div>
                        <div style={styles.cell}>{c.diagnostico}</div>
                        <div style={{ ...styles.cell, display: 'flex', gap: 8 }}>
                            <SecondaryButton style={{ height: 36 }} onClick={() => handleEditar(c)}>
                                <Pencil size={15} style={{ marginRight: 6 }} />
                                Editar
                            </SecondaryButton>
                            <SecondaryButton style={{ height: 36 }} onClick={() => abrirEhr(c)}>
                                <FlaskConical size={15} style={{ marginRight: 6 }} />
                                EHR/Exames
                            </SecondaryButton>
                            <DangerButton onClick={() => handleEliminar(c.id)}>
                                <Trash2 size={15} style={{ marginRight: 6 }} />
                                Eliminar
                            </DangerButton>
                        </div>
                    </div>
                )}
            />

            {consultaEhr && (
                <Card style={{ padding: 20 }}>
                    <div style={styles.panelHeader}>
                        <div>
                            <div style={styles.heading}>EHR e Exames — {consultaEhr.paciente}</div>
                            <div style={styles.sub}>Consulta #{consultaEhr.id} · Episódio {episodioEhrId || 'N/D'}</div>
                        </div>
                        <SecondaryButton onClick={() => setConsultaEhr(null)}>Fechar</SecondaryButton>
                    </div>

                    <div style={styles.ehrGrid}>
                        <div>
                            <div style={styles.sectionTitle}><Activity size={14} /> Novo pedido de exame</div>
                            <div style={styles.grid}>
                                <Input placeholder="Tipo de exame (ex.: Hemograma)" value={novoExame.tipo} onChange={(e) => setNovoExame({ ...novoExame, tipo: e.target.value })} />
                                <Select value={novoExame.prioridade} onChange={(e) => setNovoExame({ ...novoExame, prioridade: e.target.value })}>
                                    <option value="Rotina">Rotina</option>
                                    <option value="Urgente">Urgente</option>
                                    <option value="Critico">Crítico</option>
                                </Select>
                            </div>
                            <Textarea placeholder="Observações do pedido" value={novoExame.observacoes} onChange={(e) => setNovoExame({ ...novoExame, observacoes: e.target.value })} />
                            <div style={{ marginTop: 10 }}>
                                <PrimaryButton onClick={criarExame}>Criar pedido</PrimaryButton>
                            </div>

                            <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
                                {exames.length ? exames.map((e) => (
                                    <div key={e.id} style={styles.examItem}>
                                        <div>
                                            <div style={styles.rowTitle}>{e.tipo} <span style={styles.badge}>{e.prioridade}</span></div>
                                            <div style={styles.rowSub}>{e.estado} · {e.criado_em ? new Date(e.criado_em).toLocaleString('pt-PT') : ''}</div>
                                        </div>
                                        <SecondaryButton style={{ height: 34 }} onClick={() => abrirResultados(e)}>Resultados</SecondaryButton>
                                    </div>
                                )) : <div style={styles.cell}>Sem pedidos de exame.</div>}
                            </div>
                        </div>

                        <div>
                            <div style={styles.sectionTitle}><FlaskConical size={14} /> Resultados {exameSel ? `— ${exameSel.tipo}` : ''}</div>
                            {!exameSel ? (
                                <div style={styles.cell}>Seleccione um exame para ver/registar resultados.</div>
                            ) : (
                                <>
                                    <Textarea placeholder="Resumo do resultado" value={novoResultado.resumo} onChange={(e) => setNovoResultado({ ...novoResultado, resumo: e.target.value })} />
                                    <div style={styles.grid}>
                                        <Input placeholder="URL de anexo (opcional)" value={novoResultado.anexo_url} onChange={(e) => setNovoResultado({ ...novoResultado, anexo_url: e.target.value })} />
                                        <Input placeholder='Valores JSON (opcional), ex: {"hb":11.2}' value={novoResultado.valores} onChange={(e) => setNovoResultado({ ...novoResultado, valores: e.target.value })} />
                                        <Select value={novoResultado.critico ? '1' : '0'} onChange={(e) => setNovoResultado({ ...novoResultado, critico: e.target.value === '1' })}>
                                            <option value="0">Resultado não crítico</option>
                                            <option value="1">Resultado crítico</option>
                                        </Select>
                                    </div>
                                    <div style={{ marginTop: 10 }}>
                                        <PrimaryButton onClick={registarResultado}>Registar resultado</PrimaryButton>
                                    </div>

                                    <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
                                        {resultadosExame.length ? resultadosExame.map((r) => (
                                            <div key={r.id} style={styles.examItem}>
                                                <div>
                                                    <div style={styles.rowTitle}>{r.resumo || 'Sem resumo'} {Number(r.critico) === 1 ? <span style={{ ...styles.badge, background: '#fee2e2', color: '#b91c1c' }}>CRÍTICO</span> : null}</div>
                                                    <div style={styles.rowSub}>{r.criado_em ? new Date(r.criado_em).toLocaleString('pt-PT') : ''}</div>
                                                </div>
                                                {r.anexo_url ? <a href={r.anexo_url} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700, color: theme.colors.primary2 }}>Abrir anexo</a> : null}
                                            </div>
                                        )) : <div style={styles.cell}>Sem resultados registados.</div>}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </Card>
            )}
        </PageShell>
    );
}

const styles = {
    headerForm: { display: 'flex', gap: 14, marginBottom: 18, alignItems: 'center' },
    iconWrap: { width: 44, height: 44, borderRadius: 14, background: '#eef4ff', display: 'grid', placeItems: 'center' },
    iconWrapSmall: { width: 38, height: 38, borderRadius: 12, background: '#eef4ff', display: 'grid', placeItems: 'center' },
    heading: { fontSize: 18, fontWeight: 800, color: theme.colors.text },
    sub: { fontSize: 13, color: theme.colors.textSoft, marginTop: 4 },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 },
    row: { display: 'grid', gridTemplateColumns: '1.15fr 1fr 0.9fr 1.1fr 1fr', minWidth: 1020, padding: '16px 18px', borderBottom: `1px solid ${theme.colors.border}`, alignItems: 'center' },
    primaryCell: { display: 'flex', alignItems: 'center', gap: 12 },
    rowTitle: { fontSize: 14, fontWeight: 700, color: theme.colors.text },
    rowSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
    cell: { fontSize: 14, color: theme.colors.textSoft },
    panelHeader: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
    ehrGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 14 },
    sectionTitle: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 900, color: theme.colors.text, marginBottom: 8 },
    examItem: { border: `1px solid ${theme.colors.border}`, borderRadius: 10, padding: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, background: '#fbfdff' },
    badge: { marginLeft: 8, display: 'inline-block', fontSize: 11, padding: '2px 7px', borderRadius: 999, background: '#eef4ff', color: theme.colors.primary2, fontWeight: 800 },
};