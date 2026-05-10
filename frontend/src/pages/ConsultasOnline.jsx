import { useEffect, useState } from 'react';
import { CheckCircle2, MessageSquare, PlayCircle, Plus, SendHorizonal, ShieldAlert, Trash2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import { Badge, Card, Input, PageHeader, PageShell, PrimaryButton, SecondaryButton, Select, Textarea } from '../components/ui';
import { theme } from '../styles/theme';

const MEDICAMENTOS = [
    'Paracetamol 500mg', 'Amoxicilina 250mg', 'Metformina 850mg', 'Ibuprofeno 400mg',
    'Artemeter + Lumefantrina', 'Losartan 50mg', 'Amlodipina 5mg', 'Captopril 25mg',
    'Omeprazol 20mg', 'Azitromicina 500mg'
];

const FORMA_OPCOES = ['Comprimido', 'Cápsula', 'Xarope (ml)', 'Injecção', 'Pomada', 'Gotas', 'Supositório'];
const VIA_OPCOES = ['Oral', 'Tópica', 'Intramuscular', 'Intravenosa', 'Sublingual', 'Nasal', 'Oftálmica (olhos)', 'Ótica (ouvidos)'];
const CONDICOES_TOMA = ['Antes das refeições', 'Durante as refeições', 'Após as refeições', 'Em jejum', 'Antes de dormir', 'Ao acordar'];

const INSTRUCOES_POR_DIAGNOSTICO = {
    malaria: [
        'Completar o ciclo completo do tratamento mesmo se os sintomas melhorarem',
        'Repousar e beber bastante água',
        'Voltar ao hospital se a febre não baixar em 48 horas',
        'Usar rede mosquiteira durante o tratamento'
    ],
    hipertensao: [
        'Tomar o medicamento sempre à mesma hora todos os dias',
        'Não interromper o tratamento sem consultar o médico',
        'Reduzir consumo de sal e alimentos gordurosos',
        'Fazer exercício leve e regular',
        'Monitorizar a pressão arterial regularmente'
    ],
    diabetes: [
        'Tomar o medicamento com as refeições conforme indicado',
        'Não saltar refeições',
        'Monitorizar os níveis de açúcar no sangue',
        'Evitar bebidas açucaradas e álcool',
        'Verificar os pés diariamente'
    ],
    tuberculose: [
        'Completar todo o ciclo de antibióticos mesmo se melhorar',
        'Não partilhar utensílios ou roupas durante o tratamento',
        'Cobrir a boca ao tossir ou espirrar',
        'Voltar ao hospital se surgir dificuldade em respirar'
    ],
    respiratoria: [
        'Completar todo o ciclo de antibióticos mesmo se melhorar',
        'Não partilhar utensílios ou roupas durante o tratamento',
        'Cobrir a boca ao tossir ou espirrar',
        'Voltar ao hospital se surgir dificuldade em respirar'
    ],
    hiv: [
        'Tomar os comprimidos todos os dias à mesma hora sem falhar',
        'Nunca interromper o tratamento sem indicação médica',
        'Guardar os medicamentos em local fresco e seco',
        'Comparecer às consultas de seguimento marcadas'
    ],
    sida: [
        'Tomar os comprimidos todos os dias à mesma hora sem falhar',
        'Nunca interromper o tratamento sem indicação médica',
        'Guardar os medicamentos em local fresco e seco',
        'Comparecer às consultas de seguimento marcadas'
    ],
    urinaria: [
        'Beber muita água durante o tratamento',
        'Completar o ciclo de antibióticos',
        'Evitar bebidas alcoólicas e cafeína',
        'Voltar se os sintomas persistirem após 3 dias'
    ],
    inflamacao: [
        'Tomar com alimento para proteger o estômago',
        'Não exceder a dose máxima diária indicada',
        'Não combinar com outros anti-inflamatórios sem indicação médica'
    ],
    dor: [
        'Tomar com alimento para proteger o estômago',
        'Não exceder a dose máxima diária indicada',
        'Não combinar com outros anti-inflamatórios sem indicação médica'
    ],
    diarreia: [
        'Manter hidratação com sais de reidratação oral (SRO)',
        'Evitar alimentos gordurosos e condimentados',
        'Lavar as mãos frequentemente'
    ],
    gastroenterite: [
        'Manter hidratação com sais de reidratação oral (SRO)',
        'Evitar alimentos gordurosos e condimentados',
        'Lavar as mãos frequentemente'
    ],
    anemia: [
        'Tomar o suplemento de ferro com sumo de laranja (vitamina C melhora absorção)',
        'Evitar tomar com leite, chá ou café',
        'As fezes podem ficar escuras — é normal'
    ],
    gravidez: [
        'Seguir estritamente a posologia indicada',
        'Não tomar outros medicamentos sem informar o médico',
        'Comparecer às consultas de pré-natal regularmente'
    ]
};

const modeloMedicamento = () => ({
    // Para compatibilidade, mantemos `medicamento_id` (antigo = FarmaVida),
    // mas a integração nova usa `medicamento_ref_*` (farmácia + id).
    medicamento_id: '',
    medicamento_ref_farmacia_id: '',
    medicamento_ref_id: '',
    nome_medicamento: '',
    forma_farmaceutica: 'Comprimido',
    dose_por_toma: '',
    frequencia_tipo: 'horario_dia',
    horarios_dia: [],
    hora_especifica: '',
    intervalo_horas: 8,
    condicao_toma: '',
    via_administracao: 'Oral',
    duracao_dias: 5,
    quantidade_total: 1,
    unidades_por_embalagem: null,
    instrucoes_adicionais: ''
});

const tomasPorDia = (m) => {
    if (m.frequencia_tipo === 'horario_dia') return Math.max(1, (m.horarios_dia || []).length);
    if (m.frequencia_tipo === 'hora_especifica') return 1;
    if (m.frequencia_tipo === 'intervalo_horas') return Math.max(1, Math.floor(24 / Number(m.intervalo_horas || 24)));
    if (m.frequencia_tipo === 'condicionado') return 1;
    return 1;
};

/** Número de unidades (ex.: comprimidos) por toma — não confundir "500mg" com 500 comprimidos. */
const doseNumero = (dose = '') => {
    const raw = String(dose).trim().toLowerCase();
    if (!raw) return 1;
    const comp = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:comprimido|cápsula|cáps\.?|cp\b|comp\b)/i);
    if (comp) {
        const v = parseFloat(comp[1].replace(',', '.'));
        return Number.isFinite(v) && v > 0 ? Math.max(0.25, v) : 1;
    }
    if (/(mg|mcg|µg|g\b|ml\b|ui\b|u\.i\.?)/i.test(raw)) return 1;
    const lead = parseFloat(raw.replace(',', '.'));
    if (Number.isFinite(lead) && lead > 0 && lead <= 12) return lead;
    return 1;
};

