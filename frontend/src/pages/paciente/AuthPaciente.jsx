import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import {
    Heart, Mail, Lock, ArrowRight, Shield, AlertCircle,
    Eye, EyeOff, User, Calendar, Phone, MapPin, CheckCircle,
    Users, Activity, LogIn, UserPlus
} from 'lucide-react';
import { DISTRITOS_SOFALA } from '../../constants/provincias';

export default function AuthPaciente() {
    const navigate = useNavigate();
    const toast = useToast();

    // 'idle' | 'login' | 'cadastro'
    const [modo, setModo] = useState('idle');
    const [animDir, setAnimDir] = useState(''); // 'left' | 'right'
    const [visible, setVisible] = useState(false);

    // Login state
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [showSenha, setShowSenha] = useState(false);
    const [loadingLogin, setLoadingLogin] = useState(false);

    // Cadastro state
    const [form, setForm] = useState({
        nome: '', data_nascimento: '', genero: '',
        contacto: '', endereco: '', distrito: '', alergias: '', historico_clinico: '', email: '', senha: ''
    });
    const [showSenhaCad, setShowSenhaCad] = useState(false);
    const [loadingCad, setLoadingCad] = useState(false);

    const marcarNenhuma = (campo) => {
        setForm((prev) => ({ ...prev, [campo]: 'Nenhuma' }));
    };

    const openModo = (novoModo) => {
        if (modo === novoModo) return;
        const dir = novoModo === 'login' ? 'right' : 'left';
        setAnimDir(dir);
        setVisible(false);
        setTimeout(() => {
            setModo(novoModo);
            setVisible(true);
        }, 50);
    };

    const handleLogin = async () => {
        if (!email || !senha) {
            toast.warning('Preencha o email e a senha.');
            return;
        }
        setLoadingLogin(true);
        try {
            const res = await api.post('/pacientes/login', { email, senha });
            localStorage.setItem('token_paciente', res.data.token);
            localStorage.setItem('paciente', JSON.stringify(res.data.paciente));
            toast.success('Sessão iniciada. Bem-vindo ao portal.');
            navigate('/paciente/portal');
        } catch {
            toast.error('Email ou senha incorrectos.');
        } finally { setLoadingLogin(false); }
    };

    const handleCadastro = async () => {
        if (!form.nome || !form.data_nascimento || !form.genero || !form.distrito || !form.email || !form.senha) {
            toast.warning('Preencha todos os campos obrigatórios.');
            return;
        }
        setLoadingCad(true);
        try {
            await api.post('/pacientes/cadastro', form);
            toast.success('Conta criada! Pode fazer login agora.', 7000);
            setTimeout(() => openModo('login'), 1600);
        } catch (err) {
            toast.error(err.response?.data?.mensagem || 'Erro ao cadastrar.');
        } finally { setLoadingCad(false); }
    };

    const camposCad = [
        { key: 'nome', label: 'Nome completo', icon: <User size={15} />, type: 'text', required: true, span: 2 },
        { key: 'data_nascimento', label: 'Data de Nascimento', icon: <Calendar size={15} />, type: 'date', required: true, span: 1 },
        { key: 'contacto', label: 'Contacto', icon: <Phone size={15} />, type: 'text', span: 1 },
        { key: 'endereco', label: 'Endereço', icon: <MapPin size={15} />, type: 'text', span: 1 },
        { key: 'distrito', label: 'Distrito (Sofala)', icon: <MapPin size={15} />, type: 'select', required: true, span: 1 },
        { key: 'alergias', label: 'Alergias conhecidas', icon: <AlertCircle size={15} />, type: 'text', span: 2 },
        { key: 'historico_clinico', label: 'Histórico clínico', icon: <Activity size={15} />, type: 'text', span: 2 },
        { key: 'email', label: 'Email', icon: <Mail size={15} />, type: 'email', required: true, span: 1 },
        { key: 'senha', label: 'Senha', icon: <Lock size={15} />, type: showSenhaCad ? 'text' : 'password', required: true, span: 1, eye: true },
    ];

    return (
        <div style={{
            minHeight: '100vh',
            fontFamily: "'Poppins', system-ui, sans-serif",
            background: 'linear-gradient(135deg, #060f1e 0%, #0f2447 55%, #1A3C6E 100%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            position: 'relative',
            padding: '24px',
        }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800;900&display=swap');
                * { box-sizing: border-box; margin: 0; padding: 0; }

                @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-14px)} }
                @keyframes pulse-ring {
                    0%{transform:scale(0.95);box-shadow:0 0 0 0 rgba(37,99,168,0.5)}
                    70%{transform:scale(1);box-shadow:0 0 0 16px rgba(37,99,168,0)}
                    100%{transform:scale(0.95);box-shadow:0 0 0 0 rgba(37,99,168,0)}
                }
                @keyframes shimmer { 0%{background-position:-200% center} 100%{background-position:200% center} }
                @keyframes spin-slow { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
                @keyframes spin-r { from{transform:rotate(360deg)} to{transform:rotate(0deg)} }

                @keyframes slideFromLeft {
                    from { opacity:0; transform:translateX(-60px) scale(0.97); }
                    to   { opacity:1; transform:translateX(0) scale(1); }
                }
                @keyframes slideFromRight {
                    from { opacity:0; transform:translateX(60px) scale(0.97); }
                    to   { opacity:1; transform:translateX(0) scale(1); }
                }
                @keyframes fadeUp {
                    from { opacity:0; transform:translateY(20px); }
                    to   { opacity:1; transform:translateY(0); }
                }
                @keyframes idleIn {
                    from { opacity:0; transform:scale(0.94) translateY(16px); }
                    to   { opacity:1; transform:scale(1) translateY(0); }
                }

                .slide-left  { animation: slideFromLeft  0.45s cubic-bezier(0.22,1,0.36,1) both; }
                .slide-right { animation: slideFromRight 0.45s cubic-bezier(0.22,1,0.36,1) both; }
                .idle-in     { animation: idleIn 0.6s cubic-bezier(0.22,1,0.36,1) both; }

                .input-field {
                    width:100%;
                    background:rgba(255,255,255,0.06);
                    border:1.5px solid rgba(255,255,255,0.11);
                    border-radius:10px;
                    padding:11px 12px 11px 40px;
                    color:#fff;
                    font-size:13px;
                    font-family:'Poppins',sans-serif;
                    transition:all 0.3s;
                    outline:none;
                }
                .input-field::placeholder { color:rgba(255,255,255,0.28); }
                .input-field:focus {
                    border-color:#2563A8;
                    background:rgba(37,99,168,0.13);
                    box-shadow:0 0 0 3px rgba(37,99,168,0.18);
                }

                .fw { position:relative; }
                .fi {
                    position:absolute; left:12px; top:50%; transform:translateY(-50%);
                    color:rgba(255,255,255,0.28); display:flex;
                    pointer-events:none; transition:color 0.3s; z-index:1;
                }
                .fw:focus-within .fi { color:#60a5fa; }
                .eye-btn {
                    position:absolute; right:12px; top:50%; transform:translateY(-50%);
                    background:none; border:none; color:rgba(255,255,255,0.28);
                    cursor:pointer; display:flex; padding:0; transition:color 0.3s;
                }
                .eye-btn:hover { color:#60a5fa; }

                .tab-btn {
                    flex:1; padding:13px 10px;
                    border-radius:12px; border:none;
                    font-family:'Poppins',sans-serif;
                    font-size:14px; font-weight:700;
                    cursor:pointer; display:flex; align-items:center;
                    justify-content:center; gap:8px;
                    transition:all 0.35s cubic-bezier(0.22,1,0.36,1);
                }
                .tab-btn.active {
                    background:linear-gradient(135deg,#2563A8,#1d4ed8);
                    color:#fff;
                    box-shadow:0 6px 24px rgba(37,99,168,0.45);
                    transform:scale(1.03);
                }
                .tab-btn.inactive {
                    background:rgba(255,255,255,0.06);
                    color:rgba(255,255,255,0.45);
                    border:1.5px solid rgba(255,255,255,0.1);
                }
                .tab-btn.inactive:hover {
                    background:rgba(255,255,255,0.1);
                    color:rgba(255,255,255,0.75);
                    transform:scale(1.01);
                }

                .btn-submit {
                    width:100%; border:none; border-radius:11px;
                    padding:13px; font-size:14px; font-weight:700;
                    font-family:'Poppins',sans-serif; cursor:pointer;
                    display:flex; align-items:center; justify-content:center; gap:9px;
                    background:linear-gradient(135deg,#2563A8,#1d4ed8);
                    color:#fff; box-shadow:0 8px 28px rgba(37,99,168,0.4);
                    transition:all 0.3s;
                }
                .btn-submit:hover:not(:disabled) {
                    transform:translateY(-2px);
                    box-shadow:0 12px 36px rgba(37,99,168,0.55);
                }
                .btn-submit:disabled { opacity:0.65; cursor:not-allowed; }

                .label-field {
                    color:rgba(255,255,255,0.4);
                    font-size:10px; font-weight:600;
                    letter-spacing:0.8px; text-transform:uppercase;
                    display:block; margin-bottom:5px;
                }
                .genero-btn {
                    flex:1; padding:10px 8px;
                    border-radius:9px; font-family:'Poppins',sans-serif;
                    font-size:12px; font-weight:600; cursor:pointer;
                    display:flex; align-items:center; justify-content:center; gap:6px;
                    transition:all 0.25s;
                }
                .link-text {
                    color:#60a5fa; cursor:pointer; font-weight:700; transition:color 0.2s;
                }
                .link-text:hover { color:#93c5fd; }
            `}</style>

            {/* BG circles */}
            <div style={{ position:'fixed', top:'-8%', left:'-8%', width:480, height:480, borderRadius:'50%', border:'1px solid rgba(255,255,255,0.04)', animation:'spin-slow 28s linear infinite', pointerEvents:'none' }} />
            <div style={{ position:'fixed', top:'8%', left:'8%', width:260, height:260, borderRadius:'50%', border:'1px solid rgba(37,99,168,0.1)', animation:'spin-r 18s linear infinite', pointerEvents:'none' }} />
            <div style={{ position:'fixed', bottom:'-6%', right:'-6%', width:400, height:400, borderRadius:'50%', border:'1px solid rgba(255,255,255,0.04)', animation:'spin-slow 22s linear infinite', pointerEvents:'none' }} />
            <div style={{ position:'fixed', bottom:'18%', right:'9%', width:160, height:160, borderRadius:'50%', background:'radial-gradient(circle,rgba(37,99,168,0.1),transparent)', animation:'float 6s ease-in-out infinite', pointerEvents:'none' }} />

            {/* LOGO */}
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:28, animation:'fadeUp 0.6s ease both' }}>
                <div style={{ background:'linear-gradient(135deg,#1A3C6E,#2563A8)', borderRadius:12, padding:'8px 10px', display:'flex', animation:'pulse-ring 2.5s infinite' }}>
                    <Heart size={20} color="#fff" />
                </div>
                <div>
                    <div style={{ fontSize:20, fontWeight:900, color:'#fff', letterSpacing:-0.5 }}>MedPont</div>
                    <div style={{ fontSize:9, color:'rgba(255,255,255,0.4)', fontWeight:600, letterSpacing:1.2, marginTop:-2 }}>HOSPITAL DA PONTA-GÊA</div>
                </div>
            </div>

            {/* CARD */}
            <div style={{
                width:'100%', maxWidth: modo === 'cadastro' ? 580 : 400,
                background:'rgba(255,255,255,0.05)',
                backdropFilter:'blur(28px)',
                border:'1px solid rgba(255,255,255,0.11)',
                borderRadius:24,
                padding:'32px 32px 28px',
                boxShadow:'0 32px 80px rgba(0,0,0,0.45)',
                position:'relative', zIndex:1,
                transition:'max-width 0.45s cubic-bezier(0.22,1,0.36,1)',
            }}>

                {/* TABS */}
                <div style={{ display:'flex', gap:10, marginBottom:28 }}>
                    <button
                        className={`tab-btn ${modo === 'login' || modo === 'idle' ? 'active' : 'inactive'}`}
                        onClick={() => openModo('login')}
                    >
                        <LogIn size={16} /> Entrar
                    </button>
                    <button
                        className={`tab-btn ${modo === 'cadastro' ? 'active' : 'inactive'}`}
                        onClick={() => openModo('cadastro')}
                    >
                        <UserPlus size={16} /> Criar Conta
                    </button>
                </div>

                {/* ── IDLE (nenhum selecionado ainda) ── */}
                {modo === 'idle' && (
                    <div className="idle-in" style={{ textAlign:'center', padding:'16px 0 8px' }}>
                        <div style={{ display:'inline-flex', alignItems:'center', gap:8, background:'rgba(37,99,168,0.18)', border:'1px solid rgba(37,99,168,0.35)', borderRadius:100, padding:'5px 14px', marginBottom:16 }}>
                            <div style={{ width:6, height:6, borderRadius:'50%', background:'#4ade80', animation:'pulse-ring 1.5s infinite' }} />
                            <span style={{ color:'#93c5fd', fontSize:11, fontWeight:700, letterSpacing:2 }}>PORTAL DO PACIENTE</span>
                        </div>
                        <p style={{ color:'rgba(255,255,255,0.35)', fontSize:13, lineHeight:1.7 }}>
                            Seleccione uma opção acima para continuar
                        </p>
                        <div style={{ display:'flex', flexDirection:'column', gap:10, marginTop:24 }}>
                            {[
                                { icon:<Shield size={15} color="#60a5fa"/>, c:'#60a5fa', t:'Dados 100% Seguros' },
                                { icon:<Activity size={15} color="#4ade80"/>, c:'#4ade80', t:'Acesso em Tempo Real' },
                                { icon:<CheckCircle size={15} color="#fbbf24"/>, c:'#fbbf24', t:'Sistema Integrado MedPont' },
                            ].map((f,i) => (
                                <div key={i} style={{ display:'flex', alignItems:'center', gap:12, background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:10, padding:'11px 14px' }}>
                                    <div style={{ background:`${f.c}15`, border:`1px solid ${f.c}25`, borderRadius:8, padding:7, display:'flex' }}>{f.icon}</div>
                                    <span style={{ color:'rgba(255,255,255,0.5)', fontSize:12, fontWeight:500 }}>{f.t}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* ── LOGIN ── */}
                {modo === 'login' && visible && (
                    <div className="slide-right">
                        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                            <div>
                                <label className="label-field">Email *</label>
                                <div className="fw">
                                    <div className="fi"><Mail size={15}/></div>
                                    <input className="input-field" type="email" placeholder="o.seu@email.com"
                                        value={email} onChange={e=>setEmail(e.target.value)}
                                        onKeyDown={e=>e.key==='Enter'&&handleLogin()} />
                                </div>
                            </div>
                            <div>
                                <label className="label-field">Senha *</label>
                                <div className="fw">
                                    <div className="fi"><Lock size={15}/></div>
                                    <input className="input-field" type={showSenha?'text':'password'} placeholder="A sua senha"
                                        value={senha} onChange={e=>setSenha(e.target.value)}
                                        onKeyDown={e=>e.key==='Enter'&&handleLogin()}
                                        style={{ paddingRight:40 }} />
                                    <button className="eye-btn" onClick={()=>setShowSenha(!showSenha)} tabIndex={-1}>
                                        {showSenha?<EyeOff size={15}/>:<Eye size={15}/>}
                                    </button>
                                </div>
                            </div>
                        </div>
                        <button className="btn-submit" style={{ marginTop:20 }} onClick={handleLogin} disabled={loadingLogin}>
                            {loadingLogin ? 'A entrar...' : <><LogIn size={15}/> Entrar no Portal <ArrowRight size={15}/></>}
                        </button>
                        <p style={{ textAlign:'center', marginTop:16, fontSize:12, color:'rgba(255,255,255,0.35)' }}>
                            Não tem conta?{' '}
                            <span className="link-text" onClick={()=>openModo('cadastro')}>Criar agora</span>
                        </p>
                    </div>
                )}

                {/* ── CADASTRO ── */}
                {modo === 'cadastro' && visible && (
                    <div className="slide-left">
                        {/* Género */}
                        <div style={{ marginBottom:14 }}>
                            <label className="label-field">Género *</label>
                            <div style={{ display:'flex', gap:8 }}>
                                {['Masculino','Feminino'].map(g=>(
                                    <button key={g} className="genero-btn"
                                        onClick={()=>setForm({...form,genero:g})}
                                        style={{
                                            border: form.genero===g ? '1.5px solid #2563A8' : '1.5px solid rgba(255,255,255,0.1)',
                                            background: form.genero===g ? 'rgba(37,99,168,0.22)' : 'rgba(255,255,255,0.04)',
                                            color: form.genero===g ? '#60a5fa' : 'rgba(255,255,255,0.4)',
                                        }}>
                                        <Users size={13}/>{g}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Grid campos */}
                        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:16 }}>
                            {camposCad.map((c,i)=>(
                                <div key={c.key} className="fw" style={{ gridColumn:`span ${c.span}` }}>
                                    <label className="label-field">{c.label}{c.required?' *':''}</label>
                                    <div className="fi">{c.icon}</div>
                                    {c.type === 'select' ? (
                                        <select
                                            className="input-field"
                                            value={form[c.key]}
                                            onChange={e=>setForm({...form,[c.key]:e.target.value})}
                                        >
                                            <option value="">Seleccione o distrito</option>
                                            {DISTRITOS_SOFALA.map((prov) => (
                                                <option key={prov} value={prov}>{prov}</option>
                                            ))}
                                        </select>
                                    ) : (
                                        <input
                                            className="input-field"
                                            type={c.type}
                                            placeholder={c.type==='date'?'':c.label}
                                            value={form[c.key]}
                                            onChange={e=>setForm({...form,[c.key]:e.target.value})}
                                            style={c.eye?{paddingRight:40}:{}}
                                        />
                                    )}
                                    {c.eye && (
                                        <button className="eye-btn" onClick={()=>setShowSenhaCad(!showSenhaCad)} tabIndex={-1}>
                                            {showSenhaCad?<EyeOff size={14}/>:<Eye size={14}/>}
                                        </button>
                                    )}
                                    {(c.key === 'alergias' || c.key === 'historico_clinico') && (
                                        <button
                                            type="button"
                                            onClick={() => marcarNenhuma(c.key)}
                                            style={{
                                                marginTop: 6,
                                                border: '1px solid rgba(96,165,250,0.35)',
                                                background: String(form[c.key] || '').trim().toLowerCase() === 'nenhuma'
                                                    ? 'rgba(37,99,168,0.25)'
                                                    : 'rgba(255,255,255,0.05)',
                                                color: '#93c5fd',
                                                borderRadius: 8,
                                                padding: '6px 10px',
                                                fontSize: 11,
                                                fontWeight: 700,
                                                cursor: 'pointer'
                                            }}
                                        >
                                            Marcar como Nenhuma
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>

                        <button className="btn-submit" onClick={handleCadastro} disabled={loadingCad}>
                            {loadingCad ? 'A criar conta...' : <><UserPlus size={15}/> Criar Conta <ArrowRight size={15}/></>}
                        </button>
                        <p style={{ textAlign:'center', marginTop:14, fontSize:12, color:'rgba(255,255,255,0.35)' }}>
                            Já tem conta?{' '}
                            <span className="link-text" onClick={()=>openModo('login')}>Fazer login</span>
                        </p>
                    </div>
                )}

                {/* Footer */}
                <div style={{ marginTop:24, paddingTop:18, borderTop:'1px solid rgba(255,255,255,0.07)', display:'flex', alignItems:'center', justifyContent:'center', gap:7 }}>
                    <Shield size={11} color="rgba(255,255,255,0.2)"/>
                    <span style={{ color:'rgba(255,255,255,0.2)', fontSize:10 }}>Dados protegidos — Hospital da Ponta-Gêa</span>
                </div>
            </div>

            {/* Back */}
            <button
                onClick={()=>navigate('/')}
                style={{ marginTop:20, background:'none', border:'none', color:'rgba(255,255,255,0.3)', fontSize:12, cursor:'pointer', fontFamily:'Poppins,sans-serif', display:'flex', alignItems:'center', gap:5, transition:'color 0.2s' }}
                onMouseEnter={e=>e.currentTarget.style.color='rgba(255,255,255,0.65)'}
                onMouseLeave={e=>e.currentTarget.style.color='rgba(255,255,255,0.3)'}
            >
                ← Voltar ao início
            </button>
        </div>
    );
}