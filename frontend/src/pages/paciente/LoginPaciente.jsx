import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { Heart, Mail, Lock, ArrowRight, ChevronLeft, Shield, AlertCircle, Eye, EyeOff } from 'lucide-react';

export default function LoginPaciente() {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [erro, setErro] = useState('');
    const [loading, setLoading] = useState(false);
    const [showSenha, setShowSenha] = useState(false);

    const handleLogin = async () => {
        if (!email || !senha) { setErro('Preencha o email e a senha.'); return; }
        setLoading(true);
        setErro('');
        try {
            const res = await api.post('/pacientes/login', { email, senha });
            localStorage.setItem('token_paciente', res.data.token);
            localStorage.setItem('paciente', JSON.stringify(res.data.paciente));
            navigate('/paciente/portal');
        } catch (err) {
            setErro('Email ou senha incorrectos.');
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e) => { if (e.key === 'Enter') handleLogin(); };

    return (
        <div style={{
            minHeight: '100vh',
            fontFamily: "'Poppins', system-ui, sans-serif",
            background: 'linear-gradient(135deg, #060f1e 0%, #0f2447 50%, #1A3C6E 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            position: 'relative',
        }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800;900&display=swap');
                * { box-sizing: border-box; margin: 0; padding: 0; }

                @keyframes float {
                    0%, 100% { transform: translateY(0px); }
                    50% { transform: translateY(-14px); }
                }
                @keyframes pulse-ring {
                    0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(37,99,168,0.5); }
                    70% { transform: scale(1); box-shadow: 0 0 0 16px rgba(37,99,168,0); }
                    100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(37,99,168,0); }
                }
                @keyframes shimmer {
                    0% { background-position: -200% center; }
                    100% { background-position: 200% center; }
                }
                @keyframes fadeInUp {
                    from { opacity: 0; transform: translateY(24px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes spin-slow {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes spin-slow-r {
                    from { transform: rotate(360deg); }
                    to { transform: rotate(0deg); }
                }

                .input-field {
                    width: 100%;
                    background: rgba(255,255,255,0.06);
                    border: 1.5px solid rgba(255,255,255,0.12);
                    border-radius: 12px;
                    padding: 14px 14px 14px 46px;
                    color: #fff;
                    font-size: 14px;
                    font-family: 'Poppins', sans-serif;
                    font-weight: 400;
                    transition: all 0.3s ease;
                    outline: none;
                }
                .input-field::placeholder { color: rgba(255,255,255,0.3); }
                .input-field:focus {
                    border-color: #2563A8;
                    background: rgba(37,99,168,0.12);
                    box-shadow: 0 0 0 3px rgba(37,99,168,0.2);
                }

                .field-wrapper { position: relative; }
                .field-icon {
                    position: absolute;
                    left: 14px;
                    top: 50%;
                    transform: translateY(-50%);
                    color: rgba(255,255,255,0.3);
                    display: flex;
                    transition: color 0.3s;
                    pointer-events: none;
                    z-index: 1;
                }
                .field-wrapper:focus-within .field-icon { color: #60a5fa; }

                .eye-btn {
                    position: absolute;
                    right: 14px;
                    top: 50%;
                    transform: translateY(-50%);
                    background: none;
                    border: none;
                    color: rgba(255,255,255,0.3);
                    cursor: pointer;
                    display: flex;
                    padding: 0;
                    transition: color 0.3s;
                }
                .eye-btn:hover { color: #60a5fa; }

                .btn-entrar {
                    width: 100%;
                    background: linear-gradient(135deg, #2563A8, #1d4ed8);
                    color: #fff;
                    border: none;
                    border-radius: 12px;
                    padding: 15px;
                    font-size: 15px;
                    font-weight: 700;
                    font-family: 'Poppins', sans-serif;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 10px;
                    box-shadow: 0 8px 32px rgba(37,99,168,0.45);
                    transition: all 0.3s ease;
                }
                .btn-entrar:hover:not(:disabled) {
                    transform: translateY(-2px);
                    box-shadow: 0 14px 40px rgba(37,99,168,0.6);
                }
                .btn-entrar:disabled { opacity: 0.7; cursor: not-allowed; }

                .voltar-btn {
                    background: rgba(255,255,255,0.08);
                    border: 1px solid rgba(255,255,255,0.15);
                    color: rgba(255,255,255,0.8);
                    border-radius: 10px;
                    padding: 8px 16px;
                    font-size: 13px;
                    font-family: 'Poppins', sans-serif;
                    font-weight: 500;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    transition: all 0.3s;
                    backdrop-filter: blur(10px);
                    margin-bottom: 32px;
                }
                .voltar-btn:hover {
                    background: rgba(255,255,255,0.15);
                    color: #fff;
                    transform: translateX(-3px);
                }
            `}</style>

            {/* Background decorative circles */}
            <div style={{ position: 'fixed', top: '-10%', left: '-10%', width: 500, height: 500, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.04)', animation: 'spin-slow 25s linear infinite', pointerEvents: 'none' }} />
            <div style={{ position: 'fixed', top: '5%', left: '5%', width: 300, height: 300, borderRadius: '50%', border: '1px solid rgba(37,99,168,0.12)', animation: 'spin-slow-r 18s linear infinite', pointerEvents: 'none' }} />
            <div style={{ position: 'fixed', bottom: '-8%', right: '-8%', width: 420, height: 420, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.04)', animation: 'spin-slow 20s linear infinite', pointerEvents: 'none' }} />
            <div style={{ position: 'fixed', bottom: '15%', right: '10%', width: 180, height: 180, borderRadius: '50%', background: 'radial-gradient(circle, rgba(37,99,168,0.12), transparent)', animation: 'float 5s ease-in-out infinite', pointerEvents: 'none' }} />
            <div style={{ position: 'fixed', top: '20%', right: '5%', width: 120, height: 120, borderRadius: '50%', background: 'radial-gradient(circle, rgba(37,99,168,0.08), transparent)', animation: 'float 7s ease-in-out infinite', pointerEvents: 'none' }} />

            {/* Card */}
            <div style={{
                width: '100%',
                maxWidth: 420,
                background: 'rgba(255,255,255,0.05)',
                backdropFilter: 'blur(24px)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 28,
                padding: '44px 40px',
                boxShadow: '0 32px 80px rgba(0,0,0,0.4)',
                animation: 'fadeInUp 0.8s ease both',
                position: 'relative',
                zIndex: 1,
            }}>
                <button className="voltar-btn" onClick={() => navigate('/')}>
                    <ChevronLeft size={15} /> Voltar ao início
                </button>

                {/* Logo + header */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 36, animation: 'fadeInUp 0.7s ease 0.1s both' }}>
                    <div style={{
                        background: 'linear-gradient(135deg, #1A3C6E, #2563A8)',
                        borderRadius: 18, padding: '16px 18px', display: 'flex',
                        marginBottom: 20,
                        animation: 'pulse-ring 2.5s infinite',
                        boxShadow: '0 8px 32px rgba(37,99,168,0.4)',
                    }}>
                        <Heart size={28} color="#fff" />
                    </div>

                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(37,99,168,0.2)', border: '1px solid rgba(37,99,168,0.4)', borderRadius: 100, padding: '5px 14px', marginBottom: 14 }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80', animation: 'pulse-ring 1.5s infinite' }} />
                        <span style={{ color: '#93c5fd', fontSize: 11, fontWeight: 700, letterSpacing: 2 }}>PORTAL DO PACIENTE</span>
                    </div>

                    <h2 style={{ color: '#fff', fontSize: 26, fontWeight: 800, margin: 0, textAlign: 'center', lineHeight: 1.2 }}>
                        Bem-vindo de volta
                    </h2>
                    <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13, marginTop: 8, textAlign: 'center' }}>
                        Hospital da Ponta-Gêa — MedPont
                    </p>
                </div>

                {/* Erro */}
                {erro && (
                    <div style={{
                        padding: '12px 16px',
                        borderRadius: 12,
                        marginBottom: 20,
                        fontSize: 13,
                        fontWeight: 500,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        background: 'rgba(239,68,68,0.12)',
                        border: '1px solid rgba(239,68,68,0.3)',
                        color: '#f87171',
                        animation: 'fadeInUp 0.4s ease both',
                    }}>
                        <AlertCircle size={16} />
                        {erro}
                    </div>
                )}

                {/* Campos */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
                    {/* Email */}
                    <div style={{ animation: 'fadeInUp 0.6s ease 0.2s both' }}>
                        <label style={{ color: 'rgba(255,255,255,0.45)', fontSize: 11, fontWeight: 600, letterSpacing: 0.8, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
                            Email *
                        </label>
                        <div className="field-wrapper">
                            <div className="field-icon"><Mail size={16} /></div>
                            <input
                                className="input-field"
                                type="email"
                                placeholder="o.seu@email.com"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                onKeyDown={handleKeyDown}
                            />
                        </div>
                    </div>

                    {/* Senha */}
                    <div style={{ animation: 'fadeInUp 0.6s ease 0.3s both' }}>
                        <label style={{ color: 'rgba(255,255,255,0.45)', fontSize: 11, fontWeight: 600, letterSpacing: 0.8, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
                            Senha *
                        </label>
                        <div className="field-wrapper">
                            <div className="field-icon"><Lock size={16} /></div>
                            <input
                                className="input-field"
                                type={showSenha ? 'text' : 'password'}
                                placeholder="A sua senha"
                                value={senha}
                                onChange={e => setSenha(e.target.value)}
                                onKeyDown={handleKeyDown}
                                style={{ paddingRight: 44 }}
                            />
                            <button className="eye-btn" onClick={() => setShowSenha(!showSenha)} tabIndex={-1}>
                                {showSenha ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Botão */}
                <div style={{ animation: 'fadeInUp 0.6s ease 0.4s both' }}>
                    <button className="btn-entrar" onClick={handleLogin} disabled={loading}>
                        {loading ? 'A entrar...' : <><Heart size={16} /> Entrar no Portal <ArrowRight size={16} /></>}
                    </button>
                </div>

                {/* Link cadastro */}
                <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'rgba(255,255,255,0.4)', animation: 'fadeInUp 0.6s ease 0.5s both' }}>
                    Ainda não tem conta?{' '}
                    <span
                        onClick={() => navigate('/paciente/cadastro')}
                        style={{ color: '#60a5fa', cursor: 'pointer', fontWeight: 700, transition: 'color 0.2s' }}
                        onMouseEnter={e => e.target.style.color = '#93c5fd'}
                        onMouseLeave={e => e.target.style.color = '#60a5fa'}
                    >
                        Cadastrar-me
                    </span>
                </p>

                {/* Footer */}
                <div style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <Shield size={12} color="rgba(255,255,255,0.25)" />
                    <span style={{ color: 'rgba(255,255,255,0.22)', fontSize: 11 }}>Dados protegidos — Hospital da Ponta-Gêa</span>
                </div>
            </div>
        </div>
    );
}