import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import {
    Heart, Mail, Lock, ArrowRight, Shield,
    Eye, EyeOff, Stethoscope, User, ChevronRight
} from 'lucide-react';

export default function Login() {
    const navigate = useNavigate();
    const toast = useToast();
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [loading, setLoading] = useState(false);
    const [showSenha, setShowSenha] = useState(false);

    const handleLogin = async () => {
        if (!email || !senha) {
            toast.warning('Preencha o email e a senha.');
            return;
        }
        setLoading(true);
        try {
            const res = await api.post('/auth/login', { email, senha });
            localStorage.setItem('token', res.data.token);
            localStorage.setItem('usuario', JSON.stringify(res.data.usuario));
            toast.success('Sessão iniciada. Bem-vindo ao MedPont.');
            navigate('/dashboard');
        } catch {
            toast.error('Email ou senha incorrectos.');
        } finally { setLoading(false); }
    };

    return (
        <div style={{
            minHeight: '100vh',
            fontFamily: "'Poppins', system-ui, sans-serif",
            background: 'linear-gradient(135deg, #060f1e 0%, #0f2447 55%, #1A3C6E 100%)',
            display: 'flex',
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
                @keyframes spin-slow { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
                @keyframes spin-r    { from{transform:rotate(360deg)} to{transform:rotate(0deg)} }
                @keyframes fadeInUp  {
                    from{opacity:0;transform:translateY(24px)}
                    to{opacity:1;transform:translateY(0)}
                }
                @keyframes shimmer {
                    0%{background-position:-200% center}
                    100%{background-position:200% center}
                }

                .input-field {
                    width:100%;
                    background:rgba(255,255,255,0.06);
                    border:1.5px solid rgba(255,255,255,0.11);
                    border-radius:11px;
                    padding:13px 13px 13px 44px;
                    color:#fff;
                    font-size:14px;
                    font-family:'Poppins',sans-serif;
                    transition:all 0.3s;
                    outline:none;
                }
                .input-field::placeholder { color:rgba(255,255,255,0.28); }
                .input-field:focus {
                    border-color:#2563A8;
                    background:rgba(37,99,168,0.13);
                    box-shadow:0 0 0 3px rgba(37,99,168,0.2);
                }

                .fw { position:relative; }
                .fi {
                    position:absolute; left:13px; top:50%; transform:translateY(-50%);
                    color:rgba(255,255,255,0.28); display:flex;
                    pointer-events:none; transition:color 0.3s; z-index:1;
                }
                .fw:focus-within .fi { color:#60a5fa; }
                .eye-btn {
                    position:absolute; right:13px; top:50%; transform:translateY(-50%);
                    background:none; border:none; color:rgba(255,255,255,0.28);
                    cursor:pointer; display:flex; padding:0; transition:color 0.3s;
                }
                .eye-btn:hover { color:#60a5fa; }

                .btn-medico {
                    width:100%; border:none; border-radius:12px;
                    padding:14px; font-size:15px; font-weight:700;
                    font-family:'Poppins',sans-serif; cursor:pointer;
                    display:flex; align-items:center; justify-content:center; gap:9px;
                    background:linear-gradient(135deg,#1A3C6E,#2563A8);
                    color:#fff; box-shadow:0 8px 28px rgba(26,60,110,0.45);
                    transition:all 0.3s;
                }
                .btn-medico:hover:not(:disabled) {
                    transform:translateY(-2px);
                    box-shadow:0 14px 36px rgba(26,60,110,0.6);
                }
                .btn-medico:disabled { opacity:0.65; cursor:not-allowed; }

                .label-field {
                    color:rgba(255,255,255,0.4);
                    font-size:10px; font-weight:600;
                    letter-spacing:0.8px; text-transform:uppercase;
                    display:block; margin-bottom:6px;
                }

                .paciente-card {
                    width:100%; border:1.5px solid rgba(255,255,255,0.1);
                    border-radius:14px; padding:16px 20px;
                    background:rgba(255,255,255,0.04);
                    display:flex; align-items:center; gap:14px;
                    cursor:pointer; transition:all 0.3s;
                    font-family:'Poppins',sans-serif; text-align:left;
                }
                .paciente-card:hover {
                    background:rgba(255,255,255,0.09);
                    border-color:rgba(255,255,255,0.22);
                    transform:translateY(-2px);
                    box-shadow:0 8px 28px rgba(0,0,0,0.2);
                }
                .voltar-btn {
                    margin-top:18px; background:none; border:none;
                    color:rgba(255,255,255,0.3); font-size:12px; cursor:pointer;
                    font-family:'Poppins',sans-serif; display:flex;
                    align-items:center; gap:5px; width:100%;
                    justify-content:center; transition:color 0.2s;
                }
                .voltar-btn:hover { color:rgba(255,255,255,0.65); }
            `}</style>

            {/* BG circles */}
            <div style={{ position:'fixed', top:'-8%', left:'-8%', width:480, height:480, borderRadius:'50%', border:'1px solid rgba(255,255,255,0.04)', animation:'spin-slow 28s linear infinite', pointerEvents:'none' }} />
            <div style={{ position:'fixed', top:'8%', left:'8%', width:260, height:260, borderRadius:'50%', border:'1px solid rgba(37,99,168,0.1)', animation:'spin-r 18s linear infinite', pointerEvents:'none' }} />
            <div style={{ position:'fixed', bottom:'-6%', right:'-6%', width:400, height:400, borderRadius:'50%', border:'1px solid rgba(255,255,255,0.04)', animation:'spin-slow 22s linear infinite', pointerEvents:'none' }} />
            <div style={{ position:'fixed', bottom:'15%', right:'9%', width:160, height:160, borderRadius:'50%', background:'radial-gradient(circle,rgba(37,99,168,0.1),transparent)', animation:'float 6s ease-in-out infinite', pointerEvents:'none' }} />

            <div style={{ width:'100%', maxWidth:400, position:'relative', zIndex:1 }}>

                {/* Logo */}
                <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:10, marginBottom:32, animation:'fadeInUp 0.6s ease both' }}>
                    <div style={{ background:'linear-gradient(135deg,#1A3C6E,#2563A8)', borderRadius:14, padding:'10px 12px', display:'flex', animation:'pulse-ring 2.5s infinite', boxShadow:'0 8px 28px rgba(37,99,168,0.4)' }}>
                        <Heart size={22} color="#fff" />
                    </div>
                    <div>
                        <div style={{ fontSize:22, fontWeight:900, color:'#fff', letterSpacing:-0.5 }}>MedPont</div>
                        <div style={{ fontSize:9, color:'rgba(255,255,255,0.38)', fontWeight:600, letterSpacing:1.2, marginTop:-2 }}>HOSPITAL DA PONTA-GÊA</div>
                    </div>
                </div>

                {/* Card */}
                <div style={{
                    background:'rgba(255,255,255,0.05)',
                    backdropFilter:'blur(28px)',
                    border:'1px solid rgba(255,255,255,0.11)',
                    borderRadius:24,
                    padding:'36px 32px 28px',
                    boxShadow:'0 32px 80px rgba(0,0,0,0.45)',
                    animation:'fadeInUp 0.7s ease 0.1s both',
                }}>

                    {/* Header */}
                    <div style={{ marginBottom:28 }}>
                        <div style={{ display:'inline-flex', alignItems:'center', gap:8, background:'rgba(37,99,168,0.18)', border:'1px solid rgba(37,99,168,0.35)', borderRadius:100, padding:'5px 14px', marginBottom:14 }}>
                            <div style={{ width:6, height:6, borderRadius:'50%', background:'#4ade80', animation:'pulse-ring 1.5s infinite' }} />
                            <span style={{ color:'#93c5fd', fontSize:11, fontWeight:700, letterSpacing:2 }}>ACESSO CLÍNICO</span>
                        </div>
                        <h2 style={{ color:'#fff', fontSize:22, fontWeight:800, margin:0, lineHeight:1.3 }}>
                            Área de{' '}
                            <span style={{
                                background:'linear-gradient(135deg,#60a5fa,#93c5fd,#60a5fa)',
                                backgroundSize:'200% auto',
                                WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent',
                                animation:'shimmer 3s linear infinite',
                            }}>Médicos</span>
                        </h2>
                        <p style={{ color:'rgba(255,255,255,0.35)', fontSize:13, marginTop:6 }}>
                            Aceda ao sistema clínico com as suas credenciais
                        </p>
                    </div>

                    {/* Campos */}
                    <div style={{ display:'flex', flexDirection:'column', gap:13, marginBottom:20 }}>
                        <div style={{ animation:'fadeInUp 0.6s ease 0.2s both' }}>
                            <label className="label-field">Email</label>
                            <div className="fw">
                                <div className="fi"><Mail size={16} /></div>
                                <input className="input-field" type="email" placeholder="o.seu@hospital.mz"
                                    value={email} onChange={e => setEmail(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleLogin()} />
                            </div>
                        </div>
                        <div style={{ animation:'fadeInUp 0.6s ease 0.3s both' }}>
                            <label className="label-field">Senha</label>
                            <div className="fw">
                                <div className="fi"><Lock size={16} /></div>
                                <input className="input-field" type={showSenha ? 'text' : 'password'} placeholder="A sua senha"
                                    value={senha} onChange={e => setSenha(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleLogin()}
                                    style={{ paddingRight: 42 }} />
                                <button className="eye-btn" onClick={() => setShowSenha(!showSenha)} tabIndex={-1}>
                                    {showSenha ? <EyeOff size={15} /> : <Eye size={15} />}
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Botão médico */}
                    <div style={{ animation:'fadeInUp 0.6s ease 0.4s both', marginBottom:20 }}>
                        <button className="btn-medico" onClick={handleLogin} disabled={loading}>
                            {loading ? 'A entrar...' : <><Stethoscope size={16} /> Entrar como Médico <ArrowRight size={16} /></>}
                        </button>
                    </div>

                    {/* Divider */}
                    <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:18, animation:'fadeInUp 0.6s ease 0.5s both' }}>
                        <div style={{ flex:1, height:1, background:'rgba(255,255,255,0.08)' }} />
                        <span style={{ color:'rgba(255,255,255,0.25)', fontSize:11, fontWeight:600, letterSpacing:1 }}>OU</span>
                        <div style={{ flex:1, height:1, background:'rgba(255,255,255,0.08)' }} />
                    </div>

                    {/* Card paciente */}
                    <div style={{ animation:'fadeInUp 0.6s ease 0.6s both' }}>
                        <button className="paciente-card" onClick={() => navigate('/paciente/login')}>
                            <div style={{ background:'rgba(96,165,250,0.1)', border:'1px solid rgba(96,165,250,0.18)', borderRadius:10, padding:10, display:'flex', flexShrink:0 }}>
                                <User size={20} color="#60a5fa" />
                            </div>
                            <div style={{ flex:1 }}>
                                <div style={{ color:'#fff', fontWeight:700, fontSize:14 }}>Sou Paciente</div>
                                <div style={{ color:'rgba(255,255,255,0.35)', fontSize:12, marginTop:2 }}>Aceder ao portal do paciente</div>
                            </div>
                            <ChevronRight size={16} color="rgba(255,255,255,0.22)" />
                        </button>
                    </div>

                    {/* Footer */}
                    <div style={{ marginTop:24, paddingTop:18, borderTop:'1px solid rgba(255,255,255,0.07)', display:'flex', alignItems:'center', justifyContent:'center', gap:7 }}>
                        <Shield size={11} color="rgba(255,255,255,0.2)" />
                        <span style={{ color:'rgba(255,255,255,0.2)', fontSize:10 }}>Dados protegidos — Hospital da Ponta-Gêa</span>
                    </div>
                </div>

                {/* Voltar */}
                <button className="voltar-btn" onClick={() => navigate('/')}>
                    ← Voltar ao início
                </button>
            </div>
        </div>
    );
}