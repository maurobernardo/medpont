import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { jsPDF } from 'jspdf';
import { BarChart3, Bell, Calendar, ChevronRight, Clock3, CreditCard, Download, Eye, HeartPulse, LayoutGrid, Pill, PieChart, PlusCircle, Receipt, Shield, Stethoscope, User, Video } from 'lucide-react';
import api from '../../services/api';
import PatientLayout from '../../components/paciente/PatientLayout';
import { theme } from '../../styles/theme';
import { formatDateMz, formatDateTimeMz } from '../../utils/dateTimeMz';

/** Últimos 6 meses (chave YYYY-MM) com contagem de consultas por `data_consulta`. */
function serieConsultasPorMes(consultas) {
    const now = new Date();
    const slots = [];
    for (let i = 5; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('pt-PT', { month: 'short' });
        slots.push({ key, label, value: 0 });
    }
    const idx = Object.fromEntries(slots.map((s) => [s.key, s]));
    (consultas || []).forEach((c) => {
        if (!c.data_consulta) return;
        const dt = new Date(c.data_consulta);
        if (Number.isNaN(dt.getTime())) return;
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        if (idx[key]) idx[key].value += 1;
    });
    return slots;
}

function serieReceitasPorEstado(receitas) {
    const map = {};
    (receitas || []).forEach((r) => {
        const s = (r.status || '—').trim() || '—';
        map[s] = (map[s] || 0) + 1;
    });
    return Object.entries(map)
        .map(([status, count]) => ({ status, count }))
        .sort((a, b) => b.count - a.count);
}

function serieNotificacoesPorMes(rows) {
    const now = new Date();
    const slots = [];
    for (let i = 5; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('pt-PT', { month: 'short' });
        slots.push({ key, label, value: 0 });
    }
    const idx = Object.fromEntries(slots.map((s) => [s.key, s]));
    (rows || []).forEach((n) => {
        if (!n.criado_em) return;
        const dt = new Date(n.criado_em);
        if (Number.isNaN(dt.getTime())) return;
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        if (idx[key]) idx[key].value += 1;
    });
    return slots;
}