const packFromCatalog = (medicamentoId, catalog) => {
    if (!medicamentoId || !Array.isArray(catalog)) return null;
    const row = catalog.find((c) => String(c.id) === String(medicamentoId));
    if (!row) return null;
    const p = Number(row.unidades_por_embalagem);
    return Number.isFinite(p) && p > 1 ? p : null;
};

/** Unidades necessárias para o tratamento (dose × tomas/dia × dias). */
const unidadesTratamento = (m) => {
    const dias = Math.max(1, Number(m.duracao_dias || 1));
    const t = Math.max(1, tomasPorDia(m));
    const d = doseNumero(m.dose_por_toma);
    return Math.max(1, Math.ceil(d * t * dias));
};

export default function ConsultasOnline() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [pedidos, setPedidos] = useState([]);
    const [pedidoSel, setPedidoSel] = useState(null);
    const [chat, setChat] = useState([]);
    const [texto, setTexto] = useState('');
    const [diag, setDiag] = useState('');
    const [receita, setReceita] = useState({
        medicamentos: [modeloMedicamento()],
        instrucoes_adicionais: []
    });
    const [instrucaoLivre, setInstrucaoLivre] = useState('');
    const [filtro, setFiltro] = useState('todos');
    const [abaAtendimento, setAbaAtendimento] = useState('chat');
    const toast = useToast();
    const [catalogoFarmacias, setCatalogoFarmacias] = useState([]);

    const prioridadePeso = (nivel) => {
        if (nivel === 'Critica') return 4;
        if (nivel === 'Alta') return 3;
        if (nivel === 'Media') return 2;
        return 1;
    };
    const pedidosOrdenados = [...pedidos].sort((a, b) => {
        const p = prioridadePeso(b.nivel_urgencia) - prioridadePeso(a.nivel_urgencia);
        if (p !== 0) return p;
        return new Date(a.criado_em || 0).getTime() - new Date(b.criado_em || 0).getTime();
    });

    useEffect(() => {
        api
            .get('/integracao/farmacias/medicamentos-catalogo')
            .then((r) => setCatalogoFarmacias(Array.isArray(r.data) ? r.data : []))
            .catch(() => setCatalogoFarmacias([]));
    }, []);

    const carregarPendentes = async () => {
        try {
            const res = await api.get('/consultas-online/pedidos/pendentes');
            setPedidos(res.data);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao carregar pedidos.');
        }
    };

    const abrirChat = async (id) => {
        setPedidoSel(id);
        setAbaAtendimento('chat');
        const res = await api.get(`/consultas-online/pedidos/${id}/chat`);
        setChat(res.data);
    };

    const atualizarChatSemMudarAba = async (id) => {
        const res = await api.get(`/consultas-online/pedidos/${id}/chat`);
        setChat(res.data);
    };

    const abrirPrescricao = (id) => {
        setPedidoSel(id);
        setAbaAtendimento('prescricao');
    };

    const iniciar = async (id) => {
        try {
            const res = await api.post(`/consultas-online/pedidos/${id}/iniciar`);
            toast.success('Consulta marcada como Em atendimento.');
            carregarPendentes();
            if (res?.data?.consulta_id) {
                navigate(`/consulta-online/${res.data.consulta_id}`);
            }
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Não foi possível marcar atendimento.');
        }
    };

    const enviar = async () => {
        if (!pedidoSel || !texto.trim()) return;
        try {
            await api.post(`/consultas-online/pedidos/${pedidoSel}/chat`, { mensagem: texto });
            setTexto('');
            atualizarChatSemMudarAba(pedidoSel);
            toast.success('Mensagem enviada no chat.', 4000);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao enviar mensagem no chat.');
        }
    };

    const concluir = async () => {
        if (!pedidoSel) return;
        if (!diag.trim()) {
            toast.warning('Diagnóstico final é obrigatório para concluir.');
            return;
        }
        const medsComDados = receita.medicamentos.filter((m) => m.nome_medicamento?.trim() || m.dose_por_toma?.trim());
        if (!medsComDados.length) {
            toast.warning('Adicione pelo menos 1 medicamento com nome e dose antes de concluir.');
            return;
        }
        for (let i = 0; i < medsComDados.length; i += 1) {
            const med = medsComDados[i];
            if (!med.nome_medicamento?.trim()) {
                toast.warning(`Medicamento ${i + 1}: informe o nome do medicamento.`);
                return;
            }
            if (!med.dose_por_toma?.trim()) {
                toast.warning(`Medicamento ${i + 1}: informe a dose por toma.`);
                return;
            }
            if (!med.frequencia_tipo?.trim()) {
                toast.warning(`Medicamento ${i + 1}: selecione a frequência diária.`);
                return;
            }
            if (!med.via_administracao?.trim()) {
                toast.warning(`Medicamento ${i + 1}: selecione a via de administração.`);
                return;
            }
            const qtd = Number.parseInt(String(med.quantidade_total ?? ''), 10);
            if (!Number.isFinite(qtd) || qtd < 1) {
                toast.warning(`Medicamento ${i + 1}: indique a quantidade a comprar (número inteiro ≥ 1).`);
                return;
            }
        }
        const payloadReceita = { ...receita, medicamentos: medsComDados };
        try {
            const res = await api.post(`/consultas-online/pedidos/${pedidoSel}/concluir`, { diagnostico: diag, receita: payloadReceita });
            setDiag('');
            setReceita({ medicamentos: [modeloMedicamento()], instrucoes_adicionais: [] });
            setInstrucaoLivre('');
            toast.success(
                res?.data?.mensagem || 'Receita cadastrada e consulta concluída com sucesso. O paciente e o FarmaVida foram notificados.',
                9000
            );
            carregarPendentes();
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Não foi possível concluir a consulta.');
        }
    };

    const sugerirInstrucoes = () => {
        const k = (diag || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const match = Object.keys(INSTRUCOES_POR_DIAGNOSTICO).find((key) => k.includes(key));
        setReceita((prev) => ({ ...prev, instrucoes_adicionais: match ? INSTRUCOES_POR_DIAGNOSTICO[match] : [] }));
    };

    /** Quantidade a comprar só muda no campo numérico — não recalcular com dose, duração ou frequência. */
    const atualizarMedicamento = (idx, patch) => {
        setReceita((prev) => {
            const medicamentos = [...prev.medicamentos];
            const prox = { ...medicamentos[idx], ...patch };
            if (patch.frequencia_tipo && patch.frequencia_tipo !== 'horario_dia') prox.horarios_dia = [];
            // Novo catálogo: usa referencia farmácia+id se existir; fallback para `medicamento_id` (legado)
            const key = prox.medicamento_ref_farmacia_id && prox.medicamento_ref_id
                ? `${prox.medicamento_ref_farmacia_id}:${prox.medicamento_ref_id}`
                : null;
            const opFv = key
                ? catalogoFarmacias.find((c) => `${c.farmacia_id}:${c.id}` === String(key))
                : catalogoFarmacias.find((c) => String(c.id) === String(prox.medicamento_id));
            prox.unidades_por_embalagem =
                opFv && Number(opFv.unidades_por_embalagem) > 1 ? Number(opFv.unidades_por_embalagem) : null;
            if (patch.quantidade_total !== undefined) {
                const q = Number(patch.quantidade_total);
                prox.quantidade_total = Number.isFinite(q) && q >= 1 ? Math.floor(q) : 1;
            }
            medicamentos[idx] = prox;
            return { ...prev, medicamentos };
        });
    };

    const alternarHorarioDia = (idx, periodo) => {
        const med = receita.medicamentos[idx];
        const atual = new Set(med.horarios_dia || []);
        if (atual.has(periodo)) atual.delete(periodo); else atual.add(periodo);
        atualizarMedicamento(idx, { horarios_dia: [...atual] });
    };

    const adicionarMedicamento = () => setReceita((prev) => ({ ...prev, medicamentos: [...prev.medicamentos, modeloMedicamento()] }));
    const removerMedicamento = (idx) => setReceita((prev) => ({ ...prev, medicamentos: prev.medicamentos.filter((_, i) => i !== idx) }));
    const addInstrucaoLivre = () => {
        if (!instrucaoLivre.trim()) return;
        setReceita((prev) => ({ ...prev, instrucoes_adicionais: [...prev.instrucoes_adicionais, instrucaoLivre.trim()] }));
        setInstrucaoLivre('');
    };

    useEffect(() => {
        carregarPendentes();
    }, []);

    useEffect(() => {
        const prioridade = searchParams.get('prioridade');
        if (prioridade === 'alta') setFiltro('urgentes');
    }, [searchParams]);

    useEffect(() => {
        if (!pedidoSel) return undefined;
        const timer = setInterval(() => {
            atualizarChatSemMudarAba(pedidoSel);
            carregarPendentes();
        }, 5000);
        return () => clearInterval(timer);
    }, [pedidoSel]);

    return (
        <PageShell>
            <PageHeader
                title="Consultas Online"
                subtitle="Fila assíncrona com triagem, prioridade clínica e chat médico-paciente. (Presenciais aparecem em Consultas.)"
            />
            <div style={styles.grid}>
                <Card style={{ padding: 20 }}>
                    <div style={styles.sectionTitle}>Pedidos pendentes</div>
                    <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
                        <SecondaryButton onClick={() => setFiltro('todos')} style={{ height: 36, opacity: filtro === 'todos' ? 1 : 0.75 }}>Todos</SecondaryButton>
                        <SecondaryButton onClick={() => setFiltro('urgentes')} style={{ height: 36, opacity: filtro === 'urgentes' ? 1 : 0.75 }}>
                            <ShieldAlert size={15} style={{ marginRight: 6 }} />
                            Urgentes
                        </SecondaryButton>
                        <SecondaryButton onClick={() => setFiltro('online')} style={{ height: 36, opacity: filtro === 'online' ? 1 : 0.75 }}>Online</SecondaryButton>
                    </div>
                    <div style={styles.list}>
                        {pedidosOrdenados
                            .filter((p) => {
                                if (filtro === 'urgentes') return p.nivel_urgencia === 'Alta' || p.nivel_urgencia === 'Critica';
                                if (filtro === 'online') return p.tipo === 'online';
                                return true;
                            })
                            .map((p) => (
                            <div
                                key={p.id}
                                style={{
                                    ...styles.requestCard,
                                    ...(p.nivel_urgencia === 'Critica'
                                        ? styles.requestCritica
                                        : p.nivel_urgencia === 'Alta'
                                            ? styles.requestAlta
                                            : {}),
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                                    <div>
                                        <div style={styles.patient}>{p.paciente}</div>
                                        <div style={styles.meta}>Pedido {p.id} • {p.estado}</div>
                                        <div style={styles.meta}>Tipo: {p.tipo} • Distrito: {p.distrito || 'N/D'}</div>
                                    </div>
                                    <Badge tone={p.nivel_urgencia === 'Critica' || p.nivel_urgencia === 'Alta' ? 'danger' : p.nivel_urgencia === 'Media' ? 'warning' : 'info'}>
                                        {p.nivel_urgencia}
                                    </Badge>
                                </div>
                                {p.tipo === 'online' ? (
                                    <div style={styles.summary}>{p.resumo_triagem}</div>
                                ) : (
                                    <div style={styles.summary}>Marcação presencial (sem triagem). Abra em “Consultas”.</div>
                                )}
                                {(p.nivel_urgencia === 'Critica' || p.nivel_urgencia === 'Alta') && (
                                    <div style={styles.priorityHint}>
                                        Caso com prioridade {p.nivel_urgencia.toLowerCase()} — recomendado atender antes dos restantes.
                                    </div>
                                )}
                                <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                                    <SecondaryButton onClick={() => iniciar(p.id)}>
                                        <PlayCircle size={15} style={{ marginRight: 6 }} />
                                        Iniciar consulta online
                                    </SecondaryButton>
                                    <PrimaryButton onClick={() => abrirChat(p.id)}>
                                        <MessageSquare size={15} style={{ marginRight: 6 }} />
                                        Abrir chat
                                    </PrimaryButton>
                                    <SecondaryButton onClick={() => abrirPrescricao(p.id)}>
                                        <Plus size={15} style={{ marginRight: 6 }} />
                                        Prescrição
                                    </SecondaryButton>
                                    {p.consulta_id && (
                                        <SecondaryButton onClick={() => navigate(`/consulta-online/${p.consulta_id}`)}>
                                            Entrar na videochamada
                                        </SecondaryButton>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>

                <Card style={{ padding: 20 }}>
                    <div style={styles.sectionTitle}>Atendimento</div>
                    {!pedidoSel ? <div style={styles.empty}>Seleccione um pedido para continuar.</div> : (
                        <>
                            {(() => {
                                const sel = pedidos.find((p) => p.id === pedidoSel);
                                let triagem = null;
                                try { triagem = sel?.triagem_json ? JSON.parse(sel.triagem_json) : null; } catch { triagem = null; }
                                if (!sel) return null;
                                return (
                                    <div style={styles.detailPanel}>
                                        <div style={styles.detailTitle}>Detalhes do paciente</div>
                                        <div style={styles.detailGrid}>
                                            <div><div style={styles.k}>Paciente</div><div style={styles.v}>{sel.paciente}</div></div>
                                            <div><div style={styles.k}>Tipo</div><div style={styles.v}>{sel.tipo}</div></div>
                                            <div><div style={styles.k}>Data pretendida</div><div style={styles.v}>{sel.data_pretendida ? new Date(sel.data_pretendida).toLocaleDateString('pt-PT') : 'N/D'}</div></div>
                                            <div><div style={styles.k}>Distrito</div><div style={styles.v}>{sel.distrito || 'N/D'}</div></div>
                                            <div><div style={styles.k}>Urgência</div><div style={styles.v}>{sel.nivel_urgencia}</div></div>
                                        </div>
                                        {triagem && (
                                            <div style={{ marginTop: 12 }}>
                                                <div style={styles.detailTitle}>O que o paciente sente (Triagem)</div>
                                                <div style={styles.triageRow}><span style={styles.k}>Áreas</span><span style={styles.v}>{(triagem.areas || []).join(', ') || 'N/D'}</span></div>
                                                <div style={styles.triageRow}><span style={styles.k}>Sintomas</span><span style={styles.v}>{(triagem.sintomas || []).join(', ') || 'N/D'}</span></div>
                                                <div style={styles.triageRow}><span style={styles.k}>Duração</span><span style={styles.v}>{triagem.duracao || 'N/D'}</span></div>
                                                <div style={styles.triageRow}><span style={styles.k}>Intensidade</span><span style={styles.v}>{triagem.intensidade || 'N/D'}</span></div>
                                                <div style={styles.triageRow}><span style={styles.k}>Condições</span><span style={styles.v}>{(triagem.condicoes || []).join(', ') || 'N/D'}</span></div>
                                                {triagem.descricao_livre && (
                                                    <div style={styles.noteBox}>{triagem.descricao_livre}</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}
                            <div style={styles.tabBar}>
                                <PrimaryButton style={{ height: 38, opacity: abaAtendimento === 'chat' ? 1 : 0.7 }} onClick={() => setAbaAtendimento('chat')}>Tela de chat</PrimaryButton>
                                <SecondaryButton style={{ height: 38, opacity: abaAtendimento === 'prescricao' ? 1 : 0.8 }} onClick={() => setAbaAtendimento('prescricao')}>Tela de prescrição</SecondaryButton>
                            </div>

                            {abaAtendimento === 'chat' ? (
                                <>
                                    <div style={styles.chatBox}>
                                        {chat.map((m) => (
                                            <div key={m.id} style={{ ...styles.bubble, marginLeft: m.remetente_tipo === 'Medico' ? 'auto' : 0, background: m.remetente_tipo === 'Medico' ? '#eaf3ff' : '#f8fafc' }}>
                                                <div style={styles.bubbleAuthor}>{m.remetente_tipo}</div>
                                                <div>{m.mensagem}</div>
                                            </div>
                                        ))}
                                    </div>
                                    <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                                        <Input placeholder="Escreva uma mensagem..." value={texto} onChange={(e) => setTexto(e.target.value)} />
                                        <PrimaryButton onClick={enviar}>
                                            <SendHorizonal size={15} />
                                        </PrimaryButton>
                                    </div>
                                </>
                            ) : (
                                <div style={{ marginTop: 14 }}>
                                    <div style={styles.prescriptionHint}>
                                        <div style={styles.prescriptionHintTitle}>Prescrição nesta consulta</div>
                                        <p style={styles.prescriptionHintP}>
                                            O <strong>diagnóstico</strong> é a conclusão clínica. O campo <strong>quantidade</strong> abaixo é <strong>o que o paciente vai comprar na farmácia</strong> — embalagens/caixas quando o produto vem assim no catálogo, ou <strong>quantidade do artigo</strong> quando há só uma forma de venda. <strong>Não</strong> é “número de comprimidos”: isso vem da <strong>dose e da duração</strong>. O preço estimado = preço do artigo × quantidade a comprar.
                                        </p>
                                    </div>
                                    <div style={styles.rxFieldLabel}>Diagnóstico final</div>
                                    <Textarea placeholder="Ex.: Infecção respiratória alta — descrever conclusão e critérios" value={diag} onChange={(e) => setDiag(e.target.value)} />
                                    <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                                        <SecondaryButton onClick={sugerirInstrucoes}>Sugerir instruções pelo diagnóstico</SecondaryButton>
                                        <PrimaryButton onClick={adicionarMedicamento}>
                                            <Plus size={14} style={{ marginRight: 6 }} />
                                            Adicionar medicamento
                                        </PrimaryButton>
                                    </div>

                                    <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
                                        {receita.medicamentos.map((m, idx) => (
                                            <div key={`med-${idx}`} style={styles.medCard}>
                                                <div style={styles.medHeader}>
                                                    <div style={{ fontWeight: 800, color: theme.colors.text, fontSize: 16 }}>Medicamento {idx + 1}</div>
                                                    {receita.medicamentos.length > 1 && (
                                                        <SecondaryButton style={{ height: 32 }} onClick={() => removerMedicamento(idx)}>
                                                            <Trash2 size={14} />
                                                        </SecondaryButton>
                                                    )}
                                                </div>

                                                <div style={idx === 0 ? styles.rxSubsectionFirst : styles.rxSubsection}>
                                                    <div style={styles.rxSubsectionTitle}>Nome e catálogo de farmácias</div>
                                                    <div style={{ display: 'grid', gap: 12 }}>
                                                        <div>
                                                            <div style={styles.rxFieldLabel}>Catálogo das farmácias (opcional)</div>
                                                            <Select
                                                                value={m.medicamento_ref_farmacia_id && m.medicamento_ref_id ? `${m.medicamento_ref_farmacia_id}:${m.medicamento_ref_id}` : ''}
                                                                onChange={(e) => {
                                                                    const v = e.target.value;
                                                                    if (!v) return atualizarMedicamento(idx, { medicamento_ref_farmacia_id: '', medicamento_ref_id: '' });
                                                                    const op = catalogoFarmacias.find((c) => `${c.farmacia_id}:${c.id}` === v);
                                                                    const [fid, mid] = String(v).split(':');
                                                                    atualizarMedicamento(idx, {
                                                                        medicamento_ref_farmacia_id: String(fid || ''),
                                                                        medicamento_ref_id: String(mid || ''),
                                                                        nome_medicamento: op ? op.nome : m.nome_medicamento,
                                                                    });
                                                                }}
                                                            >
                                                                <option value="">Sem catálogo — só nome abaixo</option>
                                                                {catalogoFarmacias.map((c) => {
                                                                    const emb = Number(c.unidades_por_embalagem) > 1 ? ` · emb. ${c.unidades_por_embalagem} un.` : '';
                                                                    return (
                                                                        <option key={`${c.farmacia_id}:${c.id}`} value={`${c.farmacia_id}:${c.id}`}>
                                                                            [{c.farmacia_nome}] {c.nome}{emb} — stock {c.quantidade ?? 0}
                                                                        </option>
                                                                    );
                                                                })}
                                                            </Select>
                                                            <div style={styles.rxFieldHint}>Recomendado para estimativa de preço e stock no paciente.</div>
                                                        </div>
                                                        <div>
                                                            <div style={styles.rxFieldLabel}>Nome do medicamento *</div>
                                                            <Input
                                                                list={`med-list-${idx}`}
                                                                placeholder="Nome completo ou texto livre"
                                                                value={m.nome_medicamento}
                                                                onChange={(e) =>
                                                                    atualizarMedicamento(idx, {
                                                                        nome_medicamento: e.target.value,
                                                                        medicamento_ref_farmacia_id: '',
                                                                        medicamento_ref_id: '',
                                                                    })
                                                                }
                                                            />
                                                            <datalist id={`med-list-${idx}`}>{MEDICAMENTOS.map((n) => <option key={n} value={n} />)}</datalist>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div style={styles.rxSubsection}>
                                                    <div style={styles.rxSubsectionTitle}>Posologia</div>
                                                    <div style={styles.rxGrid}>
                                                        <div>
                                                            <div style={styles.rxFieldLabel}>Forma</div>
                                                            <Select value={m.forma_farmaceutica} onChange={(e) => atualizarMedicamento(idx, { forma_farmaceutica: e.target.value })}>
                                                                {FORMA_OPCOES.map((f) => <option key={f} value={f}>{f}</option>)}
                                                            </Select>
                                                        </div>
                                                        <div>
                                                            <div style={styles.rxFieldLabel}>Dose por toma *</div>
                                                            <Input placeholder="Ex.: 1 comprimido" value={m.dose_por_toma} onChange={(e) => atualizarMedicamento(idx, { dose_por_toma: e.target.value })} />
                                                        </div>
                                                        <div>
                                                            <div style={styles.rxFieldLabel}>Frequência</div>
                                                            <Select value={m.frequencia_tipo} onChange={(e) => atualizarMedicamento(idx, { frequencia_tipo: e.target.value })}>
                                                                <option value="horario_dia">Horários do dia</option>
                                                                <option value="hora_especifica">Hora específica</option>
                                                                <option value="intervalo_horas">Intervalo de horas</option>
                                                                <option value="condicionado">Condicionado</option>
                                                            </Select>
                                                        </div>
                                                        <div>
                                                            <div style={styles.rxFieldLabel}>Duração (dias)</div>
                                                            <Input type="number" min="1" placeholder="Dias" value={m.duracao_dias} onChange={(e) => atualizarMedicamento(idx, { duracao_dias: Number(e.target.value || 1) })} />
                                                        </div>
                                                        <div>
                                                            <div style={styles.rxFieldLabel}>Via de administração</div>
                                                            <Select value={m.via_administracao} onChange={(e) => atualizarMedicamento(idx, { via_administracao: e.target.value })}>
                                                                {VIA_OPCOES.map((v) => <option key={v} value={v}>{v}</option>)}
                                                            </Select>
                                                            <div style={styles.rxFieldHint}>Ex.: Oral = por boca; Tópica = na pele; injecções = IM/IV. Ajuda o paciente e a farmácia a usar o medicamento de forma segura.</div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div style={styles.qtyBox}>
                                                    <div style={styles.qtyBoxTitle}>
                                                        {packFromCatalog(m.medicamento_ref_id || m.medicamento_id, catalogoFarmacias)
                                                            ? 'Quantidade a comprar (embalagens / caixas)'
                                                            : 'Quantidade a comprar (artigo na farmácia)'}
                                                    </div>
                                                    {(() => {
                                                        const pack = packFromCatalog(m.medicamento_ref_id || m.medicamento_id, catalogoFarmacias);
                                                        const need = unidadesTratamento(m);
                                                        const caixas = Number(m.quantidade_total) || 0;
                                                        const unidadesTotais = pack ? caixas * pack : caixas;
                                                        return (
                                                            <div style={styles.rxFieldHint}>
                                                                <strong>Referência clínica (só informativa):</strong> ~{need} unidades de toma no tratamento (dose × tomas/dia × dias). O número abaixo <strong>não muda sozinho</strong> quando altera dose ou duração — o médico ajusta manualmente a quantidade a comprar.
                                                                {pack ? (
                                                                    <>
                                                                        {' '}
                                                                        Cada embalagem tem <strong>{pack}</strong> unidades no stock. Preço = por embalagem × quantidade. Pedido: <strong>{caixas}</strong> embalagem(ns) → {unidadesTotais} un. no total.
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        {' '}
                                                                        Preço = por artigo × quantidade a comprar.
                                                                    </>
                                                                )}
                                                            </div>
                                                        );
                                                    })()}
                                                    <Input
                                                        type="number"
                                                        min="1"
                                                        placeholder={packFromCatalog(m.medicamento_ref_id || m.medicamento_id, catalogoFarmacias) ? 'Nº embalagens' : 'Quantidade'}
                                                        value={m.quantidade_total}
                                                        onChange={(e) => atualizarMedicamento(idx, { quantidade_total: Number(e.target.value || 0) })}
                                                        style={{ maxWidth: 220, fontSize: 17, fontWeight: 800, textAlign: 'center' }}
                                                    />
                                                </div>
                                                {m.frequencia_tipo === 'horario_dia' && (
                                                    <div style={{ marginTop: 12 }}>
                                                        <div style={styles.rxFieldLabel}>Momentos do dia</div>
                                                        <div style={styles.inlineWrap}>
                                                            {['manha', 'tarde', 'noite'].map((p) => (
                                                                <label key={p} style={styles.checkItem}>
                                                                    <input type="checkbox" checked={m.horarios_dia.includes(p)} onChange={() => alternarHorarioDia(idx, p)} /> {p}
                                                                </label>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                                {m.frequencia_tipo === 'hora_especifica' && (
                                                    <div style={{ marginTop: 12 }}>
                                                        <div style={styles.rxFieldLabel}>Hora da toma</div>
                                                        <Input type="time" value={m.hora_especifica} onChange={(e) => atualizarMedicamento(idx, { hora_especifica: e.target.value })} />
                                                    </div>
                                                )}
                                                {m.frequencia_tipo === 'intervalo_horas' && (
                                                    <div style={{ marginTop: 12 }}>
                                                        <div style={styles.rxFieldLabel}>Intervalo entre tomas</div>
                                                        <Select value={m.intervalo_horas} onChange={(e) => atualizarMedicamento(idx, { intervalo_horas: Number(e.target.value) })}>
                                                            {[4, 6, 8, 12, 24].map((h) => <option key={h} value={h}>A cada {h} horas</option>)}
                                                        </Select>
                                                    </div>
                                                )}
                                                {m.frequencia_tipo === 'condicionado' && (
                                                    <div style={{ marginTop: 12 }}>
                                                        <div style={styles.rxFieldLabel}>Condição de toma</div>
                                                        <Select value={m.condicao_toma} onChange={(e) => atualizarMedicamento(idx, { condicao_toma: e.target.value })}>
                                                            <option value="">Seleccionar</option>
                                                            {CONDICOES_TOMA.map((c) => <option key={c} value={c}>{c}</option>)}
                                                        </Select>
                                                    </div>
                                                )}
                                                <div style={{ marginTop: 12 }}>
                                                    <div style={styles.rxFieldLabel}>Instruções adicionais deste medicamento</div>
                                                    <Textarea placeholder="Ex.: Tomar com alimento" value={m.instrucoes_adicionais} onChange={(e) => atualizarMedicamento(idx, { instrucoes_adicionais: e.target.value })} />
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div style={styles.medCard}>
                                        <div style={{ fontWeight: 800, color: theme.colors.text, marginBottom: 8 }}>Instruções adicionais da receita</div>
                                        <div style={styles.inlineWrap}>
                                            <Input placeholder="Adicionar instrução personalizada" value={instrucaoLivre} onChange={(e) => setInstrucaoLivre(e.target.value)} />
                                            <SecondaryButton onClick={addInstrucaoLivre}>Adicionar</SecondaryButton>
                                        </div>
                                        <div style={{ marginTop: 8, display: 'grid', gap: 6 }}>
                                            {receita.instrucoes_adicionais.map((inst, i) => (
                                                <div key={`inst-${i}`} style={styles.instRow}>
                                                    <span>{inst}</span>
                                                    <button style={styles.linkLike} onClick={() => setReceita((prev) => ({ ...prev, instrucoes_adicionais: prev.instrucoes_adicionais.filter((_, idx) => idx !== i) }))}>remover</button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div style={styles.summaryCard}>
                                        <div style={styles.detailTitle}>Resumo visual da receita</div>
                                        {receita.medicamentos.map((m, idx) => {
                                            const pk = packFromCatalog(m.medicamento_ref_id || m.medicamento_id, catalogoFarmacias);
                                            const q = m.quantidade_total || 0;
                                            const pedido = pk ? `comprar ${q} embalagem(ns) (${q * pk} un. stock)` : `comprar ${q} artigo(s)`;
                                            return (
                                                <div key={`sum-${idx}`} style={styles.summary}>
                                                    {m.nome_medicamento || 'Medicamento não definido'} — Tomar {m.dose_por_toma || '1 dose'} ({m.frequencia_tipo}) durante {m.duracao_dias || 1} dia(s); na farmácia: {pedido}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <PrimaryButton onClick={concluir} style={{ marginTop: 12 }}>
                                        <CheckCircle2 size={16} style={{ marginRight: 8 }} />
                                        Concluir consulta
                                    </PrimaryButton>
                                </div>
                            )}
                        </>
                    )}
                </Card>
            </div>
        </PageShell>
    );
}

const styles = {
    grid: { display: 'grid', gridTemplateColumns: '1fr', gap: 20 },
    sectionTitle: { fontSize: 18, fontWeight: 800, color: theme.colors.text, marginBottom: 16 },
    list: { display: 'grid', gap: 14 },
    requestCard: { border: `1px solid ${theme.colors.border}`, borderRadius: 16, padding: 16, background: '#fff' },
    requestCritica: { border: '2px solid #dc2626', background: '#fef2f2' },
    requestAlta: { border: '2px solid #f59e0b', background: '#fffbeb' },
    priorityHint: { marginTop: 10, fontSize: 12, fontWeight: 700, color: '#7c2d12' },
    patient: { fontSize: 15, fontWeight: 800, color: theme.colors.text },
    meta: { fontSize: 12, color: theme.colors.textMuted, marginTop: 4 },
    summary: { marginTop: 12, color: theme.colors.textSoft, fontSize: 13, lineHeight: 1.6 },
    empty: { color: theme.colors.textSoft, fontSize: 14, padding: '20px 0' },
    detailPanel: { border: `1px solid ${theme.colors.border}`, borderRadius: 16, padding: 14, background: '#fbfdff', marginBottom: 12 },
    detailTitle: { fontSize: 13, fontWeight: 900, color: theme.colors.text, marginBottom: 10, letterSpacing: 0.2 },
    detailGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 },
    k: { fontSize: 11, color: theme.colors.textMuted, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.5 },
    v: { fontSize: 13, color: theme.colors.text, fontWeight: 700, marginTop: 4 },
    triageRow: { display: 'flex', justifyContent: 'space-between', gap: 12, borderTop: `1px solid ${theme.colors.border}`, paddingTop: 10, marginTop: 10 },
    noteBox: { marginTop: 10, padding: 10, borderRadius: 12, background: '#fff', border: `1px solid ${theme.colors.border}`, color: theme.colors.textSoft, fontSize: 13, lineHeight: 1.6 },
    chatBox: { minHeight: 260, maxHeight: 320, overflowY: 'auto', border: `1px solid ${theme.colors.border}`, borderRadius: 16, padding: 12, background: '#fbfdff', display: 'grid', gap: 10 },
    bubble: { maxWidth: '80%', padding: '10px 12px', borderRadius: 14, color: theme.colors.text, fontSize: 14 },
    bubbleAuthor: { fontSize: 11, color: theme.colors.textMuted, fontWeight: 700, marginBottom: 4 },
    divider: { height: 1, background: theme.colors.border, margin: '18px 0' },
    tabBar: { display: 'flex', gap: 8, marginBottom: 10 },
    prescriptionHint: {
        padding: '14px 16px',
        borderRadius: 14,
        background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)',
        border: '1px solid #93c5fd',
        marginBottom: 16
    },
    prescriptionHintTitle: { fontSize: 15, fontWeight: 900, color: '#1e3a8a', marginBottom: 8 },
    prescriptionHintP: { margin: 0, fontSize: 13, lineHeight: 1.65, color: '#1e3a5f' },
    rxSubsectionFirst: { marginTop: 0, paddingTop: 0 },
    rxSubsection: { marginTop: 16, paddingTop: 16, borderTop: `1px dashed ${theme.colors.border}` },
    rxSubsectionTitle: { fontSize: 11, fontWeight: 900, letterSpacing: 0.7, textTransform: 'uppercase', color: '#1d4ed8', marginBottom: 12 },
    rxFieldLabel: { fontSize: 12, fontWeight: 800, color: theme.colors.text, marginBottom: 6 },
    rxFieldHint: { fontSize: 11, color: theme.colors.textMuted, marginTop: 6, lineHeight: 1.45 },
    qtyBox: {
        marginTop: 14,
        padding: '14px 16px',
        borderRadius: 14,
        border: '2px solid #2563eb',
        background: '#fff',
        boxShadow: '0 6px 20px rgba(37, 99, 235, 0.1)'
    },
    qtyBoxTitle: { fontSize: 14, fontWeight: 900, color: '#1d4ed8', marginBottom: 8 },
    medCard: { border: `1px solid ${theme.colors.border}`, borderRadius: 14, padding: 14, background: '#fff' },
    medHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    rxGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 },
    inlineWrap: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' },
    checkItem: { fontSize: 13, color: theme.colors.textSoft, display: 'flex', gap: 6, alignItems: 'center' },
    instRow: { display: 'flex', justifyContent: 'space-between', gap: 10, border: `1px solid ${theme.colors.border}`, borderRadius: 8, padding: '6px 8px', fontSize: 13, color: theme.colors.textSoft },
    linkLike: { border: 'none', background: 'transparent', color: theme.colors.primary2, cursor: 'pointer', fontWeight: 700 },
    summaryCard: { marginTop: 10, border: `1px solid ${theme.colors.border}`, borderRadius: 12, padding: 10, background: '#fbfdff' }
};
