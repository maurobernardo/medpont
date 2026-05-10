import { useEffect, useMemo, useState } from 'react';
import {
    ArrowLeft,
    Building2,
    Calendar,
    CheckCircle2,
    CreditCard,
    Loader2,
    MapPin,
    Phone,
    Pill,
    Shield,
    Smartphone,
    Stethoscope,
    User,
    Wallet,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { theme } from '../../styles/theme';
import { formatDateMz } from '../../utils/dateTimeMz';
import { MOVEL_PAGAMENTO_CFG, validarLinhaMovel } from '../../utils/mzMovelPagamento';

const METODOS_BANCOS = [
    { id: 'bci', label: 'BCI', desc: 'Banco Comercial e de Investimentos' },
    { id: 'standard_bank', label: 'Standard Bank', desc: 'Standard Bank Moçambique' },
    { id: 'millennium_bim', label: 'Millennium BIM', desc: 'Millennium bcp' },
];

const METODOS_MOVEL = [
    { id: 'emola', label: 'e-Mola', desc: 'Movitel' },
    { id: 'mpesa', label: 'M-Pesa', desc: 'Vodacom' },
    { id: 'mkesh', label: 'mKesh', desc: 'Tmcel' },
];

function textoEstadoLinha(st) {
    if (st === 'Disponivel') return 'Disponível';
    if (st === 'Parcial') return 'Parcialmente disponível';
    return 'Indisponível';
}

function estadoBadgeStyle(st) {
    if (st === 'Disponivel') return { bg: '#dcfce7', color: '#166534', icone: '✓' };
    if (st === 'Parcial') return { bg: '#ffedd5', color: '#9a3412', icone: '⚠' };
    return { bg: '#fee2e2', color: '#991b1b', icone: '✗' };
}

export default function ReceitaFarmacias() {
    const { receitaId } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const token = localStorage.getItem('token_paciente');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const [loading, setLoading] = useState(true);
    const [receita, setReceita] = useState(null);
    const [opcoesPayload, setOpcoesPayload] = useState(null);
    const [modalFarmacia, setModalFarmacia] = useState(null);
    const [aPagar, setAPagar] = useState(false);
    const [sucesso, setSucesso] = useState(null);

    const [payStep, setPayStep] = useState(1);
    const [payChannel, setPayChannel] = useState(null);
    const [metodoId, setMetodoId] = useState('');
    const [titularCartao, setTitularCartao] = useState('');
    const [numeroRefCartao, setNumeroRefCartao] = useState('');
    const [validadeCartao, setValidadeCartao] = useState('');
    const [telefoneMovel, setTelefoneMovel] = useState('');
    const [pinMovel, setPinMovel] = useState('');

    useEffect(() => {
        if (!token) {
            navigate('/paciente/login');
            return;
        }
        let cancel = false;
        (async () => {
            try {
                const [rx, op] = await Promise.all([
                    api.get(`/receitas/${receitaId}`, auth),
                    api.get(`/receitas/${receitaId}/opcoes-farmacias`, auth),
                ]);
                if (!cancel) {
                    setReceita(rx.data);
                    setOpcoesPayload(op.data);
                }
            } catch (e) {
                if (!cancel) {
                    toast.error(e.response?.data?.mensagem || 'Não foi possível carregar a receita.');
                    navigate('/paciente/portal');
                }
            } finally {
                if (!cancel) setLoading(false);
            }
        })();
        return () => {
            cancel = true;
        };
    }, [receitaId, navigate, token]);

    const opcoes = useMemo(() => (Array.isArray(opcoesPayload?.opcoes) ? opcoesPayload.opcoes : []), [opcoesPayload]);

    const moeda = receita?.moeda_estimativa || 'MZN';

    const resetPayWizard = () => {
        setPayStep(1);
        setPayChannel(null);
        setMetodoId('');
        setTitularCartao('');
        setNumeroRefCartao('');
        setValidadeCartao('');
        setTelefoneMovel('');
        setPinMovel('');
    };

    const abrirPagamento = (farm) => {
        resetPayWizard();
        setModalFarmacia(farm);
    };

    const fecharModal = () => {
        if (aPagar) return;
        setModalFarmacia(null);
        resetPayWizard();
    };

    const valorPagamento = modalFarmacia?.preco != null ? Number(modalFarmacia.preco) : null;

    const podeSeguirPasso2 = () => {
        if (payStep !== 2) return false;
        if (!metodoId) return false;
        if (payChannel === 'cartao') {
            return titularCartao.trim().length >= 3 && numeroRefCartao.trim().length >= 4 && /^\d{2}\/\d{2}$/.test(validadeCartao.trim());
        }
        if (payChannel === 'movel') {
            return metodoId && validarLinhaMovel(metodoId, telefoneMovel, pinMovel).ok;
        }
        return false;
    };

    const confirmarPagamentoFinal = async () => {
        if (!modalFarmacia || valorPagamento == null || !(valorPagamento > 0)) return;
        setAPagar(true);
        try {
            await new Promise((r) => setTimeout(r, 900));
            const res = await api.post(
                `/receitas/${receitaId}/pagar-farmavida`,
                {
                    farmacia_id: modalFarmacia.farmacia_id,
                    metodo_pagamento: metodoId,
                    canal_pagamento: payChannel,
                    referencia_cartao: numeroRefCartao.trim(),
                    titular_pagamento: titularCartao.trim(),
                    telefone_pagamento: telefoneMovel.trim(),
                },
                auth
            );
            setModalFarmacia(null);
            resetPayWizard();
            setSucesso(res.data);
            toast.success(res.data?.mensagem || 'Pagamento registado.');
        } catch (e) {
            toast.error(e.response?.data?.mensagem || 'Falha no pagamento.');
        } finally {
            setAPagar(false);
        }
    };

    const prescricoes = useMemo(() => {
        const linhasApi = opcoesPayload?.medicamentos_linhas;
        const linhasReceita = receita?.medicamentos;
        const fonte =
            Array.isArray(linhasApi) && linhasApi.length > 0
                ? linhasApi
                : Array.isArray(linhasReceita) && linhasReceita.length > 0
                  ? linhasReceita
                  : null;
        if (fonte) {
            return fonte.map((m) => ({
                nome: m.nome_medicamento,
                dose: m.dose_por_toma,
                qtd: Number(m.quantidade_total ?? m.quantidade_valorada ?? 1) || 1,
                instrucoes: m.instrucoes_adicionais,
                forma: m.forma_farmaceutica,
                via: m.via_administracao,
            }));
        }
        const resumo = String(receita?.medicamento || '').trim();
        if (resumo.includes(',')) {
            const partes = resumo
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            if (partes.length > 1) {
                return partes.map((nome) => ({
                    nome,
                    dose: receita?.dosagem || '—',
                    qtd: 1,
                    instrucoes: receita?.instrucoes,
                    forma: null,
                    via: null,
                }));
            }
        }
        return [{ nome: resumo || '—', dose: receita?.dosagem, qtd: 1, instrucoes: receita?.instrucoes, forma: null, via: null }];
    }, [receita, opcoesPayload]);

    const nomesNoResumoReceita = useMemo(() => {
        const s = String(receita?.medicamento || '')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean);
        return s;
    }, [receita?.medicamento]);

    const avisoPrescricaoIncompleta =
        nomesNoResumoReceita.length > 1 && prescricoes.length < nomesNoResumoReceita.length;

    if (loading) {
        return (
            <div style={styles.pageCenter}>
                <Loader2 size={36} color={theme.colors.primary2} className="spin" />
                <p style={styles.muted}>A consultar farmácias e valores catalogados...</p>
            </div>
        );
    }

    if (sucesso) {
        return (
            <div style={styles.pageShell}>
                <div style={styles.successWrap}>
                    <CheckCircle2 size={52} color="#16a34a" strokeWidth={1.75} />
                    <h1 style={styles.h1}>Pagamento confirmado</h1>
                    <p style={styles.muted}>{sucesso.mensagem}</p>
                    <div style={styles.successGrid}>
                        <div style={styles.successCell}>
                            <span style={styles.lbl}>Nº transacção</span>
                            <strong>{sucesso.numero_transacao || sucesso.venda_farmavida_id || '—'}</strong>
                        </div>
                        <div style={styles.successCell}>
                            <span style={styles.lbl}>Farmácia</span>
                            <strong>{sucesso.farmacia_nome}</strong>
                        </div>
                        <div style={styles.successCell}>
                            <span style={styles.lbl}>Total pago</span>
                            <strong style={{ color: '#166534', fontSize: 18 }}>
                                {Number(sucesso.valor || 0).toFixed(2)} {moeda}
                            </strong>
                        </div>
                    </div>
                    {(sucesso.endereco || sucesso.telefone) && (
                        <div style={styles.contactBox}>
                            <div style={styles.contactRow}>
                                <MapPin size={16} /> {sucesso.endereco}
                            </div>
                            <div style={styles.contactRow}>
                                <Phone size={16} /> {sucesso.telefone}
                            </div>
                            <p style={{ ...styles.muted, marginTop: 8, fontSize: 12 }}>
                                Apresente estes dados no balcão para levantar os medicamentos pagos.
                            </p>
                        </div>
                    )}
                    {Array.isArray(sucesso.medicamentos_disponiveis) && sucesso.medicamentos_disponiveis.length > 0 && (
                        <div style={styles.detailSection}>
                            <div style={styles.detailTitle}>Medicamentos incluídos neste pagamento</div>
                            <ul style={styles.ul}>
                                {sucesso.medicamentos_disponiveis.map((m, i) => (
                                    <li key={i}>
                                        <strong>{m.nome}</strong> — {m.status_linha}
                                        {m.subtotal != null ? ` · ${Number(m.subtotal).toFixed(2)} ${moeda}` : ''}
                                        {m.detalhe_calculo ? <div style={styles.formula}>{m.detalhe_calculo}</div> : null}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <button type="button" style={styles.cta} onClick={() => navigate('/paciente/portal')}>
                        Voltar ao portal
                    </button>
                </div>
            </div>
        );
    }

    if (!receita || !opcoesPayload) return null;

    if (receita.pagamento_farmavida_status === 'Pago') {
        return (
            <div style={styles.pageShell}>
                <button type="button" style={styles.linkBack} onClick={() => navigate('/paciente/portal')}>
                    <ArrowLeft size={18} /> Voltar ao portal
                </button>
                <div style={styles.cardInfo}>
                    <h1 style={styles.h1}>Receita já paga</h1>
                    <p style={styles.muted}>
                        Esta receita já foi registada como paga. Para levantar medicamentos, use o comprovativo na farmácia onde pagou.
                    </p>
                    {receita.farmacia_escolhida_id && (
                        <p style={styles.muted}>
                            Identificador da farmácia no MedPont: <strong>{receita.farmacia_escolhida_id}</strong>
                        </p>
                    )}
                </div>
            </div>
        );
    }

    const diag = receita.diagnostico_principal || receita.diagnostico || opcoesPayload.diagnostico || '—';
    const dataCx = opcoesPayload.data_consulta || receita.enviada_em;

    const metodoLabel =
        [...METODOS_BANCOS, ...METODOS_MOVEL].find((m) => m.id === metodoId)?.label || metodoId;

    return (
        <div style={styles.pageShell}>
            <button type="button" style={styles.linkBack} onClick={() => navigate('/paciente/portal')}>
                <ArrowLeft size={18} /> Voltar ao portal
            </button>

            <header style={styles.hero}>
                <div style={styles.heroIcon}>
                    <Pill size={26} color="#fff" />
                </div>
                <div>
                    <h1 style={styles.h1}>Onde levantar os medicamentos</h1>
                    <p style={styles.heroSub}>
                        Comparativo das farmácias integradas. O valor a pagar é o da farmácia — quando a receita já foi recebida pela farmácia,
                        mostramos o <strong>valor catalogado</strong> (o mesmo usado no pagamento, para evitar erros).
                    </p>
                </div>
            </header>

            <section style={styles.rxSheet}>
                <div style={styles.rxSheetBar} aria-hidden />
                <div style={styles.rxSheetInner}>
                    <div style={styles.rxSheetHeader}>
                        <div style={styles.rxSheetTitleRow}>
                            <div style={styles.rxSheetIconWrap}>
                                <Shield size={22} color="#fff" strokeWidth={2} />
                            </div>
                            <div>
                                <h2 style={styles.rxSheetTitle}>Dados da receita e prescrição</h2>
                                <p style={styles.rxSheetSubtitle}>
                                    Resumo clínico e linhas de medicamento — o valor por farmácia calcula-se mais abaixo com base no catálogo e no
                                    stock.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div style={styles.rxMetaTiles}>
                        {[
                            { icon: User, label: 'Paciente', value: receita.paciente },
                            { icon: Stethoscope, label: 'Médico', value: receita.medico },
                            { icon: Calendar, label: 'Consulta / emissão', value: formatDateMz(dataCx) },
                        ].map((tile) => (
                            <div key={tile.label} style={styles.rxMetaTile}>
                                <div style={styles.rxMetaTileIcon}>
                                    <tile.icon size={18} color={theme.colors.primary2} strokeWidth={2} />
                                </div>
                                <div style={styles.lbl}>{tile.label}</div>
                                <div style={styles.rxMetaTileVal}>{tile.value || '—'}</div>
                            </div>
                        ))}
                        <div style={{ ...styles.rxMetaTile, ...styles.rxMetaTileDiag, gridColumn: '1 / -1' }}>
                            <div style={styles.lbl}>Diagnóstico</div>
                            <div style={styles.rxDiagVal}>{diag}</div>
                        </div>
                    </div>

                    <div style={styles.rxTableCard}>
                        <div style={styles.rxTableHeadLabel}>Medicamentos prescritos</div>
                        <div style={styles.rxTableWrap}>
                            <table style={styles.table}>
                                <thead>
                                    <tr style={styles.trHead}>
                                        <th style={styles.th}>Medicamento</th>
                                        <th style={styles.th}>Dose</th>
                                        <th style={styles.th}>Qtd. prescrita</th>
                                        <th style={styles.th}>Outros dados</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {prescricoes.map((row, i) => (
                                        <tr key={i} style={i % 2 === 1 ? styles.trAlt : undefined}>
                                            <td style={{ ...styles.td, ...styles.tdMed }}>
                                                <span style={styles.medDot} aria-hidden />
                                                <strong>{row.nome}</strong>
                                            </td>
                                            <td style={styles.td}>{row.dose || '—'}</td>
                                            <td style={styles.td}>
                                                <span style={styles.qtdBadge}>{row.qtd}</span>{' '}
                                                <span style={styles.mutedSmall}>
                                                    {row.qtd === 1
                                                        ? 'unid. / emb. (conforme prescrição)'
                                                        : 'unid. / emb. prescritas'}
                                                </span>
                                            </td>
                                            <td style={{ ...styles.td, fontSize: 13, color: theme.colors.textSoft }}>
                                                {[row.forma, row.via, row.instrucoes].filter(Boolean).join(' · ') || '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {avisoPrescricaoIncompleta && (
                            <div style={styles.warnBanner}>
                                O cabeçalho da receita lista <strong>{nomesNoResumoReceita.length} medicamentos</strong>, mas só{' '}
                                <strong>{prescricoes.length}</strong> linha(s) foram gravadas na prescrição. Peça ao médico para{' '}
                                <strong>reemitir a receita</strong> se faltar algum medicamento — o valor por farmácia só inclui as linhas gravadas.
                            </div>
                        )}
                        <p style={styles.hintRx}>
                            Na farmácia, o total é calculado como <strong>preço × quantidade prescrita</strong> em cada medicamento; com vários
                            medicamentos, os subtotais são <strong>somados</strong> (e alinhados ao valor catalogado quando a receita já foi recebida
                            pela farmácia).
                        </p>
                    </div>
                </div>
            </section>

            <h2 style={styles.h2}>Farmácias</h2>
            <div style={styles.cards}>
                {opcoes.map((f) => {
                    const somaSubtotaisLinhas = (f.itens || []).reduce(
                        (acc, it) => acc + (Number.isFinite(Number(it.subtotal)) ? Number(it.subtotal) : 0),
                        0
                    );
                    return (
                    <article
                        key={f.farmacia_id}
                        style={{
                            ...styles.phCard,
                            borderTopColor: f.cor_marca || theme.colors.primary,
                            boxShadow: f.badge_mais_barato
                                ? '0 0 0 2px #22c55e24, 0 12px 28px rgba(15,23,42,0.08)'
                                : '0 12px 32px rgba(15,23,42,0.07)',
                        }}
                    >
                        <div style={styles.phCardTop}>
                            <Building2 size={22} color={f.cor_marca || theme.colors.primary2} />
                            <div style={{ flex: 1 }}>
                                <div style={styles.phName}>{f.farmacia_nome}</div>
                                {f.endereco && (
                                    <div style={styles.phSmall}>
                                        <MapPin size={13} /> {f.endereco}
                                    </div>
                                )}
                                {f.telefone && (
                                    <div style={styles.phSmall}>
                                        <Phone size={13} /> {f.telefone}
                                    </div>
                                )}
                            </div>
                            <div style={styles.badgeCol}>
                                {f.badge_tudo_disponivel && <span style={styles.tagOk}>✓ Tudo disponível</span>}
                                {f.badge_mais_barato && (
                                    <span style={styles.tagCheap}>
                                        <Wallet size={14} strokeWidth={2} aria-hidden />
                                        Mais económico (stock completo)
                                    </span>
                                )}
                                {f.pagamento_alinhado_catalogo && (
                                    <span style={styles.tagBlue}>Valor confirmado na farmácia</span>
                                )}
                                {f.offline && <span style={styles.tagWarn}>Catálogo offline</span>}
                                {f.status_na_farmacia && (
                                    <span style={styles.tagMuted}>Estado na farmácia: {f.status_na_farmacia}</span>
                                )}
                                {f.nota_valor_catalogo && <span style={styles.tagMuted}>{f.nota_valor_catalogo}</span>}
                            </div>
                        </div>

                        <div style={styles.linhasBox}>
                            {(f.itens || []).map((it, idx) => {
                                const b = estadoBadgeStyle(it.status_linha);
                                return (
                                    <div key={idx} style={styles.linhaCard}>
                                        <div style={styles.linhaHead}>
                                            <span style={{ fontWeight: 700 }}>{it.nome_pedido}</span>
                                            <span style={{ ...styles.estadoPill, background: b.bg, color: b.color }}>
                                                {b.icone} {textoEstadoLinha(it.status_linha)}
                                            </span>
                                        </div>
                                        {it.nome_encontrado && it.nome_encontrado !== it.nome_pedido && (
                                            <div style={styles.phSmall}>Catálogo: «{it.nome_encontrado}»</div>
                                        )}
                                        <div style={styles.linhaFacts}>
                                            <span>
                                                Prescritos: <strong>{it.quantidade_prescrita ?? it.quantidade}</strong>{' '}
                                                {it.unidades_por_embalagem
                                                    ? `embalagem(ns) → ${it.quantidade_unidades_pedidas ?? '—'} unidades`
                                                    : 'unidades'}
                                            </span>
                                            <span>
                                                Stock farmácia: <strong>{it.stock ?? 0}</strong> un.
                                            </span>
                                            {it.preco_unitario != null && (
                                                <span>
                                                    Preço ref.: <strong>{Number(it.preco_unitario).toFixed(2)}</strong> {moeda}{' '}
                                                    {it.preco_por_embalagem ? '/ embalagem' : '/ unidade'}
                                                </span>
                                            )}
                                        </div>
                                        {it.detalhe_calculo && (
                                            <div style={styles.formulaStrong}>{it.detalhe_calculo}</div>
                                        )}
                                        {it.motivo_indisponivel && (
                                            <div style={styles.motivoBox}>
                                                <strong>Porque não está disponível:</strong> {it.motivo_indisponivel}
                                            </div>
                                        )}
                                        {it.subtotal != null && Number(it.subtotal) > 0 && (
                                            <div style={styles.subLinha}>
                                                Subtotal linha: <strong>{Number(it.subtotal).toFixed(2)} {moeda}</strong>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                            {!f.itens?.length && <p style={styles.muted}>Sem detalhe por linha.</p>}
                        </div>

                        <div style={styles.totalBar}>
                            <div>
                                <div style={styles.lbl}>Total a pagar nesta farmácia</div>
                                <div style={styles.totalBig}>
                                    {f.preco != null ? `${Number(f.preco).toFixed(2)} ${moeda}` : '—'}
                                </div>
                                {(f.itens || []).length > 0 && somaSubtotaisLinhas > 0 && (
                                    <div style={styles.mutedSmall}>
                                        Soma dos medicamentos (preço × quantidade por linha, segundo o catálogo consultado):{' '}
                                        <strong>
                                            {somaSubtotaisLinhas.toFixed(2)} {moeda}
                                        </strong>
                                        {f.pagamento_alinhado_catalogo && f.valor_catalogado_farmacia != null
                                            ? ' — o valor a pagar segue o total catalogado na farmácia quando indicado acima.'
                                            : ''}
                                    </div>
                                )}
                                {f.valor_catalogado_farmacia != null && (
                                    <div style={styles.mutedSmall}>
                                        Referência catalogada: {Number(f.valor_catalogado_farmacia).toFixed(2)} {moeda}
                                    </div>
                                )}
                            </div>
                            <button
                                type="button"
                                style={{
                                    ...styles.payBtn,
                                    opacity: f.pode_pagar ? 1 : 0.45,
                                    cursor: f.pode_pagar ? 'pointer' : 'not-allowed',
                                }}
                                disabled={!f.pode_pagar}
                                onClick={() => (f.pode_pagar ? abrirPagamento(f) : null)}
                            >
                                Pagar aqui — {f.preco != null ? `${Number(f.preco).toFixed(2)} ${moeda}` : '—'}
                            </button>
                        </div>
                    </article>
                    );
                })}
            </div>

            {modalFarmacia && (
                <div style={styles.modalBg} onClick={fecharModal}>
                    <div style={styles.modalLarge} onClick={(e) => e.stopPropagation()}>
                        <div style={styles.modalHead}>
                            <div>
                                <h3 style={{ margin: 0 }}>Pagamento seguro</h3>
                                <p style={{ ...styles.muted, margin: '6px 0 0' }}>
                                    {modalFarmacia.farmacia_nome} · Passo {payStep} de 3
                                </p>
                            </div>
                            <button type="button" style={styles.btnGhost} onClick={fecharModal} disabled={aPagar}>
                                Fechar
                            </button>
                        </div>

                        <div style={styles.stepDots}>
                            {[1, 2, 3].map((s) => (
                                <span key={s} style={{ ...styles.dot, ...(payStep >= s ? styles.dotOn : {}) }} />
                            ))}
                        </div>

                        {payStep === 1 && (
                            <div style={styles.stepBody}>
                                <p style={styles.intro}>Escolha como deseja pagar.</p>
                                <div style={styles.channelGrid}>
                                    <button
                                        type="button"
                                        style={styles.channelBtn}
                                        onClick={() => {
                                            setPayChannel('cartao');
                                            setPayStep(2);
                                            setMetodoId('');
                                        }}
                                    >
                                        <CreditCard size={28} color={theme.colors.primary2} />
                                        <span style={styles.channelTitle}>Cartão / Referência bancária</span>
                                        <span style={styles.channelDesc}>BCI, Standard Bank, Millennium BIM</span>
                                    </button>
                                    <button
                                        type="button"
                                        style={styles.channelBtn}
                                        onClick={() => {
                                            setPayChannel('movel');
                                            setPayStep(2);
                                            setMetodoId('');
                                        }}
                                    >
                                        <Smartphone size={28} color={theme.colors.primary2} />
                                        <span style={styles.channelTitle}>Carteira móvel</span>
                                        <span style={styles.channelDesc}>e-Mola, M-Pesa, mKesh</span>
                                    </button>
                                </div>
                                <div style={styles.resumoPag}>
                                    <strong>Total:</strong> {valorPagamento != null ? `${valorPagamento.toFixed(2)} ${moeda}` : '—'}
                                    <div style={styles.mutedSmall}>Este valor foi alinhado com o registado na farmácia quando possível.</div>
                                </div>
                            </div>
                        )}

                        {payStep === 2 && payChannel === 'cartao' && (
                            <div style={styles.stepBody}>
                                <p style={styles.intro}>1. Seleccione o banco</p>
                                <div style={styles.methodPick}>
                                    {METODOS_BANCOS.map((m) => (
                                        <button
                                            key={m.id}
                                            type="button"
                                            style={{
                                                ...styles.pickBtn,
                                                ...(metodoId === m.id ? styles.pickBtnOn : {}),
                                            }}
                                            onClick={() => setMetodoId(m.id)}
                                        >
                                            <strong>{m.label}</strong>
                                            <span style={styles.mutedSmall}>{m.desc}</span>
                                        </button>
                                    ))}
                                </div>
                                <p style={{ ...styles.intro, marginTop: 18 }}>2. Dados para pagamento (demonstração)</p>
                                <label style={styles.lab}>Titular</label>
                                <input
                                    style={styles.inp}
                                    value={titularCartao}
                                    onChange={(e) => setTitularCartao(e.target.value)}
                                    placeholder="Nome como no cartão"
                                />
                                <label style={styles.lab}>Últimos dígitos / referência</label>
                                <input
                                    style={styles.inp}
                                    value={numeroRefCartao}
                                    onChange={(e) => setNumeroRefCartao(e.target.value.replace(/\D/g, '').slice(0, 8))}
                                    placeholder="ex: 4242 ou referência"
                                />
                                <label style={styles.lab}>Validade (MM/AA)</label>
                                <input
                                    style={styles.inp}
                                    value={validadeCartao}
                                    onChange={(e) => {
                                        let v = e.target.value.replace(/\D/g, '').slice(0, 4);
                                        if (v.length >= 2) v = `${v.slice(0, 2)}/${v.slice(2)}`;
                                        setValidadeCartao(v);
                                    }}
                                    placeholder="MM/AA"
                                    maxLength={5}
                                />
                                <div style={styles.rowBtns}>
                                    <button type="button" style={styles.btnGhost} onClick={() => setPayStep(1)}>
                                        Voltar
                                    </button>
                                    <button
                                        type="button"
                                        style={styles.cta}
                                        disabled={!podeSeguirPasso2()}
                                        onClick={() => setPayStep(3)}
                                    >
                                        Seguinte — Rever pagamento
                                    </button>
                                </div>
                            </div>
                        )}

                        {payStep === 2 && payChannel === 'movel' && (
                            <div style={styles.stepBody}>
                                <p style={styles.intro}>1. Operador</p>
                                <div style={styles.methodPick}>
                                    {METODOS_MOVEL.map((m) => (
                                        <button
                                            key={m.id}
                                            type="button"
                                            style={{
                                                ...styles.pickBtn,
                                                ...(metodoId === m.id ? styles.pickBtnOn : {}),
                                            }}
                                            onClick={() => {
                                                setMetodoId(m.id);
                                                setPinMovel('');
                                            }}
                                        >
                                            <strong>{m.label}</strong>
                                            <span style={styles.mutedSmall}>{m.desc}</span>
                                        </button>
                                    ))}
                                </div>
                                {metodoId && MOVEL_PAGAMENTO_CFG[metodoId] && (
                                    <p style={{ ...styles.mutedSmall, marginTop: 8 }}>{MOVEL_PAGAMENTO_CFG[metodoId].hint}</p>
                                )}
                                <label style={styles.lab}>Número (9 dígitos, formato nacional)</label>
                                <input
                                    style={styles.inp}
                                    value={telefoneMovel}
                                    onChange={(e) => setTelefoneMovel(e.target.value)}
                                    placeholder={metodoId ? MOVEL_PAGAMENTO_CFG[metodoId]?.placeholder || '9 dígitos' : 'Seleccione o operador'}
                                    inputMode="numeric"
                                />
                                <label style={styles.lab}>
                                    PIN da carteira (demonstração — não é guardado)
                                    {metodoId && MOVEL_PAGAMENTO_CFG[metodoId]
                                        ? ` · ${MOVEL_PAGAMENTO_CFG[metodoId].pinDigits} dígitos`
                                        : ''}
                                </label>
                                <input
                                    style={styles.inp}
                                    type="password"
                                    value={pinMovel}
                                    onChange={(e) => {
                                        const max = metodoId ? MOVEL_PAGAMENTO_CFG[metodoId]?.pinDigits ?? 6 : 6;
                                        setPinMovel(e.target.value.replace(/\D/g, '').slice(0, max));
                                    }}
                                    placeholder={metodoId === 'emola' ? '••••••' : '••••'}
                                    autoComplete="new-password"
                                    maxLength={metodoId ? MOVEL_PAGAMENTO_CFG[metodoId]?.pinDigits ?? 6 : 6}
                                />
                                <div style={styles.rowBtns}>
                                    <button type="button" style={styles.btnGhost} onClick={() => setPayStep(1)}>
                                        Voltar
                                    </button>
                                    <button
                                        type="button"
                                        style={styles.cta}
                                        disabled={!podeSeguirPasso2()}
                                        onClick={() => setPayStep(3)}
                                    >
                                        Seguinte — Rever pagamento
                                    </button>
                                </div>
                            </div>
                        )}

                        {payStep === 3 && (
                            <div style={styles.stepBody}>
                                <p style={styles.intro}>Confirme antes de registar o pagamento na farmácia.</p>
                                <div style={styles.reviewBox}>
                                    <div style={styles.reviewRow}>
                                        <span>Farmácia</span>
                                        <strong>{modalFarmacia.farmacia_nome}</strong>
                                    </div>
                                    <div style={styles.reviewRow}>
                                        <span>Método</span>
                                        <strong>
                                            {payChannel === 'cartao' ? 'Cartão / banco' : 'Carteira móvel'} — {metodoLabel}
                                        </strong>
                                    </div>
                                    {payChannel === 'cartao' && (
                                        <>
                                            <div style={styles.reviewRow}>
                                                <span>Titular</span>
                                                <strong>{titularCartao}</strong>
                                            </div>
                                            <div style={styles.reviewRow}>
                                                <span>Referência</span>
                                                <strong>{numeroRefCartao}</strong>
                                            </div>
                                        </>
                                    )}
                                    {payChannel === 'movel' && (
                                        <div style={styles.reviewRow}>
                                            <span>Telefone</span>
                                            <strong>{telefoneMovel}</strong>
                                        </div>
                                    )}
                                    <div style={{ ...styles.reviewRow, borderTop: `1px solid ${theme.colors.border}`, paddingTop: 12 }}>
                                        <span>Total</span>
                                        <strong style={{ fontSize: 20, color: '#166534' }}>
                                            {valorPagamento != null ? `${valorPagamento.toFixed(2)} ${moeda}` : '—'}
                                        </strong>
                                    </div>
                                </div>
                                <p style={styles.mutedSmall}>
                                    Ao confirmar, o MedPont comunica o valor catalogado à farmácia (quando disponível) e regista a transacção.
                                </p>
                                <div style={styles.rowBtns}>
                                    <button type="button" style={styles.btnGhost} disabled={aPagar} onClick={() => setPayStep(2)}>
                                        Voltar
                                    </button>
                                    <button type="button" style={styles.cta} disabled={aPagar} onClick={confirmarPagamentoFinal}>
                                        {aPagar ? 'A registar...' : 'Confirmar e pagar'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

const styles = {
    pageShell: {
        minHeight: '100vh',
        background: `linear-gradient(165deg, #f0f7ff 0%, ${theme.colors.bg} 45%)`,
        padding: '20px 16px 48px',
        maxWidth: 1120,
        margin: '0 auto',
        fontFamily: 'system-ui, Segoe UI, sans-serif',
    },
    pageCenter: {
        minHeight: '70vh',
        display: 'grid',
        placeItems: 'center',
        gap: 12,
        padding: 24,
    },
    linkBack: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        border: 'none',
        background: 'transparent',
        color: theme.colors.primary2,
        fontWeight: 700,
        cursor: 'pointer',
        marginBottom: 16,
        fontSize: 15,
    },
    hero: {
        display: 'flex',
        gap: 16,
        alignItems: 'flex-start',
        marginBottom: 20,
        padding: 20,
        borderRadius: 18,
        background: '#fff',
        border: `1px solid ${theme.colors.border}`,
        boxShadow: '0 10px 30px rgba(15,23,42,0.06)',
    },
    heroIcon: {
        width: 52,
        height: 52,
        borderRadius: 14,
        background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
    },
    heroSub: { margin: '8px 0 0', color: theme.colors.textSoft, lineHeight: 1.5, fontSize: 14 },
    h1: { margin: 0, fontSize: 26, fontWeight: 800, color: theme.colors.text },
    h2: { fontSize: 18, fontWeight: 800, margin: '28px 0 14px', color: theme.colors.text },
    muted: { color: theme.colors.textSoft, fontSize: 14 },
    mutedSmall: { fontSize: 12, color: theme.colors.textMuted },
    panel: {
        background: '#fff',
        borderRadius: 18,
        border: `1px solid ${theme.colors.border}`,
        padding: 18,
        boxShadow: '0 8px 24px rgba(15,23,42,0.05)',
    },
    panelHead: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        fontWeight: 800,
        marginBottom: 14,
        fontSize: 15,
        color: theme.colors.text,
    },
    metaGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 14,
        marginBottom: 18,
    },
    lbl: {
        fontSize: 11,
        fontWeight: 800,
        color: theme.colors.textMuted,
        textTransform: 'uppercase',
        letterSpacing: 0.4,
    },
    metaVal: { marginTop: 6, fontWeight: 600, fontSize: 15, color: theme.colors.text },
    rxSheet: {
        position: 'relative',
        borderRadius: 20,
        overflow: 'hidden',
        border: `1px solid ${theme.colors.border}`,
        boxShadow: '0 14px 40px rgba(15,23,42,0.08)',
        background: '#fff',
        marginBottom: 10,
    },
    rxSheetBar: {
        height: 5,
        background: `linear-gradient(90deg, ${theme.colors.primary}, ${theme.colors.primary2}, #38bdf8)`,
    },
    rxSheetInner: { padding: '22px 20px 24px' },
    rxSheetHeader: { marginBottom: 18 },
    rxSheetTitleRow: { display: 'flex', gap: 16, alignItems: 'flex-start' },
    rxSheetIconWrap: {
        width: 48,
        height: 48,
        borderRadius: 14,
        background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
        boxShadow: '0 8px 22px rgba(37,99,235,0.32)',
    },
    rxSheetTitle: { margin: 0, fontSize: 20, fontWeight: 900, color: theme.colors.text, letterSpacing: -0.3 },
    rxSheetSubtitle: {
        margin: '8px 0 0',
        fontSize: 13,
        color: theme.colors.textSoft,
        lineHeight: 1.55,
        maxWidth: 720,
    },
    rxMetaTiles: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 12,
        marginBottom: 16,
    },
    rxMetaTile: {
        background: '#f8fafc',
        borderRadius: 14,
        border: `1px solid ${theme.colors.border}`,
        padding: '14px 44px 12px 14px',
        position: 'relative',
    },
    rxMetaTileDiag: { paddingRight: 14 },
    rxMetaTileIcon: { position: 'absolute', top: 10, right: 12, opacity: 0.38 },
    rxMetaTileVal: {
        marginTop: 8,
        fontWeight: 800,
        fontSize: 15,
        color: theme.colors.text,
        lineHeight: 1.35,
        wordBreak: 'break-word',
    },
    rxDiagVal: { marginTop: 8, fontWeight: 700, fontSize: 15, color: theme.colors.text, lineHeight: 1.45 },
    rxTableCard: {
        borderRadius: 16,
        border: `1px solid ${theme.colors.border}`,
        background: '#fbfdff',
        padding: 16,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.85)',
    },
    rxTableHeadLabel: {
        fontSize: 11,
        fontWeight: 900,
        textTransform: 'uppercase',
        letterSpacing: 0.9,
        color: theme.colors.textMuted,
        marginBottom: 12,
    },
    rxTableWrap: { overflowX: 'auto', marginTop: 0 },
    table: { width: '100%', borderCollapse: 'collapse', fontSize: 14 },
    trHead: {
        background: `linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)`,
        borderBottom: `2px solid ${theme.colors.primary2}`,
    },
    th: {
        textAlign: 'left',
        padding: '12px 14px',
        fontSize: 11,
        fontWeight: 900,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        color: '#1e3a5f',
    },
    trAlt: { background: 'rgba(241,245,249,0.72)' },
    td: {
        padding: '14px 14px',
        borderBottom: `1px solid ${theme.colors.border}`,
        verticalAlign: 'top',
    },
    tdMed: { display: 'flex', alignItems: 'flex-start', gap: 10 },
    medDot: {
        width: 8,
        height: 8,
        borderRadius: 999,
        background: theme.colors.primary2,
        flexShrink: 0,
        marginTop: 5,
        boxShadow: '0 0 0 3px rgba(59,130,246,0.15)',
    },
    hintRx: {
        marginTop: 12,
        fontSize: 12,
        color: theme.colors.textMuted,
        lineHeight: 1.45,
    },
    warnBanner: {
        marginTop: 14,
        padding: '12px 14px',
        borderRadius: 12,
        background: '#fff7ed',
        border: '1px solid #fdba74',
        color: '#9a3412',
        fontSize: 13,
        lineHeight: 1.5,
    },
    qtdBadge: {
        display: 'inline-block',
        padding: '2px 10px',
        borderRadius: 999,
        background: '#e8f1ff',
        fontWeight: 800,
        color: theme.colors.primary2,
    },
    cards: { display: 'flex', flexDirection: 'column', gap: 18 },
    phCard: {
        background: '#fff',
        borderRadius: 18,
        border: `1px solid ${theme.colors.border}`,
        borderTopWidth: 4,
        overflow: 'hidden',
        boxShadow: '0 12px 32px rgba(15,23,42,0.07)',
    },
    phCardTop: { display: 'flex', gap: 12, padding: 16, alignItems: 'flex-start', flexWrap: 'wrap' },
    phName: { fontWeight: 800, fontSize: 17, color: theme.colors.text },
    phSmall: { fontSize: 12, color: theme.colors.textMuted, marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 },
    badgeCol: { display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end', minWidth: 160 },
    tagOk: { fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999, background: '#dcfce7', color: '#166534' },
    tagCheap: {
        fontSize: 11,
        fontWeight: 700,
        padding: '4px 10px',
        borderRadius: 999,
        background: '#fef9c3',
        color: '#854d0e',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
    },
    tagBlue: { fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999, background: '#dbeafe', color: '#1d4ed8' },
    tagWarn: { fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999, background: '#ffedd5', color: '#9a3412' },
    tagMuted: { fontSize: 11, color: theme.colors.textMuted, textAlign: 'right' },
    linhasBox: { padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 10 },
    linhaCard: {
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 12,
        padding: 12,
        background: '#fbfdff',
    },
    linhaHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' },
    estadoPill: { fontSize: 11, fontWeight: 800, padding: '4px 10px', borderRadius: 999, whiteSpace: 'nowrap' },
    linhaFacts: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '8px 16px',
        marginTop: 8,
        fontSize: 13,
        color: theme.colors.textSoft,
    },
    formulaStrong: {
        marginTop: 8,
        fontSize: 13,
        fontWeight: 700,
        color: '#166534',
        fontFamily: 'ui-monospace, monospace',
    },
    formula: { fontSize: 12, color: theme.colors.textMuted, marginTop: 4 },
    motivoBox: {
        marginTop: 10,
        padding: 10,
        borderRadius: 10,
        background: '#fff7ed',
        border: '1px solid #fed7aa',
        fontSize: 13,
        color: '#9a3412',
        lineHeight: 1.45,
    },
    subLinha: { marginTop: 8, fontSize: 13, textAlign: 'right', color: theme.colors.text },
    totalBar: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 14,
        padding: 16,
        background: '#f8fafc',
        borderTop: `1px solid ${theme.colors.border}`,
        flexWrap: 'wrap',
    },
    totalBig: { fontSize: 22, fontWeight: 900, color: '#0f172a', marginTop: 4 },
    payBtn: {
        border: 'none',
        borderRadius: 14,
        padding: '14px 22px',
        fontWeight: 800,
        fontSize: 15,
        color: '#fff',
        background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`,
        whiteSpace: 'nowrap',
    },
    modalBg: {
        position: 'fixed',
        inset: 0,
        background: 'rgba(15,23,42,0.5)',
        zIndex: 200,
        display: 'grid',
        placeItems: 'center',
        padding: 16,
        backdropFilter: 'blur(4px)',
    },
    modalLarge: {
        background: '#fff',
        borderRadius: 20,
        maxWidth: 520,
        width: '100%',
        maxHeight: '92vh',
        overflowY: 'auto',
        boxShadow: '0 24px 48px rgba(15,23,42,0.18)',
    },
    modalHead: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 12,
        padding: '18px 20px',
        borderBottom: `1px solid ${theme.colors.border}`,
    },
    stepDots: { display: 'flex', gap: 8, padding: '12px 20px 0', justifyContent: 'center' },
    dot: { width: 8, height: 8, borderRadius: '50%', background: '#e2e8f0' },
    dotOn: { background: theme.colors.primary2, transform: 'scale(1.15)' },
    stepBody: { padding: 20 },
    intro: { fontWeight: 700, marginBottom: 12, color: theme.colors.text },
    channelGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18 },
    channelBtn: {
        border: `2px solid ${theme.colors.border}`,
        borderRadius: 14,
        padding: 18,
        background: '#fff',
        cursor: 'pointer',
        textAlign: 'left',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        transition: 'border-color 0.15s',
    },
    channelTitle: { fontWeight: 800, fontSize: 15 },
    channelDesc: { fontSize: 12, color: theme.colors.textMuted },
    resumoPag: {
        padding: 14,
        borderRadius: 12,
        background: '#f0fdf4',
        border: '1px solid #bbf7d0',
        fontSize: 15,
    },
    methodPick: { display: 'flex', flexDirection: 'column', gap: 8 },
    pickBtn: {
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 12,
        padding: 12,
        textAlign: 'left',
        cursor: 'pointer',
        background: '#fff',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
    },
    pickBtnOn: { borderColor: theme.colors.primary2, background: '#eff6ff', boxShadow: `inset 0 0 0 1px ${theme.colors.primary2}` },
    lab: { display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, marginTop: 12, color: theme.colors.text },
    inp: {
        width: '100%',
        padding: '12px 14px',
        borderRadius: 10,
        border: `1px solid ${theme.colors.border}`,
        fontSize: 15,
        boxSizing: 'border-box',
    },
    rowBtns: { display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20, flexWrap: 'wrap' },
    btnGhost: {
        border: `1px solid ${theme.colors.border}`,
        background: '#fff',
        borderRadius: 12,
        padding: '12px 18px',
        fontWeight: 700,
        cursor: 'pointer',
    },
    cta: {
        border: 'none',
        borderRadius: 12,
        padding: '12px 22px',
        fontWeight: 800,
        color: '#fff',
        background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`,
        cursor: 'pointer',
    },
    reviewBox: {
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 14,
        padding: 16,
        background: '#f8fafc',
        marginBottom: 12,
    },
    reviewRow: { display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 10, fontSize: 14 },
    successWrap: {
        maxWidth: 520,
        margin: '40px auto',
        padding: 32,
        borderRadius: 20,
        background: '#fff',
        border: `1px solid ${theme.colors.border}`,
        textAlign: 'center',
        boxShadow: '0 16px 40px rgba(15,23,42,0.08)',
    },
    successGrid: {
        display: 'grid',
        gap: 12,
        marginTop: 20,
        textAlign: 'left',
    },
    successCell: {
        padding: 12,
        borderRadius: 12,
        background: '#f8fafc',
        border: `1px solid ${theme.colors.border}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
    },
    contactBox: {
        marginTop: 18,
        padding: 14,
        borderRadius: 12,
        background: '#eff6ff',
        textAlign: 'left',
        fontSize: 14,
    },
    contactRow: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 },
    detailSection: { marginTop: 18, textAlign: 'left' },
    detailTitle: { fontWeight: 800, marginBottom: 8 },
    ul: { margin: 0, paddingLeft: 18, lineHeight: 1.55 },
    cardInfo: {
        padding: 28,
        borderRadius: 18,
        background: '#fff',
        border: `1px solid ${theme.colors.border}`,
        marginTop: 12,
    },
};