function GraficoBarras({ titulo, icone: Icon, pontos, vazio }) {
    const max = Math.max(...pontos.map((p) => p.value), 1);
    const semDados = pontos.every((p) => p.value === 0);
    return (
        <div style={styles.chartCard}>
            <div style={styles.chartHead}>
                {Icon && (
                    <span style={styles.chartHeadIcon}>
                        <Icon size={18} color={theme.colors.primary2} strokeWidth={1.75} />
                    </span>
                )}
                <div>
                    <div style={styles.chartTitle}>{titulo}</div>
                    <div style={styles.chartSub}>{semDados ? vazio : 'Distribuição no período recente'}</div>
                </div>
            </div>
            <div style={styles.chartBars}>
                {pontos.map((p) => (
                    <div key={p.key} style={styles.chartCol}>
                        <div style={styles.chartTrack}>
                            <div
                                style={{
                                    ...styles.chartFill,
                                    height: `${Math.max(4, (p.value / max) * 100)}%`,
                                    opacity: p.value === 0 ? 0.35 : 1,
                                }}
                                title={`${p.value}`}
                            />
                        </div>
                        <span style={styles.chartLab}>{p.label}</span>
                        <span style={styles.chartNum}>{p.value}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function GraficoReceitasEstado({ pontos }) {
    const max = Math.max(...pontos.map((p) => p.count), 1);
    const semDados = pontos.length === 0;
    return (
        <div style={styles.chartCard}>
            <div style={styles.chartHead}>
                <span style={styles.chartHeadIcon}>
                    <PieChart size={18} color={theme.colors.primary2} strokeWidth={1.75} />
                </span>
                <div>
                    <div style={styles.chartTitle}>Receitas por estado</div>
                    <div style={styles.chartSub}>{semDados ? 'Sem receitas no histórico' : 'Contagem por situação na farmácia / clínica'}</div>
                </div>
            </div>
            {!semDados && (
                <div style={styles.hBarList}>
                    {pontos.map((p, i) => (
                        <div key={p.status} style={styles.hBarRow}>
                            <span style={styles.hBarLabel} title={p.status}>
                                {p.status}
                            </span>
                            <div style={styles.hBarTrack}>
                                <div
                                    style={{
                                        ...styles.hBarFill,
                                        width: `${(p.count / max) * 100}%`,
                                        opacity: 1 - i * 0.06,
                                    }}
                                />
                            </div>
                            <span style={styles.hBarNum}>{p.count}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default function PacientePortal() {
    const navigate = useNavigate();
    const toast = useToast();
    const [paciente, setPaciente] = useState(null);
    const [abaSel, setAbaSel] = useState('inicio');
    const [consultas, setConsultas] = useState([]);
    const [receitas, setReceitas] = useState([]);
    const [notificacoes, setNotificacoes] = useState([]);
    const [pesquisa, setPesquisa] = useState('');
    const [receitaDetalhe, setReceitaDetalhe] = useState(null);
    const [loadingDetalheReceita, setLoadingDetalheReceita] = useState(false);

    const token = localStorage.getItem('token_paciente');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    useEffect(() => {
        const p = localStorage.getItem('paciente');
        if (!p || !token) return navigate('/paciente/login');
        setPaciente(JSON.parse(p));
    }, [navigate, token]);

    /** Resumo do Início: antes só carregava nas abas — ficava sempre 0 registos no dashboard. */
    useEffect(() => {
        if (!token || !paciente) return undefined;
        let cancel = false;
        (async () => {
            try {
                const headers = { Authorization: `Bearer ${token}` };
                const [c, r, n] = await Promise.all([
                    api.get('/pacientes/minhas-consultas', { headers }),
                    api.get('/pacientes/minhas-receitas', { headers }),
                    api.get('/consultas-online/notificacoes/me', { headers }),
                ]);
                if (!cancel) {
                    setConsultas(Array.isArray(c.data) ? c.data : []);
                    setReceitas(Array.isArray(r.data) ? r.data : []);
                    setNotificacoes(Array.isArray(n.data) ? n.data : []);
                }
            } catch {
                /* falha isolada no resumo */
            }
        })();
        return () => {
            cancel = true;
        };
    }, [token, paciente?.id]);

    useEffect(() => {
        if (abaSel === 'consultas') carregarConsultas();
        if (abaSel === 'receitas') carregarReceitas();
        if (abaSel === 'notificacoes') carregarNotificacoes();
    }, [abaSel]);

    useEffect(() => {
        const timer = setInterval(() => carregarNotificacoes(), 8000);
        return () => clearInterval(timer);
    }, []);

    const carregarConsultas = async () => {
        try {
            const res = await api.get('/pacientes/minhas-consultas', auth);
            setConsultas(Array.isArray(res.data) ? res.data : []);
        } catch {
            /* silencioso */
        }
    };

    const carregarReceitas = async () => {
        try {
            const res = await api.get('/pacientes/minhas-receitas', auth);
            setReceitas(Array.isArray(res.data) ? res.data : []);
        } catch {
            /* silencioso */
        }
    };

    const carregarNotificacoes = async () => {
        try {
            const res = await api.get('/consultas-online/notificacoes/me', auth);
            setNotificacoes(Array.isArray(res.data) ? res.data : []);
        } catch {
            /* silencioso */
        }
    };

    const formatarData = (d) => formatDateMz(d);
    const formatarValorFarmacia = (valor, moeda) => {
        if (valor == null || valor === '') return null;
        const n = Number(valor);
        if (!Number.isFinite(n)) return null;
        return `${n.toFixed(2)} ${moeda || 'MZN'}`;
    };
    const podePagarFarmacia = (r) => r && r.pagamento_farmavida_status !== 'Pago';
    const iniciais = (nome) => nome?.split(' ').slice(0, 2).map((n) => n[0]).join('').toUpperCase() || 'P';
    const receitasFiltradas = useMemo(
        () => receitas.filter((r) => !pesquisa || `${r.medicamentos} ${r.medico_nome}`.toLowerCase().includes(pesquisa.toLowerCase())),
        [receitas, pesquisa]
    );
    const dadosConsultasMes = useMemo(() => serieConsultasPorMes(consultas), [consultas]);
    const dadosReceitasEstado = useMemo(() => serieReceitasPorEstado(receitas), [receitas]);
    const dadosNotifsMes = useMemo(() => serieNotificacoesPorMes(notificacoes), [notificacoes]);
    const formatarHora = (valor) => (valor ? String(valor).slice(0, 5) : null);
    const textoHorarios = (m) => {
        if (m?.frequencia_tipo === 'horario_dia') {
            try {
                const horas = JSON.parse(m.horarios_dia || '[]');
                if (Array.isArray(horas) && horas.length) return horas.join(', ');
            } catch (_) {
                // Horários inválidos não devem quebrar a tela.
            }
        }
        if (m?.frequencia_tipo === 'hora_especifica' && m.hora_especifica) return formatarHora(m.hora_especifica);
        if (m?.frequencia_tipo === 'intervalo_horas' && m.intervalo_horas) return `A cada ${m.intervalo_horas}h`;
        if (m?.frequencia_tipo === 'condicionado' && m.condicao_toma) return m.condicao_toma;
        return 'Conforme prescrição médica';
    };

    const abrirDetalheReceita = async (id) => {
        try {
            setLoadingDetalheReceita(true);
            const res = await api.get(`/receitas/${id}`, auth);
            setReceitaDetalhe(res.data);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Não foi possível carregar os detalhes da receita.');
        } finally {
            setLoadingDetalheReceita(false);
        }
    };

    const fecharDetalheReceita = () => {
        setReceitaDetalhe(null);
        setLoadingDetalheReceita(false);
    };

    const baixarReceitaPdf = () => {
        if (!receitaDetalhe) return;
        const doc = new jsPDF({ unit: 'pt', format: 'a4' });
        const margemX = 40;
        const largura = 515;
        let y = 42;

        const escrever = (txt, size = 11, peso = 'normal', gap = 16) => {
            doc.setFont('helvetica', peso);
            doc.setFontSize(size);
            const linhas = doc.splitTextToSize(String(txt ?? ''), largura);
            doc.text(linhas, margemX, y);
            y += (linhas.length * (size + 4)) + gap;
            if (y > 780) {
                doc.addPage();
                y = 42;
            }
        };

        escrever('MedPont - Receita Médica', 18, 'bold', 8);
        escrever('Receita médica', 12, 'bold', 8);
        escrever(`Paciente: ${receitaDetalhe.paciente}`, 11, 'normal', 4);
        escrever(`Médico: ${receitaDetalhe.medico}`, 11, 'normal', 4);
        escrever(`Diagnóstico: ${receitaDetalhe.diagnostico || 'N/D'}`, 11, 'normal', 4);
        escrever(`Data: ${formatarData(receitaDetalhe.enviada_em)}`, 11, 'normal', 12);

        if (Array.isArray(receitaDetalhe.medicamentos) && receitaDetalhe.medicamentos.length > 0) {
            receitaDetalhe.medicamentos.forEach((m, idx) => {
                escrever(`${idx + 1}. ${m.nome_medicamento}`, 12, 'bold', 4);
                escrever(`Dose: ${m.dose_por_toma || 'N/D'} | Via: ${m.via_administracao || 'N/D'} | Duração: ${m.duracao_dias || 0} dia(s) | Total no tratamento: ${m.quantidade_total || 0} un.`, 10, 'normal', 4);
                escrever(`Frequência/Horário: ${textoHorarios(m)}`, 10, 'normal', 4);
                escrever(`Instruções: ${m.instrucoes_adicionais || 'Sem instruções adicionais.'}`, 10, 'normal', 4);
                if (m.subtotal_estimado != null && Number(m.subtotal_estimado) > 0) {
                    escrever(`   Subtotal estimado na farmácia (parceira): ${Number(m.subtotal_estimado).toFixed(2)} MZN`, 10, 'normal', 10);
                }
            });
        } else {
            escrever(`Medicamento: ${receitaDetalhe.medicamento || 'N/D'}`, 11, 'normal', 4);
            escrever(`Dosagem: ${receitaDetalhe.dosagem || 'N/D'}`, 11, 'normal', 4);
            escrever(`Instruções: ${receitaDetalhe.instrucoes || 'Sem instruções adicionais.'}`, 11, 'normal', 10);
        }

        const totFmt = formatarValorFarmacia(receitaDetalhe.valor_estimado_farmacia, receitaDetalhe.moeda_estimativa);
        if (totFmt) {
            escrever(`Estimativa total nas farmácias integradas: ${totFmt}`, 12, 'bold', 10);
            escrever('Valor indicativo; pode variar na dispensa.', 9, 'normal', 8);
        }

        doc.save('receita-medpont.pdf');
    };

    const baixarReciboPagamentoPdf = async (receitaId) => {
        if (!receitaId || !token) return;
        try {
            const res = await api.get(`/receitas/${receitaId}/recibo-pdf`, {
                headers: { Authorization: `Bearer ${token}` },
                responseType: 'blob',
            });
            const blob = new Blob([res.data], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `recibo-pagamento-receita-${receitaId}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            toast.success('Recibo de pagamento transferido.');
        } catch (err) {
            let msg = 'Não foi possível gerar o recibo.';
            const data = err.response?.data;
            if (data instanceof Blob) {
                try {
                    const t = await data.text();
                    const j = JSON.parse(t);
                    if (j.mensagem) msg = j.mensagem;
                } catch {
                    /* ignore */
                }
            } else if (err.response?.data?.mensagem) {
                msg = err.response.data.mensagem;
            }
            toast.error(msg);
        }
    };

    if (!paciente) return null;

    const abas = [
        { id: 'inicio', label: 'Início', icon: <LayoutGrid size={16} /> },
        { id: 'consultas', label: 'Consultas', icon: <Stethoscope size={16} /> },
        { id: 'receitas', label: 'Receitas', icon: <Pill size={16} /> },
        { id: 'online', label: 'Consulta Online', icon: <HeartPulse size={16} /> },
        { id: 'notificacoes', label: 'Notificações', icon: <Bell size={16} /> },
        { id: 'perfil', label: 'Perfil', icon: <User size={16} /> }
    ];

    return (
        <PatientLayout
            title="Portal do Paciente"
            subtitle="Acompanhe consultas, receitas e notificações em tempo real."
            menu={abas}
            activeTab={abaSel}
            onTabChange={setAbaSel}
        >
                {abaSel === 'inicio' && (
                    <>
                        <section style={styles.hero}>
                            <div>
                                <div style={styles.heroTitle}>Bem-vindo, {paciente.nome?.split(' ')[0]}</div>
                                <div style={styles.heroSub}>Acompanhe consultas, receitas e respostas médicas num painel único.</div>
                            </div>
                            <div style={styles.avatarBig}>{iniciais(paciente.nome)}</div>
                        </section>
                        <div style={styles.quickGrid}>
                            {[
                                { title: 'Minhas Consultas', sub: `${consultas.length} registos`, icon: <Stethoscope size={18} color={theme.colors.primary2} />, next: () => setAbaSel('consultas') },
                                { title: 'Minhas Receitas', sub: `${receitas.length} registos`, icon: <Pill size={18} color={theme.colors.primary2} />, next: () => setAbaSel('receitas') },
                                {
                                    title: 'Consulta Online',
                                    sub: notificacoes.length ? `${notificacoes.length} notificações` : 'Triagem e chat',
                                    icon: <HeartPulse size={18} color={theme.colors.primary2} />,
                                    next: () => setAbaSel('online'),
                                },
                            ].map((item) => (
                                <button key={item.title} style={styles.quickCard} onClick={item.next}>
                                    <div style={styles.quickIcon}>{item.icon}</div>
                                    <div style={{ textAlign: 'left' }}>
                                        <div style={styles.quickTitle}>{item.title}</div>
                                        <div style={styles.quickSub}>{item.sub}</div>
                                    </div>
                                    <ChevronRight size={16} color={theme.colors.textMuted} />
                                </button>
                            ))}
                        </div>

                        <section style={styles.chartSection}>
                            <h2 style={styles.h2Dash}>Resumo visual</h2>
                            <p style={styles.chartSectionIntro}>Gráficos simples com base nos seus dados no MedPont.</p>
                            <div style={styles.chartGrid}>
                                <GraficoBarras
                                    titulo="Consultas por mês"
                                    icone={BarChart3}
                                    pontos={dadosConsultasMes}
                                    vazio="Ainda sem consultas registadas neste período"
                                />
                                <GraficoReceitasEstado pontos={dadosReceitasEstado} />
                                <GraficoBarras
                                    titulo="Notificações por mês"
                                    icone={Bell}
                                    pontos={dadosNotifsMes}
                                    vazio="Sem notificações neste período"
                                />
                            </div>
                        </section>
                    </>
                )}

                {abaSel === 'consultas' && (
                    <section style={styles.card}>
                        <div style={styles.sectionHeader}>
                            <h2 style={styles.h2}>Histórico de Consultas</h2>
                        </div>
                        <div style={styles.actionsGrid}>
                            <button style={styles.actionCard} onClick={() => navigate('/paciente/consultas-online?tipo=presencial')}>
                                <div style={styles.actionIcon}><PlusCircle size={16} color={theme.colors.primary2} /></div>
                                <div>
                                    <div style={styles.actionTitle}>Cadastrar Consulta Presencial</div>
                                    <div style={styles.actionSub}>Marque data e distrito para atendimento físico.</div>
                                </div>
                            </button>
                            <button style={styles.actionCard} onClick={() => navigate('/paciente/consultas-online?tipo=online')}>
                                <div style={styles.actionIcon}><Video size={16} color={theme.colors.primary2} /></div>
                            <div>
                                    <div style={styles.actionTitle}>Cadastrar Consulta Online</div>
                                    <div style={styles.actionSub}>Preencha triagem fase 1 e siga para chat.</div>
                            </div>
                            </button>
                        </div>
                        {consultas.map((c) => (
                            <div key={c.id} style={styles.row}>
                                <div><strong>{c.medico_nome}</strong><div style={styles.rowSub}>{c.especialidade || 'Clínica Geral'}</div></div>
                                <div style={styles.rowSub}><Calendar size={13} style={{ marginRight: 6 }} />{formatarData(c.data_consulta)}</div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <div style={styles.badge}>{c.estado || 'Concluída'}</div>
                                    {c.estado === 'Em curso' && (
                                        <button
                                            type="button"
                                            style={styles.joinBtn}
                                            onClick={() => navigate(`/consulta-online/${c.id}`)}
                                        >
                                            Entrar na Consulta
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                        {consultas.length === 0 && <p style={styles.empty}>Sem consultas registadas.</p>}
                    </section>
                )}

                {abaSel === 'receitas' && (
                    <section style={styles.card}>
                        <div style={styles.sectionHeader}>
                            <h2 style={styles.h2}>Receitas Médicas</h2>
                            <div style={styles.searchWrap}>
                                <input value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} placeholder="Pesquisar..." style={styles.searchInput} />
                            </div>
                                </div>
                        {receitasFiltradas.map((r) => (
                            <div
                                key={r.id}
                                style={styles.rxCard}
                                role="button"
                                tabIndex={0}
                                onClick={() => navigate(`/paciente/receita-farmacias/${r.id}`)}
                                onKeyDown={(e) => e.key === 'Enter' && navigate(`/paciente/receita-farmacias/${r.id}`)}
                            >
                                <div style={styles.rxAccentStripe} aria-hidden />
                                <div style={styles.rxCardBody}>
                                <div style={styles.rxTop}>
                                    <div><strong style={styles.rxTitleStrong}>Receita médica</strong><div style={styles.rowSub}>Dr. {r.medico_nome}</div></div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' }}>
                                        {r.pagamento_farmavida_status === 'Pago' ? (
                                            <span style={{ ...styles.badge, background: '#dcfce7', color: '#166534' }}>Pago</span>
                                        ) : (
                                            <span style={{ ...styles.badge, background: '#f1f5f9', color: '#475569' }}>Não pago</span>
                                        )}
                                        <div style={styles.badge}>{r.status}</div>
                                    </div>
                                </div>
                                <div style={styles.rxLabel}>Medicamentos</div>
                                <div style={styles.rxPillRow}>
                                    {(r.medicamentos || '—')
                                        .split(',')
                                        .map((x) => x.trim())
                                        .filter(Boolean)
                                        .map((nome, ix) => (
                                            <span key={`${nome}-${ix}`} style={styles.rxPill}>
                                                {nome}
                                            </span>
                                        ))}
                                    {!(r.medicamentos || '').trim() && <span style={styles.rxPillMuted}>Sem lista</span>}
                                            </div>
                                {formatarValorFarmacia(r.valor_estimado_farmacia, r.moeda_estimativa) && (
                                    <div style={styles.rxPriceBox}>
                                        <div style={styles.rxPriceLabel}>Estimativa nas farmácias parceiras</div>
                                        <div style={styles.rxPriceVal}>
                                            {formatarValorFarmacia(r.valor_estimado_farmacia, r.moeda_estimativa)}
                                        </div>
                                        <span style={{ fontWeight: 400, fontSize: 12, color: theme.colors.textMuted, display: 'block', marginTop: 4 }}>
                                            Valor indicativo segundo preço e stock comunicados pela rede; pode variar na dispensa.
                                        </span>
                                        </div>
                                )}
                                {r.pagamento_farmavida_status === 'Pago' && formatarValorFarmacia(r.pagamento_valor_registado, r.moeda_estimativa) && (
                                    <div style={styles.rxPaidBox}>
                                        <div style={styles.rxPaidLabel}>Valor pago (registado)</div>
                                        <div style={styles.rxPaidVal}>{formatarValorFarmacia(r.pagamento_valor_registado, r.moeda_estimativa)}</div>
                                        <span style={{ fontWeight: 400, fontSize: 11, color: '#166534', display: 'block', marginTop: 4 }}>
                                            Montante exacto gravado no pagamento.
                                            </span>
                                        </div>
                                )}
                                <div style={styles.rxFooter} onClick={(e) => e.stopPropagation()}>
                                    <div style={styles.rowSub}>{formatarData(r.data_emissao)}</div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                        {podePagarFarmacia(r) && (
                                            <button
                                                type="button"
                                                style={styles.payBtn}
                                                onClick={() => navigate(`/paciente/receita-farmacias/${r.id}`)}
                                            >
                                                <CreditCard size={14} />
                                                Onde levantar / Pagar
                                            </button>
                                        )}
                                        {r.pagamento_farmavida_status === 'Pago' && (
                                            <button
                                                type="button"
                                                style={styles.reciboBtn}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    baixarReciboPagamentoPdf(r.id);
                                                }}
                                            >
                                                <Receipt size={14} />
                                                Recibo PDF
                                            </button>
                                        )}
                                        <button type="button" style={styles.linkBtn} onClick={() => abrirDetalheReceita(r.id)}>
                                            <Eye size={14} />
                                            Ver detalhes
                                        </button>
                                    </div>
                                </div>
                        </div>
                    </div>
                        ))}
                        {receitasFiltradas.length === 0 && <p style={styles.empty}>Sem receitas para mostrar.</p>}
                    </section>
                )}

                {abaSel === 'online' && (
                    <section style={styles.card}>
                        <h2 style={styles.h2}>Consulta Online</h2>
                        <p style={styles.text}>Faça triagem estruturada e continue em chat assíncrono com o médico.</p>
                        <button style={styles.cta} onClick={() => navigate('/paciente/consultas-online')}>Abrir módulo de consulta online</button>
                    </section>
                )}

                {abaSel === 'notificacoes' && (
                    <section style={styles.card}>
                        <h2 style={styles.h2}>Notificações</h2>
                        {notificacoes.map((n) => (
                            <div key={n.id} style={styles.notice}>
                                <Bell size={14} color={theme.colors.primary2} />
                            <div>
                                    <div style={styles.noticeText}>{n.mensagem}</div>
                                    <div style={styles.rowSub}>{formatDateTimeMz(n.criado_em)}</div>
                                </div>
                            </div>
                        ))}
                        {notificacoes.length === 0 && <p style={styles.empty}>Sem notificações.</p>}
                    </section>
                )}

                {abaSel === 'perfil' && (
                    <section style={styles.card}>
                        <h2 style={styles.h2}>Meu Perfil</h2>
                        <div style={styles.profileGrid}>
                            {[
                                ['Nome', paciente.nome],
                                ['Email', paciente.email],
                                ['Contacto', paciente.contacto || '—'],
                                ['Endereço', paciente.endereco || '—'],
                                ['Data Nascimento', formatarData(paciente.data_nascimento)],
                                ['Alergias', paciente.alergias || 'Sem alergias']
                            ].map(([k, v]) => (
                                <div key={k} style={styles.profileItem}>
                                    <div style={styles.profileLabel}>{k}</div>
                                    <div style={styles.profileValue}>{v}</div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {(loadingDetalheReceita || receitaDetalhe) && (
                    <div style={styles.modalBackdrop} onClick={fecharDetalheReceita}>
                        <div style={styles.modalCard} onClick={(e) => e.stopPropagation()}>
                            <div style={styles.modalHeader}>
                                <div>
                                    <div style={styles.h2}>Detalhes da receita</div>
                                    <div style={styles.rowSub}>Visualização clínica completa para seguir o tratamento corretamente.</div>
                            </div>
                                <div style={styles.modalActions}>
                                    {receitaDetalhe && podePagarFarmacia(receitaDetalhe) && (
                                        <button
                                            type="button"
                                            style={styles.downloadBtn}
                                            onClick={() => navigate(`/paciente/receita-farmacias/${receitaDetalhe.id}`)}
                                        >
                                            <CreditCard size={14} />
                                            Onde levantar / Pagar
                                        </button>
                                    )}
                                    {receitaDetalhe?.pagamento_farmavida_status === 'Pago' && (
                                        <button
                                            type="button"
                                            style={styles.downloadBtn}
                                            onClick={() => baixarReciboPagamentoPdf(receitaDetalhe.id)}
                                        >
                                            <Receipt size={14} />
                                            Recibo pagamento
                                        </button>
                                    )}
                                    <button type="button" style={styles.downloadBtn} onClick={baixarReceitaPdf} disabled={!receitaDetalhe}>
                                        <Download size={14} />
                                        Baixar PDF receita
                                    </button>
                                    <button type="button" style={styles.closeBtn} onClick={fecharDetalheReceita}>Fechar</button>
                                </div>
                            </div>

                            {loadingDetalheReceita ? (
                                <p style={styles.empty}>A carregar detalhes...</p>
                            ) : (
                                <>
                                    <div style={styles.detailTopGrid}>
                                        <div style={styles.detailTopCard}>
                                            <div style={styles.metaTitle}><User size={14} /> Paciente</div>
                                            <div style={styles.detailValue}>{receitaDetalhe?.paciente}</div>
                                                </div>
                                        <div style={styles.detailTopCard}>
                                            <div style={styles.metaTitle}><Stethoscope size={14} /> Médico</div>
                                            <div style={styles.detailValue}>{receitaDetalhe?.medico}</div>
                                                </div>
                                        <div style={styles.detailTopCard}>
                                            <div style={styles.metaTitle}><Shield size={14} /> Diagnóstico</div>
                                            <div style={styles.detailValue}>{receitaDetalhe?.diagnostico || 'N/D'}</div>
                                            </div>
                                        <div style={styles.detailTopCard}>
                                            <div style={styles.metaTitle}><CreditCard size={14} /> Pagamento na farmácia</div>
                                            {receitaDetalhe?.pagamento_farmavida_status === 'Pago' ? (
                                                <>
                                                    <div style={{ ...styles.detailValue, color: '#166534' }}>Pago</div>
                                                    <div style={styles.rowSub}>
                                                        {receitaDetalhe.pagamento_farmavida_em
                                                            ? formatDateTimeMz(receitaDetalhe.pagamento_farmavida_em)
                                                            : 'Registado'}
                                                </div>
                                                </>
                                            ) : (
                                                <div style={{ ...styles.detailValue, color: '#64748b' }}>Não pago</div>
                                            )}
                                        </div>
                                        {formatarValorFarmacia(receitaDetalhe?.valor_estimado_farmacia, receitaDetalhe?.moeda_estimativa) && (
                                            <div style={styles.detailTopCard}>
                                                <div style={styles.metaTitle}><Pill size={14} /> Total estimado</div>
                                                <div style={{ ...styles.detailValue, fontSize: 18, fontWeight: 800, color: '#166534' }}>
                                                    {formatarValorFarmacia(receitaDetalhe.valor_estimado_farmacia, receitaDetalhe.moeda_estimativa)}
                                            </div>
                                                <div style={styles.rowSub}>Somatório comunicado pela farmácia para linhas com stock disponível ou parcial.</div>
                                            </div>
                                        )}
                                    </div>

                                    <div style={styles.medList}>
                                        {Array.isArray(receitaDetalhe?.medicamentos) && receitaDetalhe.medicamentos.length > 0 ? (
                                            receitaDetalhe.medicamentos.map((m, idx) => (
                                                <div key={`${m.nome_medicamento}-${idx}`} style={styles.medItem}>
                                                    <div style={styles.medHeader}>
                                                        <div style={styles.medTitle}>{idx + 1}. {m.nome_medicamento}</div>
                                                        <div style={styles.badge}>{m.status_farmavida || 'Pendente'}</div>
                                                    </div>
                                                    <div style={styles.medGrid}>
                                                        <div style={styles.medData}><span>Dose</span><strong>{m.dose_por_toma || 'N/D'}</strong></div>
                                                        <div style={styles.medData}><span>Via</span><strong>{m.via_administracao || 'N/D'}</strong></div>
                                                        <div style={styles.medData}><span>Duração</span><strong>{m.duracao_dias || 0} dia(s)</strong></div>
                                                        <div style={styles.medData}>
                                                            <span>Total no tratamento</span>
                                                            <strong>
                                                                {m.quantidade_total || 0}
                                                                {m.unidades_por_embalagem != null && Number(m.unidades_por_embalagem) > 1
                                                                    ? ` unidades (≈ ${Math.max(1, Math.round((m.quantidade_total || 0) / Number(m.unidades_por_embalagem)))} emb.)`
                                                                    : ' unidades prescritas'}
                                                            </strong>
                                                        </div>
                                                    </div>
                                                    <div style={styles.scheduleBox}>
                                                        <Clock3 size={14} color={theme.colors.primary2} />
                                                        <div>
                                                            <div style={styles.scheduleTitle}>Horário / Frequência</div>
                                                            <div style={styles.scheduleText}>{textoHorarios(m)}</div>
                                                        </div>
                                                    </div>
                                                    <div style={styles.instructions}>
                                                        <span>Instruções importantes:</span> {m.instrucoes_adicionais || 'Sem instruções adicionais.'}
                            </div>
                                                    {(m.subtotal_estimado != null && Number(m.subtotal_estimado) > 0) && (
                                                        <div style={{ marginTop: 8, fontSize: 13, color: theme.colors.textSoft }}>
                                                            Subtotal estimado: <strong>{Number(m.subtotal_estimado).toFixed(2)} MZN</strong>
                                                                    {m.preco_unitario_estimado != null && (
                                                                <>
                                                                    {' '}(preço {m.unidades_por_embalagem != null && Number(m.unidades_por_embalagem) > 1 ? 'por embalagem' : 'por unidade'}{' '}
                                                                    {Number(m.preco_unitario_estimado).toFixed(2)} MZN
                                                                    {m.quantidade_valorada != null ? `; entregue ${m.quantidade_valorada} un. stock` : ''})
                                                                </>
                        )}
                    </div>
                )}
                        </div>
                                            ))
                                        ) : (
                                            <div style={styles.medItem}>
                                                <div style={styles.medTitle}>{receitaDetalhe?.medicamento || 'Medicamento'}</div>
                                                <div style={styles.instructions}>
                                                    <span>Dosagem:</span> {receitaDetalhe?.dosagem || 'N/D'}
                            </div>
                                                <div style={styles.instructions}>
                                                    <span>Instruções:</span> {receitaDetalhe?.instrucoes || 'Sem instruções adicionais.'}
                                </div>
                                                {formatarValorFarmacia(receitaDetalhe?.valor_estimado_farmacia, receitaDetalhe?.moeda_estimativa) && (
                                                    <div style={{ marginTop: 12, fontWeight: 700, color: '#166534' }}>
                                                        Estimativa farmácia: {formatarValorFarmacia(receitaDetalhe.valor_estimado_farmacia, receitaDetalhe.moeda_estimativa)}
                            </div>
                                                )}
                        </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}
        </PatientLayout>
    );
}

const styles = {
    hero: { background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`, borderRadius: 20, color: '#fff', padding: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
    heroTitle: { fontSize: 30, fontWeight: 800 },
    heroSub: { marginTop: 8, color: 'rgba(255,255,255,0.82)' },
    avatarBig: { width: 72, height: 72, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 24 },
    quickGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 },
    quickCard: { border: `1px solid ${theme.colors.border}`, background: '#fff', borderRadius: 16, padding: 16, display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' },
    quickIcon: { width: 40, height: 40, borderRadius: 12, background: '#ecf3ff', display: 'grid', placeItems: 'center' },
    quickTitle: { fontSize: 14, fontWeight: 800, color: theme.colors.text },
    quickSub: { fontSize: 12, color: theme.colors.textSoft, marginTop: 2 },
    h2Dash: { margin: '0 0 6px', color: theme.colors.text, fontSize: 18, fontWeight: 800 },
    chartSection: { marginTop: 22 },
    chartSectionIntro: { margin: '0 0 14px', fontSize: 13, color: theme.colors.textSoft },
    chartGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: 14,
        alignItems: 'stretch',
    },
    chartCard: {
        background: '#fff',
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 16,
        padding: 16,
        boxShadow: '0 8px 24px rgba(20, 33, 61, 0.06)',
        minHeight: 220,
        display: 'flex',
        flexDirection: 'column',
    },
    chartHead: { display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 14 },
    chartHeadIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        background: '#ecf3ff',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
    },
    chartTitle: { fontSize: 14, fontWeight: 800, color: theme.colors.text },
    chartSub: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2, lineHeight: 1.35 },
    chartBars: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6, flex: 1, minHeight: 140, paddingTop: 8 },
    chartCol: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0 },
    chartTrack: {
        width: '100%',
        maxWidth: 44,
        height: 120,
        borderRadius: 8,
        background: theme.colors.bg,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        overflow: 'hidden',
    },
    chartFill: {
        width: '100%',
        borderRadius: '6px 6px 0 0',
        background: `linear-gradient(180deg, ${theme.colors.primary2}, ${theme.colors.primary})`,
        transition: 'height 0.25s ease',
    },
    chartLab: { fontSize: 10, color: theme.colors.textMuted, textTransform: 'capitalize', textAlign: 'center', lineHeight: 1.2 },
    chartNum: { fontSize: 11, fontWeight: 800, color: theme.colors.text },
    hBarList: { display: 'grid', gap: 10, flex: 1 },
    hBarRow: { display: 'grid', gridTemplateColumns: 'minmax(72px, 28%) 1fr auto', gap: 8, alignItems: 'center' },
    hBarLabel: { fontSize: 11, fontWeight: 700, color: theme.colors.textSoft, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    hBarTrack: { height: 10, borderRadius: 6, background: theme.colors.bg, overflow: 'hidden' },
    hBarFill: { height: '100%', borderRadius: 6, background: `linear-gradient(90deg, ${theme.colors.primary}, ${theme.colors.primary2})` },
    hBarNum: { fontSize: 12, fontWeight: 800, color: theme.colors.primary2, minWidth: 22, textAlign: 'right' },
    card: { background: '#fff', border: `1px solid ${theme.colors.border}`, borderRadius: 18, padding: 20 },
    sectionHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 10 },
    h2: { margin: 0, color: theme.colors.text, fontSize: 20, fontWeight: 800 },
    row: { display: 'grid', gridTemplateColumns: '1.2fr 1fr auto', padding: '12px 0', borderBottom: `1px solid ${theme.colors.border}`, alignItems: 'center', gap: 8 },
    actionsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, marginBottom: 12 },
    actionCard: { border: `1px solid ${theme.colors.border}`, background: '#f8fbff', borderRadius: 12, padding: 12, display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', textAlign: 'left' },
    actionIcon: { width: 32, height: 32, borderRadius: 10, background: '#eaf3ff', display: 'grid', placeItems: 'center', flexShrink: 0 },
    actionTitle: { fontSize: 13, fontWeight: 800, color: theme.colors.text },
    actionSub: { fontSize: 12, color: theme.colors.textSoft, marginTop: 3 },
    rowSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 3, display: 'flex', alignItems: 'center' },
    badge: { display: 'inline-flex', padding: '5px 9px', borderRadius: 999, background: '#eaf3ff', color: theme.colors.primary2, fontSize: 12, fontWeight: 700 },
    searchWrap: { height: 38, border: `1px solid ${theme.colors.border}`, borderRadius: 10, background: '#fff', padding: '0 10px', display: 'flex', alignItems: 'center', gap: 8 },
    searchInput: { border: 'none', outline: 'none', width: 170, color: theme.colors.text },
    rxCard: {
        position: 'relative',
        borderRadius: 16,
        marginTop: 12,
        background: '#fff',
        cursor: 'pointer',
        overflow: 'hidden',
        border: `1px solid ${theme.colors.border}`,
        boxShadow: '0 10px 28px rgba(15,23,42,0.06)',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease',
    },
    rxAccentStripe: {
        height: 4,
        background: `linear-gradient(90deg, ${theme.colors.primary}, ${theme.colors.primary2})`,
    },
    rxCardBody: { padding: '16px 16px 14px' },
    rxTitleStrong: { fontSize: 16, letterSpacing: -0.2 },
    rxTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
    rxLabel: {
        marginTop: 14,
        fontSize: 11,
        fontWeight: 800,
        textTransform: 'uppercase',
        letterSpacing: 0.55,
        color: theme.colors.textMuted,
    },
    rxPillRow: { marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 8 },
    rxPill: {
        fontSize: 12,
        fontWeight: 700,
        color: theme.colors.text,
        background: '#f1f5f9',
        border: `1px solid ${theme.colors.border}`,
        padding: '6px 10px',
        borderRadius: 999,
        maxWidth: '100%',
    },
    rxPillMuted: { fontSize: 12, color: theme.colors.textMuted, fontWeight: 600 },
    rxPriceBox: {
        marginTop: 14,
        padding: '12px 14px',
        borderRadius: 14,
        background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)',
        border: '1px solid #bbf7d0',
    },
    rxPriceLabel: { fontSize: 11, fontWeight: 800, color: '#166534', textTransform: 'uppercase', letterSpacing: 0.5 },
    rxPriceVal: { marginTop: 4, fontSize: 20, fontWeight: 900, color: '#15803d' },
    rxPaidBox: {
        marginTop: 12,
        padding: '12px 14px',
        borderRadius: 14,
        background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
        border: '1px solid #6ee7b7',
    },
    rxPaidLabel: { fontSize: 11, fontWeight: 800, color: '#065f46', textTransform: 'uppercase', letterSpacing: 0.5 },
    rxPaidVal: { marginTop: 4, fontSize: 18, fontWeight: 900, color: '#047857' },
    rxBody: { marginTop: 8, fontSize: 14, color: theme.colors.textSoft },
    rxFooter: { marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    linkBtn: { border: `1px solid ${theme.colors.border}`, background: '#fff', borderRadius: 10, padding: '6px 10px', display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 12, color: theme.colors.text, fontWeight: 700 },
    payBtn: {
        border: 'none',
        borderRadius: 10,
        padding: '6px 10px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'pointer',
        fontSize: 12,
        fontWeight: 800,
        color: '#fff',
        background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`,
    },
    reciboBtn: {
        border: '1px solid #bbf7d0',
        borderRadius: 10,
        padding: '6px 10px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'pointer',
        fontSize: 12,
        fontWeight: 800,
        color: '#166534',
        background: '#f0fdf4',
    },
    joinBtn: {
        border: 'none',
        borderRadius: 10,
        padding: '6px 10px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'pointer',
        fontSize: 12,
        fontWeight: 800,
        color: '#fff',
        background: '#16a34a',
    },
    text: { color: theme.colors.textSoft, fontSize: 14 },
    cta: { marginTop: 14, border: 'none', borderRadius: 12, background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`, color: '#fff', padding: '10px 14px', fontWeight: 700, cursor: 'pointer' },
    notice: { marginTop: 10, border: `1px solid ${theme.colors.border}`, borderRadius: 12, padding: 12, display: 'flex', alignItems: 'flex-start', gap: 10 },
    noticeText: { color: theme.colors.text, fontSize: 14, fontWeight: 600 },
    profileGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginTop: 12 },
    profileItem: { border: `1px solid ${theme.colors.border}`, borderRadius: 12, padding: 12, background: '#fbfdff' },
    profileLabel: { fontSize: 11, color: theme.colors.textMuted, textTransform: 'uppercase', fontWeight: 700 },
    profileValue: { marginTop: 6, fontSize: 14, color: theme.colors.text, fontWeight: 600 },
    empty: { fontSize: 14, color: theme.colors.textSoft, marginTop: 8 },
    modalBackdrop: { position: 'fixed', inset: 0, background: 'rgba(2, 6, 23, 0.45)', display: 'grid', placeItems: 'center', zIndex: 90, padding: 14 },
    modalCard: { width: 'min(980px, 96vw)', maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: 16, border: `1px solid ${theme.colors.border}`, padding: 16 },
    modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, borderBottom: `1px solid ${theme.colors.border}`, paddingBottom: 10 },
    modalActions: { display: 'flex', gap: 8, flexWrap: 'wrap' },
    downloadBtn: { border: 'none', borderRadius: 10, background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`, color: '#fff', padding: '8px 12px', display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, cursor: 'pointer' },
    closeBtn: { border: `1px solid ${theme.colors.border}`, borderRadius: 10, background: '#fff', color: theme.colors.text, padding: '8px 12px', fontWeight: 700, cursor: 'pointer' },
    detailTopGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginTop: 12 },
    detailTopCard: { border: `1px solid ${theme.colors.border}`, borderRadius: 12, background: '#fbfdff', padding: 12 },
    metaTitle: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: theme.colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 800 },
    detailValue: { marginTop: 8, color: theme.colors.text, fontSize: 14, fontWeight: 700 },
    medList: { marginTop: 12, display: 'grid', gap: 10 },
    medItem: { border: `1px solid ${theme.colors.border}`, borderRadius: 12, background: '#fbfdff', padding: 12 },
    medHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 },
    medTitle: { fontSize: 15, color: theme.colors.text, fontWeight: 800 },
    medGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 },
    medData: { border: `1px solid ${theme.colors.border}`, borderRadius: 10, background: '#fff', padding: 8, display: 'grid', gap: 4 },
    scheduleBox: { marginTop: 10, borderRadius: 10, background: '#edf4ff', border: `1px solid ${theme.colors.border}`, padding: 10, display: 'flex', alignItems: 'flex-start', gap: 8 },
    scheduleTitle: { fontSize: 12, fontWeight: 800, color: theme.colors.text },
    scheduleText: { fontSize: 13, color: theme.colors.textSoft, marginTop: 3 },
    instructions: { marginTop: 10, fontSize: 13, color: theme.colors.textSoft, lineHeight: 1.45 }
};