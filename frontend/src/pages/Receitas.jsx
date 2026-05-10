import { useEffect, useMemo, useState } from 'react';
import { CreditCard, Eye, FileText, Pill, Plus, RefreshCw, Save, UserRound, Search } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { Badge, Card, Input, PageHeader, PageShell, PrimaryButton, SecondaryButton, Select, SimpleTable, StatCard } from '../components/ui';
import { theme } from '../styles/theme';
import { formatDateMz, formatDateTimeMz } from '../utils/dateTimeMz';

function rotuloPagamentoFarmacia(row) {
    if (row?.pagamento_farmavida_status === 'Pago') return 'Pago';
    return 'Não pago';
}

/** Se o utilizador tinha unidades e escolhe catálogo com caixas, converte para nº de caixas. */
function quantidadeParaEmbalagensAoEscolherCatalogo(qAnterior, unidadesPorEmbalagem) {
    const p = Number(unidadesPorEmbalagem);
    if (!Number.isFinite(p) || p <= 1) return Math.max(1, Number.parseInt(String(qAnterior), 10) || 1);
    return Math.max(1, Math.ceil(Number(qAnterior) / p));
}

export default function Receitas() {
    const toast = useToast();
    const [receitas, setReceitas] = useState([]);
    const [pacientes, setPacientes] = useState([]);
    const [medicos, setMedicos] = useState([]);
    const [consultas, setConsultas] = useState([]);
    const [mostrarForm, setMostrarForm] = useState(false);
    const [receitaDetalhe, setReceitaDetalhe] = useState(null);
    const [loadingDetalhe, setLoadingDetalhe] = useState(false);
    const [loadingLista, setLoadingLista] = useState(false);
    const [busca, setBusca] = useState('');
    const [filtroStatus, setFiltroStatus] = useState('Todos');
    const [form, setForm] = useState({
        consulta_id: '', paciente_id: '',
        medico_id: '', medicamento: '',
        catalogo_item: '',
        dosagem: '', instrucoes: '',
        quantidade: 1,
    });
    const [catalogoFarmacias, setCatalogoFarmacias] = useState([]);

    useEffect(() => {
        carregarReceitas();
        carregarPacientes();
        carregarMedicos();
        carregarConsultas();
        api
            .get('/integracao/farmacias/medicamentos-catalogo')
            .then((r) => setCatalogoFarmacias(Array.isArray(r.data) ? r.data : []))
            .catch(() => setCatalogoFarmacias([]));
    }, []);

    const carregarReceitas = async () => {
        try {
            setLoadingLista(true);
            const res = await api.get('/receitas');
            setReceitas(res.data);
        } catch (err) {
            mostrarMensagem(err.response?.data?.mensagem || 'Erro ao carregar receitas.', 'erro');
        } finally {
            setLoadingLista(false);
        }
    };

    const carregarPacientes = async () => {
        const res = await api.get('/pacientes');
        setPacientes(res.data);
    };

    const carregarMedicos = async () => {
        const res = await api.get('/medicos');
        setMedicos(res.data);
    };

    const carregarConsultas = async () => {
        const res = await api.get('/consultas');
        setConsultas(res.data);
    };

    const mostrarMensagem = (texto, tipo = 'sucesso') => {
        if (tipo === 'erro') toast.error(texto);
        else if (tipo === 'aviso') toast.warning(texto);
        else toast.success(texto, texto.includes('FarmaVida') ? 9000 : undefined);
    };

    const limparFormReceita = () =>
        setForm({
            consulta_id: '',
            paciente_id: '',
            medico_id: '',
            medicamento: '',
            catalogo_item: '',
            dosagem: '',
            instrucoes: '',
            quantidade: 1,
        });

    const handleSubmit = async () => {
        const faltantes = [];
        if (!form.consulta_id) faltantes.push('consulta');
        if (!form.paciente_id) faltantes.push('paciente');
        if (!form.medico_id) faltantes.push('médico');
        if (!form.medicamento?.trim()) faltantes.push('medicamento');
        if (!form.dosagem?.trim()) faltantes.push('dosagem');
        if (faltantes.length) {
            mostrarMensagem(`Preencha os campos obrigatórios: ${faltantes.join(', ')}.`, 'erro');
            return;
        }
        try {
            const payload = { ...form };
            // catalogo_item = "{farmacia_id}:{med_id}"
            if (payload.catalogo_item) {
                const [farmId, medId] = String(payload.catalogo_item).split(':');
                const mid = Number.parseInt(String(medId || ''), 10);
                payload.medicamento_ref_farmacia_id = String(farmId || '').trim();
                payload.medicamento_ref_id = Number.isFinite(mid) && mid > 0 ? mid : null;
            }
            delete payload.catalogo_item;
            const q = Number.parseInt(String(payload.quantidade ?? 1), 10);
            payload.quantidade = Number.isFinite(q) && q > 0 ? q : 1;
            const opSel = catalogoFarmacias.find(
                (c) => `${c.farmacia_id}:${c.id}` === String(form.catalogo_item || '')
            );
            const upe = opSel ? Number(opSel.unidades_por_embalagem) : null;
            if (Number.isFinite(upe) && upe > 1) payload.unidades_por_embalagem = upe;
            const res = await api.post('/receitas', payload);
            const status = res.data.status_farmavida;
            if (Array.isArray(res.data?.alertas) && res.data.alertas.length) {
                mostrarMensagem(`Checks clínicos: ${res.data.alertas.map((a) => a.mensagem).join(' | ')}`, 'aviso');
            }

            if (status === 'Disponivel') {
                mostrarMensagem(`✅ Receita enviada ao FarmaVida — Medicamento Disponível.`, 'sucesso');
            } else if (status === 'Parcial') {
                mostrarMensagem(`⚠️ Receita enviada ao FarmaVida — Stock Parcial.`, 'aviso');
            } else if (status === 'Indisponivel') {
                mostrarMensagem(`❌ Receita enviada — Medicamento Indisponível no FarmaVida.`, 'erro');
            } else {
                mostrarMensagem(`📋 Receita criada — FarmaVida será sincronizado em breve.`, 'aviso');
            }

            limparFormReceita();
            setMostrarForm(false);
            carregarReceitas();
        } catch (err) {
            mostrarMensagem(err.response?.data?.mensagem || 'Erro ao criar receita.', 'erro');
        }
    };

    const handleReenviar = async () => {
        try {
            const res = await api.post('/receitas/reenviar-pendentes');
            mostrarMensagem(res.data.mensagem, 'sucesso');
            carregarReceitas();
        } catch (err) {
            mostrarMensagem('Erro ao reenviar receitas pendentes.', 'erro');
        }
    };

    const abrirDetalhe = async (id) => {
        try {
            setLoadingDetalhe(true);
            const res = await api.get(`/receitas/${id}`);
            setReceitaDetalhe(res.data);
        } catch (err) {
            mostrarMensagem('Erro ao carregar detalhe da receita.', 'erro');
        } finally {
            setLoadingDetalhe(false);
        }
    };
    const fecharDetalhe = () => {
        setReceitaDetalhe(null);
        setLoadingDetalhe(false);
    };

    const contadores = useMemo(() => ({
        total: receitas.length,
        pendente: receitas.filter((r) => r.status === 'Pendente').length,
        parcial: receitas.filter((r) => r.status === 'Parcial').length,
        disponivel: receitas.filter((r) => r.status === 'Disponivel').length,
        indisponivel: receitas.filter((r) => r.status === 'Indisponivel').length
    }), [receitas]);

    const receitasFiltradas = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        return receitas.filter((r) => {
            const bateStatus = filtroStatus === 'Todos' ? true : r.status === filtroStatus;
            if (!bateStatus) return false;
            if (!termo) return true;
            const alvo = [
                r.paciente,
                r.medico,
                r.diagnostico,
                r.medicamentos_detalhados,
                r.medicamento,
                String(r.id)
            ].join(' ').toLowerCase();
            return alvo.includes(termo);
        });
    }, [receitas, busca, filtroStatus]);

    return (
        <PageShell>
            <PageHeader
                title="Receitas"
                subtitle="Prescrição digital integrada ao FarmaVida com reenvio automático e status assíncrono."
                actions={[
                    <SecondaryButton key="retry" onClick={handleReenviar}>
                        <RefreshCw size={16} style={{ marginRight: 8 }} />
                        Reenviar pendentes
                    </SecondaryButton>,
                    <PrimaryButton key="new" onClick={() => {
                        setMostrarForm(!mostrarForm);
                        limparFormReceita();
                    }}>
                        <Plus size={16} style={{ marginRight: 8 }} />
                        {mostrarForm ? 'Fechar formulário' : 'Nova receita'}
                    </PrimaryButton>
                ]}
            />

            <div style={styles.kpiGrid}>
                <StatCard
                    icon={<FileText size={20} color="#1d4ed8" />}
                    label="Total de receitas"
                    value={contadores.total}
                    hint="Registos emitidos"
                    accent="#dbeafe"
                    onClick={() => setFiltroStatus('Todos')}
                />
                <StatCard
                    icon={<RefreshCw size={20} color="#92400e" />}
                    label="Pendentes"
                    value={contadores.pendente}
                    hint="Aguardam sincronização"
                    accent="#fef3c7"
                    onClick={() => setFiltroStatus('Pendente')}
                />
                <StatCard
                    icon={<Pill size={20} color="#166534" />}
                    label="Disponíveis"
                    value={contadores.disponivel}
                    hint="Com stock confirmado"
                    accent="#dcfce7"
                    onClick={() => setFiltroStatus('Disponivel')}
                />
                <StatCard
                    icon={<Pill size={20} color="#991b1b" />}
                    label="Indisponíveis"
                    value={contadores.indisponivel}
                    hint="Sem stock no retorno"
                    accent="#fee2e2"
                    onClick={() => setFiltroStatus('Indisponivel')}
                />
            </div>

            <Card style={{ padding: 16 }}>
                <div style={styles.filterBar}>
                    <div style={styles.searchWrap}>
                        <Search size={16} color={theme.colors.textMuted} style={styles.searchIcon} />
                        <Input
                            placeholder="Pesquisar por paciente, médico, diagnóstico, medicamento ou nº da receita"
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            style={{ paddingLeft: 40 }}
                        />
                    </div>
                    <Select value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)} style={{ minWidth: 180 }}>
                        <option value="Todos">Todos os status</option>
                        <option value="Pendente">Pendente</option>
                        <option value="Disponivel">Disponível</option>
                        <option value="Parcial">Parcial</option>
                        <option value="Indisponivel">Indisponível</option>
                        <option value="Dispensado">Dispensado</option>
                    </Select>
                </div>
            </Card>

            {mostrarForm && (
                <Card style={{ padding: 24 }}>
                    <div style={styles.head}>
                        <div style={styles.iconWrap}><Pill size={18} color={theme.colors.primary2} /></div>
                        <div>
                            <div style={styles.heading}>Emitir Receita</div>
                            <div style={styles.sub}>A emissão já dispara a integração REST com o FarmaVida.</div>
                        </div>
                    </div>
                    <div style={styles.hintCallout}>
                        <div style={styles.hintCalloutTitle}>Como usar este formulário</div>
                        <ul style={styles.hintList}>
                            <li>
                                <strong>Consulta, paciente e médico</strong> — ligam a receita ao atendimento. A consulta aparece na lista com o paciente e o diagnóstico dessa marcação.
                            </li>
                            <li>
                                <strong>Medicamento</strong> — o nome é obrigatório. Se escolher também uma linha do <strong>catálogo FarmaVida</strong>, o sistema reconhece melhor o produto, verifica stock e estima o valor em MZN para o paciente.
                            </li>
                            <li>
                                <strong>Quantidade a comprar</strong> — é <strong>o que o paciente vai comprar na farmácia</strong>, não “quantos comprimidos por toma”. Se o produto no catálogo vem <strong>em embalagem</strong> (caixa com várias unidades), indique <strong>quantas embalagens</strong> (1 ou 3…); o preço multiplica por embalagem. Se no catálogo só há <strong>uma unidade de venda</strong> ou não há dados de embalagem, este número é a <strong>quantidade desse artigo</strong> a comprar (preço × quantidade).
                            </li>
                            <li>
                                <strong>Dosagem</strong> — como tomar (ex.: &quot;1 comprimido de 12 em 12 h&quot;); é clínica. Os comprimidos necessários ao tratamento vêm da posologia e da duração, não deste campo.
                            </li>
                        </ul>
                    </div>

                    <div style={styles.formBlock}>
                        <div style={styles.formSectionLabel}>1. Consulta e equipa clínica</div>
                        <div style={styles.grid}>
                            <div>
                                <div style={styles.fieldLabel}>Paciente *</div>
                                <Select value={form.paciente_id} onChange={(e) => setForm({ ...form, paciente_id: e.target.value })}>
                                    <option value="">Seleccionar paciente</option>
                                    {pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                                </Select>
                            </div>
                            <div>
                                <div style={styles.fieldLabel}>Médico que prescreve *</div>
                                <Select value={form.medico_id} onChange={(e) => setForm({ ...form, medico_id: e.target.value })}>
                                    <option value="">Seleccionar médico</option>
                                    {medicos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                                </Select>
                            </div>
                            <div>
                                <div style={styles.fieldLabel}>Consulta associada *</div>
                                <Select value={form.consulta_id} onChange={(e) => setForm({ ...form, consulta_id: e.target.value })}>
                                    <option value="">Seleccionar consulta</option>
                                    {consultas.map((c) => <option key={c.id} value={c.id}>{c.paciente} — {c.diagnostico}</option>)}
                                </Select>
                            </div>
                </div>
            </div>

                    <div style={styles.formBlock}>
                        <div style={styles.formSectionLabel}>2. Medicamento, dosagem e quantidade a comprar</div>
                        <div style={styles.grid}>
                            <div style={{ gridColumn: '1 / -1' }}>
                                <div style={styles.fieldLabel}>Catálogo das farmácias (opcional, recomendado)</div>
                                <Select
                                    value={form.catalogo_item}
                                    onChange={(e) => {
                                        const v = e.target.value;
                                        if (!v) return setForm({ ...form, catalogo_item: '' });
                                        const op = catalogoFarmacias.find((c) => `${c.farmacia_id}:${c.id}` === v);
                                        const pack = op ? Number(op.unidades_por_embalagem) : null;
                                        const qAdj =
                                            op && Number.isFinite(pack) && pack > 1
                                                ? quantidadeParaEmbalagensAoEscolherCatalogo(form.quantidade, pack)
                                                : Math.max(1, Number.parseInt(String(form.quantidade), 10) || 1);
                                        setForm({
                                            ...form,
                                            catalogo_item: v,
                                            medicamento: op ? op.nome : form.medicamento,
                                            quantidade: qAdj,
                                        });
                                    }}
                                >
                                    <option value="">Sem escolha do catálogo — só texto livre abaixo</option>
                                    {catalogoFarmacias.map((c) => {
                                        const emb = Number(c.unidades_por_embalagem) > 1 ? ` · emb. ${c.unidades_por_embalagem} un.` : '';
                                        const preco = c.preco != null && c.preco !== '' ? ` · ${Number(c.preco).toFixed(2)} MZN` : '';
                                        return (
                                            <option key={`${c.farmacia_id}:${c.id}`} value={`${c.farmacia_id}:${c.id}`}>
                                                [{c.farmacia_nome}] {c.nome}{emb}{preco} — stock {c.quantidade ?? 0}
                                            </option>
                                        );
                                    })}
                                </Select>
                                <div style={styles.fieldHint}>Ao escolher aqui, o preço estimado e o stock no portal do paciente ficam mais fiéis.</div>
                            </div>
                            <div style={{ gridColumn: '1 / -1' }}>
                                <div style={styles.fieldLabel}>Nome do medicamento (texto livre) *</div>
                                <Input
                                    placeholder="Ex.: Amoxicilina 250 mg"
                                    value={form.medicamento}
                                    onChange={(e) => setForm({ ...form, medicamento: e.target.value, catalogo_item: '' })}
                                />
                                <div style={styles.fieldHint}>Se editar o nome manualmente, a ligação ao catálogo acima é limpa — volte a escolher o catálogo se precisar.</div>
                            </div>
                            <div>
                                <div style={styles.fieldLabel}>Dosagem / posologia resumida *</div>
                                <Input placeholder="Ex.: 1 comprimido de 12 em 12 horas" value={form.dosagem} onChange={(e) => setForm({ ...form, dosagem: e.target.value })} />
                            </div>
                            <div>
                                <div style={styles.fieldLabel}>Instruções extra (opcional)</div>
                                <Input placeholder="Observações para o paciente" value={form.instrucoes} onChange={(e) => setForm({ ...form, instrucoes: e.target.value })} />
                            </div>
                        </div>
                        <div style={styles.qtyHighlight}>
                            <div style={styles.qtyHighlightTitle}>Quantidade a comprar na farmácia *</div>
                            <div style={styles.fieldHint}>
                                Indique <strong>quantos artigos vai comprar</strong> (embalagens/caixas quando o catálogo assim define, ou a unidade de venda quando o medicamento é um só artigo). O valor estimado no portal = preço × esta quantidade. Isto não substitui a dosagem acima.
                                {(() => {
                                    const op = catalogoFarmacias.find((c) => `${c.farmacia_id}:${c.id}` === String(form.catalogo_item || ''));
                                    const p = op ? Number(op.unidades_por_embalagem) : null;
                                    if (!op || !Number.isFinite(p) || p <= 1) return null;
                                    return (
                                        <span>
                                            {' '}
                                            Este produto: cada embalagem tem <strong>{p}</strong> unidades no stock; <strong>{Number(form.quantidade) || 0}</strong> embalagem(ns) pedida(s).
                                        </span>
                                    );
                                })()}
                            </div>
                            <Input
                                type="number"
                                min={1}
                                value={form.quantidade}
                                onChange={(e) => setForm({ ...form, quantidade: Math.max(1, Number.parseInt(e.target.value, 10) || 1) })}
                                style={{ maxWidth: 200, fontSize: 18, fontWeight: 800, textAlign: 'center' }}
                            />
                        </div>
                    </div>
                    <div style={{ marginTop: 18 }}>
                        <PrimaryButton onClick={handleSubmit}>
                            <Save size={16} style={{ marginRight: 8 }} />
                            Emitir e enviar
                        </PrimaryButton>
                    </div>
                </Card>
            )}

            <SimpleTable
                columns={['Paciente', 'Médico', 'Diagnóstico', 'Medicamentos', 'Status', 'Pagamento', 'Data', 'Acções']}
                rows={receitasFiltradas}
                emptyText={loadingLista ? 'A carregar receitas...' : 'Sem resultados para os filtros selecionados.'}
                renderRow={(r) => (
                    <div key={r.id} style={styles.row}>
                        <div style={styles.primaryCell}>
                            <div style={styles.iconWrapSmall}><Pill size={15} color={theme.colors.primary2} /></div>
                            <div>
                                <div style={styles.rowTitle}>{r.paciente}</div>
                                <div style={styles.rowSub}>Receita clínica</div>
                            </div>
                        </div>
                        <div style={styles.cell}>{r.medico}</div>
                        <div style={styles.cell}>{r.diagnostico || 'N/D'}</div>
                        <div style={styles.cell}>{r.medicamentos_detalhados || r.medicamento}</div>
                        <div style={styles.cell}>
                            <Badge tone={r.status === 'Disponivel' ? 'success' : r.status === 'Parcial' ? 'warning' : r.status === 'Indisponivel' ? 'danger' : 'info'}>
                                {r.status}
                            </Badge>
                        </div>
                        <div style={styles.cell}>
                            <Badge tone={r.pagamento_farmavida_status === 'Pago' ? 'success' : 'default'}>
                                {rotuloPagamentoFarmacia(r)}
                            </Badge>
                        </div>
                        <div style={styles.cell}>{r.enviada_em ? formatDateMz(r.enviada_em) : '—'}</div>
                        <div style={styles.cell}>
                            <SecondaryButton style={{ height: 34 }} onClick={() => abrirDetalhe(r.id)}>
                                <Eye size={14} style={{ marginRight: 6 }} />
                                Ver detalhe
                            </SecondaryButton>
                        </div>
                    </div>
                )}
            />

            {(loadingDetalhe || receitaDetalhe) && (
                <div style={styles.modalBackdrop} onClick={fecharDetalhe}>
                    <div style={styles.modalCard} onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                            <div style={styles.heading}>Detalhe da receita</div>
                            <SecondaryButton style={{ height: 34 }} onClick={fecharDetalhe}>Fechar</SecondaryButton>
                        </div>
                        {loadingDetalhe ? (
                            <div style={styles.sub}>A carregar detalhe...</div>
                        ) : (
                            <>
                                <div style={styles.detailTopGrid}>
                                    <div style={styles.detailTopCard}>
                                        <div style={styles.metaTitle}><UserRound size={14} /> Identificação</div>
                                        <div style={styles.sub}><strong>Paciente:</strong> {receitaDetalhe?.paciente}</div>
                                        <div style={styles.sub}><strong>Médico:</strong> {receitaDetalhe?.medico}</div>
                                    </div>
                                    <div style={styles.detailTopCard}>
                                        <div style={styles.metaTitle}><FileText size={14} /> Resumo clínico</div>
                                        <div style={styles.sub}><strong>Diagnóstico:</strong> {receitaDetalhe?.diagnostico || 'N/D'}</div>
                                        <div style={{ marginTop: 8 }}>
                                            <Badge tone={receitaDetalhe?.status === 'Disponivel' ? 'success' : receitaDetalhe?.status === 'Parcial' ? 'warning' : receitaDetalhe?.status === 'Indisponivel' ? 'danger' : 'info'}>
                                                {receitaDetalhe?.status || 'Pendente'}
                                            </Badge>
                                        </div>
                                    </div>
                                    <div style={styles.detailTopCard}>
                                        <div style={styles.metaTitle}><CreditCard size={14} /> Pagamento (FarmaVida)</div>
                                        <div style={{ marginTop: 6 }}>
                                            <Badge tone={receitaDetalhe?.pagamento_farmavida_status === 'Pago' ? 'success' : 'default'}>
                                                {rotuloPagamentoFarmacia(receitaDetalhe)}
                                            </Badge>
                                        </div>
                                        {receitaDetalhe?.pagamento_farmavida_status === 'Pago' && receitaDetalhe?.pagamento_farmavida_em && (
                                            <div style={styles.sub}>
                                                <strong>Pago em:</strong> {formatDateTimeMz(receitaDetalhe.pagamento_farmavida_em)}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {Array.isArray(receitaDetalhe?.medicamentos) && receitaDetalhe.medicamentos.length > 0 ? (
                                    <div style={{ display: 'grid', gap: 10, marginTop: 12, maxHeight: '55vh', overflowY: 'auto', paddingRight: 4 }}>
                                        {receitaDetalhe.medicamentos.map((m, idx) => (
                                            <div key={`det-${idx}`} style={styles.detailItem}>
                                                <div style={styles.rowTitle}>{m.nome_medicamento}</div>
                                                <div style={styles.sub}>
                                                    {m.dose_por_toma || 'Sem dose'} • {m.forma_farmaceutica || 'Sem forma'} • Via {m.via_administracao || 'N/D'} • {m.duracao_dias || 0} dia(s) • Total tratamento {m.quantidade_total || 0} un.
                                                </div>
                                                <div style={styles.sub}>
                                                    Frequência: {m.frequencia_tipo || 'N/D'}
                                                    {m.hora_especifica ? ` • Hora ${m.hora_especifica}` : ''}
                                                    {m.intervalo_horas ? ` • A cada ${m.intervalo_horas}h` : ''}
                                                    {m.condicao_toma ? ` • ${m.condicao_toma}` : ''}
                                                </div>
                                                {m.instrucoes_adicionais && <div style={styles.sub}>Instruções: {m.instrucoes_adicionais}</div>}
                                                <div style={{ marginTop: 6 }}>
                                                    <Badge tone={m.status_farmavida === 'Disponivel' ? 'success' : m.status_farmavida === 'Parcial' ? 'warning' : m.status_farmavida === 'Indisponivel' ? 'danger' : 'info'}>
                                                        {m.status_farmavida || 'Pendente'}
                                                    </Badge>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div style={{ marginTop: 12, color: theme.colors.textSoft, fontSize: 13 }}>
                                        Receita sem itens detalhados (formato legado).
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}
        </PageShell>
    );
}

const styles = {
    hintCallout: {
        padding: '16px 18px',
        borderRadius: 14,
        background: 'linear-gradient(135deg, #eff6ff 0%, #f0f9ff 100%)',
        border: '1px solid #93c5fd',
        marginBottom: 22,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.8)'
    },
    hintCalloutTitle: { fontSize: 15, fontWeight: 900, color: '#1e3a8a', marginBottom: 10 },
    hintList: { margin: 0, paddingLeft: 22, color: '#1e3a5f', fontSize: 13, lineHeight: 1.65 },
    formBlock: {
        marginBottom: 22,
        padding: '18px 18px 20px',
        borderRadius: 14,
        background: '#fafafa',
        border: `1px solid ${theme.colors.border}`
    },
    formSectionLabel: {
        fontSize: 12,
        fontWeight: 900,
        letterSpacing: 0.8,
        textTransform: 'uppercase',
        color: theme.colors.primary2,
        marginBottom: 14
    },
    fieldLabel: { fontSize: 13, fontWeight: 800, color: theme.colors.text, marginBottom: 8 },
    fieldHint: { fontSize: 12, color: theme.colors.textMuted, marginTop: 6, lineHeight: 1.45 },
    qtyHighlight: {
        marginTop: 16,
        padding: '16px 18px',
        borderRadius: 14,
        border: '2px solid #2563eb',
        background: '#fff',
        boxShadow: '0 8px 24px rgba(37, 99, 235, 0.12)'
    },
    qtyHighlightTitle: { fontSize: 15, fontWeight: 900, color: '#1d4ed8', marginBottom: 8 },
    kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 },
    filterBar: { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' },
    searchWrap: { position: 'relative', flex: 1, minWidth: 300 },
    searchIcon: { position: 'absolute', left: 14, top: 14 },
    head: { display: 'flex', gap: 14, marginBottom: 18, alignItems: 'center' },
    iconWrap: { width: 44, height: 44, borderRadius: 14, background: '#eef4ff', display: 'grid', placeItems: 'center' },
    iconWrapSmall: { width: 38, height: 38, borderRadius: 12, background: '#eef4ff', display: 'grid', placeItems: 'center' },
    heading: { fontSize: 18, fontWeight: 800, color: theme.colors.text },
    sub: { fontSize: 13, color: theme.colors.textSoft, marginTop: 4 },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 },
    row: { display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1.2fr 0.8fr 0.75fr 0.8fr 0.9fr', minWidth: 1320, padding: '16px 18px', borderBottom: `1px solid ${theme.colors.border}`, alignItems: 'center' },
    primaryCell: { display: 'flex', alignItems: 'center', gap: 12 },
    rowTitle: { fontSize: 14, fontWeight: 700, color: theme.colors.text },
    rowSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
    cell: { fontSize: 14, color: theme.colors.textSoft },
    detailItem: { border: `1px solid ${theme.colors.border}`, borderRadius: 12, padding: 12, background: '#fbfdff' },
    detailTopGrid: { marginTop: 12, display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' },
    detailTopCard: { border: `1px solid ${theme.colors.border}`, borderRadius: 12, padding: 12, background: '#fbfdff' },
    metaTitle: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, letterSpacing: 0.5, textTransform: 'uppercase', color: theme.colors.textMuted },
    modalBackdrop: {
        position: 'fixed',
        inset: 0,
        background: 'rgba(2, 6, 23, 0.45)',
        display: 'grid',
        placeItems: 'center',
        zIndex: 80,
        padding: 16
    },
    modalCard: {
        width: 'min(980px, 96vw)',
        maxHeight: '88vh',
        overflow: 'hidden',
        background: '#fff',
        borderRadius: 16,
        border: `1px solid ${theme.colors.border}`,
        padding: 18
    }
};