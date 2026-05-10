import { useEffect, useMemo, useState } from 'react';
import {
    ArrowLeft,
    Building2,
    CheckCircle2,
    CreditCard,
    Loader2,
    Receipt,
    ShieldCheck,
    Smartphone,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import { theme } from '../../styles/theme';

/** Alinhado ao checkout do FarmaVida (`carrinho/page.jsx`) — bancos e carteiras móveis Moçambique. */
const METODOS_BANCOS = [
    {
        id: 'bci',
        label: 'BCI',
        desc: 'Banco Comercial e de Investimentos — transferência ou referência',
        icon: Building2,
    },
    {
        id: 'standard_bank',
        label: 'Standard Bank',
        desc: 'Standard Bank Moçambique — Internet banking ou referência',
        icon: Building2,
    },
    {
        id: 'millennium_bim',
        label: 'Millennium BIM',
        desc: 'BIM — Millennium bcp — referência ou aplicação',
        icon: Building2,
    },
];

const METODOS_MOVEL = [
    { id: 'emola', label: 'e-Mola', desc: 'Movitel — carteira móvel e-Mola', icon: Smartphone },
    { id: 'mpesa', label: 'M-Pesa', desc: 'Vodacom — M-Pesa', icon: Smartphone },
    { id: 'mkesh', label: 'mKesh', desc: 'Tmcel — mKesh', icon: Smartphone },
];

const TODOS_METODOS = [...METODOS_BANCOS, ...METODOS_MOVEL];

export default function PagamentoFarmaciaReceita() {
    const { receitaId } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const [receita, setReceita] = useState(null);
    const [erro, setErro] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [aPagar, setAPagar] = useState(false);
    const [metodo, setMetodo] = useState('mpesa');
    const [sucesso, setSucesso] = useState(null);
    const [layoutWide, setLayoutWide] = useState(false);
    const [opcoesFarmacias, setOpcoesFarmacias] = useState([]);
    const [farmaciaId, setFarmaciaId] = useState('');

    const token = localStorage.getItem('token_paciente');
    const auth = { headers: { Authorization: `Bearer ${token}` } };

    const metodoLabel = useMemo(() => TODOS_METODOS.find((m) => m.id === metodo)?.label || metodo, [metodo]);
    const farmaciaSelecionada = useMemo(
        () => opcoesFarmacias.find((f) => f.farmacia_id === farmaciaId) || null,
        [opcoesFarmacias, farmaciaId]
    );

    useEffect(() => {
        if (!token) {
            navigate('/paciente/login');
            return;
        }
        let cancel = false;
        (async () => {
            try {
                const res = await api.get(`/receitas/${receitaId}`, auth);
                const op = await api.get(`/receitas/${receitaId}/opcoes-farmacias`, auth).catch(() => ({ data: { opcoes: [] } }));
                if (!cancel) {
                    setReceita(res.data);
                    const arr = Array.isArray(op.data?.opcoes) ? op.data.opcoes : [];
                    setOpcoesFarmacias(arr);
                    const melhor = arr.find((x) => x.disponivel) || arr[0];
                    setFarmaciaId(melhor?.farmacia_id || '');
                }
            } catch (e) {
                if (!cancel) {
                    const msg = e.response?.data?.mensagem || 'Não foi possível carregar a receita.';
                    setErro(msg);
                    toast.error(msg);
                }
            } finally {
                if (!cancel) setCarregando(false);
            }
        })();
        return () => {
            cancel = true;
        };
    }, [receitaId, navigate, token]);

    useEffect(() => {
        const mq = window.matchMedia('(min-width: 880px)');
        const apply = () => setLayoutWide(mq.matches);
        apply();
        mq.addEventListener('change', apply);
        return () => mq.removeEventListener('change', apply);
    }, []);

    const valorReceita = receita?.valor_estimado_farmacia != null ? Number(receita.valor_estimado_farmacia) : NaN;
    const valorSelecionado = farmaciaSelecionada?.preco != null ? Number(farmaciaSelecionada.preco) : NaN;
    const valor = Number.isFinite(valorSelecionado) && valorSelecionado > 0 ? valorSelecionado : valorReceita;
    const moeda = receita?.moeda_estimativa || 'MZN';
    const selecaoPermitePagamento =
        farmaciaSelecionada &&
        (farmaciaSelecionada.pode_pagar === true ||
            (farmaciaSelecionada.pode_pagar == null && farmaciaSelecionada.disponivel));

    const podePagar =
        receita &&
        (receita.status !== 'Indisponivel' ||
            (farmaciaSelecionada?.farmacia_hospitalar_interna && farmaciaSelecionada?.disponivel)) &&
        receita.pagamento_farmavida_status !== 'Pago' &&
        Number.isFinite(valor) &&
        valor > 0 &&
        selecaoPermitePagamento;

    const baixarReciboPdf = async () => {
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
            toast.success('Recibo transferido.');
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
            } else if (err.response?.data?.mensagem) msg = err.response.data.mensagem;
            toast.error(msg);
        }
    };

    const confirmarPagamento = async () => {
        if (!podePagar || !metodo || !farmaciaId || !selecaoPermitePagamento) return;
        setErro('');
        setAPagar(true);
        try {
            await new Promise((r) => setTimeout(r, 1100));
            const res = await api.post(
                `/receitas/${receitaId}/pagar-farmavida`,
                { metodo_pagamento: metodo, farmacia_id: farmaciaId },
                auth
            );
            const okMsg = res.data?.mensagem || 'Pagamento concluído. A FarmaVida foi actualizada.';
            toast.success(okMsg, 8000);
            setSucesso({
                mensagem: okMsg,
                via: metodoLabel,
                farmacia: res.data?.farmacia_nome || farmaciaSelecionada?.farmacia_nome || 'Farmácia',
                valor: res.data?.valor != null ? Number(res.data.valor) : valor,
                moeda,
                interna: Boolean(res.data?.farmacia_hospitalar_interna),
            });
        } catch (e) {
            const msg = e.response?.data?.mensagem || 'Falha ao registar o pagamento.';
            setErro(msg);
            toast.error(msg);
        } finally {
            setAPagar(false);
        }
    };

    if (carregando) {
        return (
            <div style={styles.page}>
                <div style={styles.cardNarrow}>
                    <Loader2 size={28} color={theme.colors.primary2} />
                    <p style={styles.muted}>A carregar receita...</p>
                </div>
            </div>
        );
    }

    if (!receita) {
        return (
            <div style={styles.page}>
                <div style={styles.cardNarrow}>
                    <p style={styles.erro}>{erro || 'Receita não encontrada.'}</p>
                    <button type="button" style={styles.secondary} onClick={() => navigate('/paciente/portal')}>
                        Voltar ao portal
                    </button>
                </div>
            </div>
        );
    }

    if (sucesso) {
        return (
            <div style={styles.page}>
                <div style={styles.shellNarrow}>
                    <div style={styles.successCard}>
                        <CheckCircle2 size={48} color={theme.colors.success} strokeWidth={1.75} />
                        <h1 style={styles.h1Dark}>Pagamento registado</h1>
                        <p style={styles.muted}>{sucesso.mensagem}</p>
                        <ul style={styles.successList}>
                            <li>
                                <strong>Método:</strong> {sucesso.via}
                            </li>
                            <li>
                                <strong>Farmácia:</strong> {sucesso.farmacia}
                            </li>
                            <li>
                                <strong>Valor:</strong> {Number(sucesso.valor).toFixed(2)} {sucesso.moeda}
                            </li>
                        </ul>
                        <p style={styles.hintBox}>
                            {sucesso.interna
                                ? 'A taxa moderadora foi registada no MedPont e o stock da farmácia hospitalar foi actualizado.'
                                : 'O montante foi comunicado à farmácia escolhida e pode aparecer no dashboard do farmacêutico.'}
                        </p>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 8 }}>
                            <button type="button" style={styles.ctaSecondary} onClick={baixarReciboPdf}>
                                <Receipt size={16} strokeWidth={2} />
                                Baixar recibo PDF (farmácia)
                            </button>
                            <button type="button" style={styles.cta} onClick={() => navigate('/paciente/portal')}>
                                Voltar às receitas
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div style={styles.page}>
            <div style={styles.shellWide}>
                <button type="button" style={styles.back} onClick={() => navigate('/paciente/portal')}>
                    <ArrowLeft size={18} />
                    Voltar às receitas
                </button>

                <div style={styles.hero}>
                    <div style={styles.heroIcon}>
                        <CreditCard size={22} color="#fff" />
                    </div>
                    <div>
                        <h1 style={styles.h1}>Pagamento FarmaVida</h1>
                        <p style={styles.heroSub}>
                            Escolha o banco ou o operador móvel (como na loja FarmaVida). O valor é registado na farmácia
                            integrada após confirmar.
                        </p>
                    </div>
                </div>

                <div
                    style={{
                        ...styles.gridMain,
                        gridTemplateColumns: layoutWide ? 'minmax(0, 1fr) minmax(260px, 320px)' : '1fr',
                    }}
                >
                    <div style={styles.card}>
                        <div style={styles.row}>
                            <span style={styles.label}>Documento</span>
                            <strong>Receita médica</strong>
                        </div>
                        <div style={styles.row}>
                            <span style={styles.label}>Paciente</span>
                            <span>{receita.paciente}</span>
                        </div>
                        <div style={styles.row}>
                            <span style={styles.label}>Estado na farmácia</span>
                            <span style={styles.badge}>{receita.status}</span>
                        </div>
                        {receita.pagamento_farmavida_status === 'Pago' && (
                            <div style={styles.okBanner}>
                                <ShieldCheck size={18} />
                                Já pago — registo sincronizado com a FarmaVida.
                            </div>
                        )}

                        {podePagar && (
                            <>
                                <h2 style={styles.h2}>Escolha da farmácia</h2>
                                <p style={styles.intro}>Ordenado por preço (mais barato primeiro) entre as farmácias parceiras.</p>
                                <div style={styles.methodGrid}>
                                    {opcoesFarmacias.map((f) => {
                                        const sel = farmaciaId === f.farmacia_id;
                                        const detalhe = f.disponivel
                                            ? `${f.preco != null ? `${Number(f.preco).toFixed(2)} ${f.moeda || moeda}` : 'Preço não informado'} • stock ${f.stock ?? 0}${f.farmacia_hospitalar_interna ? ' • farmácia do hospital' : ''}${f.farmacia_publica ? ' • taxa moderadora' : ''}`
                                            : f.offline
                                              ? 'Offline'
                                              : 'Sem stock';
                                        return (
                                            <button
                                                key={f.farmacia_id}
                                                type="button"
                                                onClick={() => setFarmaciaId(f.farmacia_id)}
                                                style={{
                                                    ...styles.methodCard,
                                                    ...(sel ? styles.methodCardSelected : {}),
                                                    opacity: f.disponivel ? 1 : 0.8,
                                                }}
                                            >
                                                <Building2
                                                    size={22}
                                                    strokeWidth={1.75}
                                                    color={sel ? theme.colors.primary2 : theme.colors.textMuted}
                                                />
                                                <span style={styles.methodTitle}>{f.farmacia_nome}</span>
                                                <span style={styles.methodDesc}>{detalhe}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                <h2 style={styles.h2}>Método de pagamento</h2>
                                <p style={styles.intro}>
                                    Seleccione o banco ou o operador móvel com o qual deseja concluir o pagamento.
                                </p>

                                <h3 style={styles.h3}>Bancos locais</h3>
                                <div style={styles.methodGrid}>
                                    {METODOS_BANCOS.map((m) => {
                                        const Icon = m.icon;
                                        const sel = metodo === m.id;
                                        return (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => setMetodo(m.id)}
                                                style={{
                                                    ...styles.methodCard,
                                                    ...(sel ? styles.methodCardSelected : {}),
                                                }}
                                            >
                                                <Icon
                                                    size={22}
                                                    strokeWidth={1.75}
                                                    color={sel ? theme.colors.primary2 : theme.colors.textMuted}
                                                />
                                                <span style={styles.methodTitle}>{m.label}</span>
                                                <span style={styles.methodDesc}>{m.desc}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                <h3 style={{ ...styles.h3, marginTop: 18 }}>Operadores móveis</h3>
                                <div style={styles.methodGrid}>
                                    {METODOS_MOVEL.map((m) => {
                                        const Icon = m.icon;
                                        const sel = metodo === m.id;
                                        return (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => setMetodo(m.id)}
                                                style={{
                                                    ...styles.methodCard,
                                                    ...(sel ? styles.methodCardSelected : {}),
                                                }}
                                            >
                                                <Icon
                                                    size={22}
                                                    strokeWidth={1.75}
                                                    color={sel ? theme.colors.primary2 : theme.colors.textMuted}
                                                />
                                                <span style={styles.methodTitle}>{m.label}</span>
                                                <span style={styles.methodDesc}>{m.desc}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        {erro && <p style={styles.erro}>{erro}</p>}

                        {!podePagar && receita.pagamento_farmavida_status !== 'Pago' && (
                            <p style={styles.muted}>
                                {receita.status === 'Indisponivel'
                                    ? 'Indisponível nas farmácias parceiras. Se a farmácia do hospital tiver stock, pode pagar a taxa moderadora acima.'
                                    : !Number.isFinite(valor) || valor <= 0
                                      ? 'Seleccione uma farmácia com preço disponível ou aguarde a sincronização do catálogo.'
                                      : 'Não é possível pagar neste momento.'}
                            </p>
                        )}
                    </div>

                    <aside style={styles.aside}>
                        <div style={styles.asideInner}>
                            <h2 style={styles.asideTitle}>Resumo</h2>
                            {Number.isFinite(valor) && valor > 0 && (
                                <>
                                    <dl style={styles.dl}>
                                        <div style={styles.dlRow}>
                                            <dt style={styles.dt}>Total estimado</dt>
                                            <dd style={styles.ddStrong}>
                                                {valor.toFixed(2)} {moeda}
                                            </dd>
                                        </div>
                                        {podePagar && (
                                            <div style={styles.dlRow}>
                                                <dt style={styles.dt}>Farmácia</dt>
                                                <dd style={styles.dd}>{farmaciaSelecionada?.farmacia_nome || '—'}</dd>
                                            </div>
                                        )}
                                        {podePagar && (
                                            <div style={styles.dlRow}>
                                                <dt style={styles.dt}>Via de pagamento</dt>
                                                <dd style={styles.dd}>{metodoLabel}</dd>
                                            </div>
                                        )}
                                    </dl>
                                    <p style={styles.asideHint}>
                                        {farmaciaSelecionada?.farmacia_hospitalar_interna
                                            ? 'Farmácia do hospital: paga-se apenas a taxa moderadora simbólica; medicamentos saem do stock interno.'
                                            : farmaciaSelecionada?.farmacia_publica
                                              ? 'Farmácia pública/hospitalar parceira: aplicada taxa moderadora simbólica.'
                                              : 'Valor indicativo pelo catálogo das farmácias; na dispensa presencial pode haver ajustes.'}
                                    </p>
                                </>
                            )}
                            {podePagar && (
                                <button
                                    type="button"
                                    style={{ ...styles.cta, width: '100%', marginTop: 16, opacity: aPagar ? 0.85 : 1 }}
                                    disabled={aPagar || !farmaciaSelecionada?.disponivel}
                                    onClick={confirmarPagamento}
                                >
                                    {aPagar ? 'A processar pagamento...' : 'Confirmar pagamento'}
                                </button>
                            )}
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
}

const styles = {
    page: {
        minHeight: '100vh',
        background: theme.colors.bg,
        fontFamily: 'Poppins, system-ui, sans-serif',
        padding: '20px 16px 32px',
        display: 'flex',
        justifyContent: 'center',
    },
    shellWide: { width: 'min(980px, 100%)' },
    shellNarrow: { width: 'min(440px, 100%)' },
    cardNarrow: {
        background: '#fff',
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 16,
        padding: 28,
        display: 'grid',
        gap: 12,
        placeItems: 'center',
        textAlign: 'center',
    },
    back: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        border: 'none',
        background: 'transparent',
        color: theme.colors.primary2,
        fontWeight: 700,
        cursor: 'pointer',
        marginBottom: 16,
        fontSize: 14,
    },
    hero: {
        display: 'flex',
        gap: 14,
        alignItems: 'flex-start',
        marginBottom: 18,
        padding: 18,
        borderRadius: 16,
        background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`,
        color: '#fff',
    },
    heroIcon: {
        width: 48,
        height: 48,
        borderRadius: 14,
        background: 'rgba(255,255,255,0.2)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
    },
    h1: { margin: 0, fontSize: 22, fontWeight: 800 },
    h1Dark: { margin: '12px 0 0', fontSize: 22, fontWeight: 800, color: theme.colors.text, textAlign: 'center' },
    h2: { margin: '18px 0 0', fontSize: 17, fontWeight: 800, color: theme.colors.text },
    h3: {
        margin: '14px 0 8px',
        fontSize: 11,
        fontWeight: 800,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: theme.colors.textMuted,
    },
    intro: { margin: '6px 0 0', fontSize: 13, color: theme.colors.textSoft, lineHeight: 1.5 },
    heroSub: { margin: '8px 0 0', fontSize: 13, opacity: 0.92, lineHeight: 1.45 },
    gridMain: {
        display: 'grid',
        gridTemplateColumns: '1fr',
        gap: 16,
        alignItems: 'start',
    },
    card: {
        background: '#fff',
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 16,
        padding: 20,
        display: 'grid',
        gap: 10,
        boxShadow: theme.shadow.sm,
    },
    aside: {
        position: 'sticky',
        top: 16,
    },
    asideInner: {
        background: '#fff',
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 16,
        padding: 20,
        boxShadow: theme.shadow.md,
    },
    asideTitle: { margin: 0, fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: theme.colors.textMuted },
    asideHint: { margin: '12px 0 0', fontSize: 11, color: theme.colors.textMuted, lineHeight: 1.45 },
    dl: { margin: '14px 0 0', display: 'grid', gap: 10 },
    dlRow: { display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' },
    dt: { fontSize: 13, color: theme.colors.textSoft },
    dd: { fontSize: 13, fontWeight: 700, color: theme.colors.text, textAlign: 'right' },
    ddStrong: { fontSize: 20, fontWeight: 800, color: theme.colors.primary2, textAlign: 'right' },
    row: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontSize: 14 },
    label: { color: theme.colors.textMuted, fontSize: 12, fontWeight: 600 },
    badge: {
        padding: '4px 10px',
        borderRadius: 999,
        background: '#eaf3ff',
        color: theme.colors.primary2,
        fontSize: 12,
        fontWeight: 700,
    },
    methodGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
        gap: 10,
    },
    methodCard: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 6,
        padding: 14,
        borderRadius: 14,
        border: `2px solid ${theme.colors.border}`,
        background: theme.colors.panelSoft,
        cursor: 'pointer',
        textAlign: 'left',
        transition: 'border-color 0.15s, box-shadow 0.15s',
    },
    methodCardSelected: {
        borderColor: theme.colors.primary2,
        background: '#eff6ff',
        boxShadow: `0 8px 22px ${theme.colors.primary2}22`,
    },
    methodTitle: { fontSize: 14, fontWeight: 800, color: theme.colors.text },
    methodDesc: { fontSize: 11, color: theme.colors.textSoft, lineHeight: 1.35 },
    cta: {
        border: 'none',
        borderRadius: 12,
        padding: '12px 16px',
        fontWeight: 800,
        fontSize: 15,
        cursor: 'pointer',
        color: '#fff',
        background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
    },
    ctaSecondary: {
        border: `2px solid ${theme.colors.primary2}`,
        borderRadius: 12,
        padding: '12px 16px',
        fontWeight: 800,
        fontSize: 15,
        cursor: 'pointer',
        color: theme.colors.primary2,
        background: '#fff',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
    },
    secondary: {
        marginTop: 8,
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 10,
        padding: '10px 14px',
        background: '#fff',
        fontWeight: 700,
        cursor: 'pointer',
    },
    erro: { color: '#b91c1c', fontSize: 14, margin: 0 },
    muted: { color: theme.colors.textSoft, fontSize: 14, margin: 0 },
    okBanner: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: 10,
        borderRadius: 10,
        background: '#ecfdf5',
        color: '#047857',
        fontSize: 13,
        fontWeight: 600,
    },
    successCard: {
        background: '#fff',
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 18,
        padding: 32,
        display: 'grid',
        justifyItems: 'center',
        gap: 10,
        textAlign: 'center',
        boxShadow: theme.shadow.md,
    },
    successList: {
        margin: '8px 0 0',
        padding: '12px 18px',
        textAlign: 'left',
        fontSize: 14,
        color: theme.colors.textSoft,
        lineHeight: 1.7,
        listStyle: 'none',
        background: theme.colors.panelSoft,
        borderRadius: 12,
        border: `1px solid ${theme.colors.border}`,
        width: '100%',
    },
    hintBox: {
        margin: 0,
        fontSize: 12,
        color: theme.colors.textMuted,
        lineHeight: 1.45,
    },
};
