import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { Heart, User, Calendar, Users, Phone, MapPin, AlertCircle, Mail, Lock, ArrowRight, ChevronLeft, Shield, CheckCircle, Activity } from 'lucide-react';

export default function CadastroPaciente() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        nome: '', data_nascimento: '', genero: '',
        contacto: '', endereco: '', alergias: '',
        email: '', senha: ''
    });
    const [mensagem, setMensagem] = useState({ texto: '', tipo: '' });
    const [focusedField, setFocusedField] = useState('');
    const [loading, setLoading] = useState(false);

    const marcarNenhuma = (campo) => {
        setForm((prev) => ({ ...prev, [campo]: 'Nenhuma' }));
    };

    const handleSubmit = async () => {
        if (!form.nome || !form.data_nascimento || !form.genero || !form.email || !form.senha) {
            setMensagem({ texto: 'Preencha todos os campos obrigatórios.', tipo: 'erro' });
            return;
        }
        setLoading(true);
        try {
            await api.post('/pacientes/cadastro', form);
            setMensagem({ texto: 'Cadastro realizado com sucesso! Pode fazer login.', tipo: 'sucesso' });
            setTimeout(() => navigate('/paciente/login'), 2000);
        } catch (err) {
            setMensagem({ texto: err.response?.data?.mensagem || 'Erro ao cadastrar.', tipo: 'erro' });
        } finally {
            setLoading(false);
        }
    };

    const campos = [
        { key: 'nome', label: 'Nome completo', placeholder: 'Nome completo *', icon: <User size={16} />, type: 'text', required: true },
        { key: 'data_nascimento', label: 'Data de Nascimento', placeholder: 'Data de Nascimento *', icon: <Calendar size={16} />, type: 'date', required: true },
        { key: 'contacto', label: 'Contacto', placeholder: 'Contacto', icon: <Phone size={16} />, type: 'text' },
        { key: 'endereco', label: 'Endereço', placeholder: 'Endereço', icon: <MapPin size={16} />, type: 'text' },
        { key: 'alergias', label: 'Alergias conhecidas', placeholder: 'Alergias conhecidas', icon: <AlertCircle size={16} />, type: 'text' },
        { key: 'email', label: 'Email', placeholder: 'Email *', icon: <Mail size={16} />, type: 'email', required: true },
        { key: 'senha', label: 'Senha', placeholder: 'Senha *', icon: <Lock size={16} />, type: 'password', required: true },
    ];

    return (
        <div style={{
            minHeight: '100vh',
            fontFamily: "'Poppins', system-ui, sans-serif",
            background: 'linear-gradient(135deg, #060f1e 0%, #0f2447 50%, #1A3C6E 100%)',
            display: 'flex',
            overflow: 'hidden',
            position: 'relative',
        }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800;900&display=swap');

                * { box-sizing: border-box; margin: 0; padding: 0; }

                @keyframes float {
                    0%, 100% { transform: translateY(0px); }
                    50% { transform: translateY(-12px); }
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
                @keyframes fadeInLeft {
                    from { opacity: 0; transform: translateX(-30px); }
                    to { opacity: 1; transform: translateX(0); }
                }
                @keyframes spin-slow {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes spin-slow-r {
                    from { transform: rotate(360deg); }
                    to { transform: rotate(0deg); }
                }
                @keyframes gradient-shift {
                    0% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                    100% { background-position: 0% 50%; }
                }

                .input-field {
                    width: 100%;
                    background: rgba(255,255,255,0.06);
                    border: 1.5px solid rgba(255,255,255,0.12);
                    border-radius: 12px;
                    padding: 13px 14px 13px 44px;
                    color: #fff;
                    font-size: 14px;
                    font-family: 'Poppins', sans-serif;
                    font-weight: 400;
                    transition: all 0.3s ease;
                    outline: none;
                    appearance: none;
                    -webkit-appearance: none;
                }
                .input-field::placeholder { color: rgba(255,255,255,0.35); }
                .input-field:focus {
                    border-color: #2563A8;
                    background: rgba(37,99,168,0.12);
                    box-shadow: 0 0 0 3px rgba(37,99,168,0.2);
                }
                .input-field option { background: #0f2447; color: #fff; }

                .field-wrapper { position: relative; }
                .field-icon {
                    position: absolute;
                    left: 14px;
                    top: 50%;
                    transform: translateY(-50%);
                    color: rgba(255,255,255,0.35);
                    display: flex;
                    transition: color 0.3s;
                    pointer-events: none;
                }
                .field-wrapper:focus-within .field-icon { color: #60a5fa; }

                .btn-cadastrar {
                    width: 100%;
                    background: linear-gradient(135deg, #2563A8, #1d4ed8);
                    background-size: 200% auto;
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
                    animation: fadeInUp 0.7s ease 0.9s both;
                }
                .btn-cadastrar:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 14px 40px rgba(37,99,168,0.6);
                    background-position: right center;
                }
                .btn-cadastrar:disabled { opacity: 0.7; cursor: not-allowed; transform: none; }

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
                    margin-bottom: 28px;
                    animation: fadeInUp 0.6s ease 0.1s both;
                }
                .voltar-btn:hover {
                    background: rgba(255,255,255,0.15);
                    color: #fff;
                    transform: translateX(-3px);
                }

                .feature-badge {
                    display: flex;
                    align-items: center;
                    gap: 14px;
                    background: rgba(255,255,255,0.06);
                    border: 1px solid rgba(255,255,255,0.1);
                    border-radius: 14px;
                    padding: 16px 20px;
                    animation: fadeInLeft 0.7s ease both;
                }

                .scroll-form::-webkit-scrollbar { width: 4px; }
                .scroll-form::-webkit-scrollbar-track { background: transparent; }
                .scroll-form::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 2px; }
            `}</style>

            {/* Background decorative circles */}
            <div style={{ position: 'fixed', top: '-10%', left: '-5%', width: 500, height: 500, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.04)', animation: 'spin-slow 25s linear infinite', pointerEvents: 'none' }} />
            <div style={{ position: 'fixed', top: '5%', left: '5%', width: 300, height: 300, borderRadius: '50%', border: '1px solid rgba(37,99,168,0.15)', animation: 'spin-slow-r 18s linear infinite', pointerEvents: 'none' }} />
            <div style={{ position: 'fixed', bottom: '-5%', right: '-5%', width: 400, height: 400, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.05)', animation: 'spin-slow 20s linear infinite', pointerEvents: 'none' }} />
            <div style={{ position: 'fixed', bottom: '20%', right: '8%', width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle, rgba(37,99,168,0.12), transparent)', animation: 'float 5s ease-in-out infinite', pointerEvents: 'none' }} />

            {/* FORM PANEL — full width, centered */}
            <div style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '32px 24px',
            }}>
                <div style={{
                    width: '100%',
                    maxWidth: 680,
                    background: 'rgba(255,255,255,0.05)',
                    backdropFilter: 'blur(24px)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 28,
                    padding: '36px 40px',
                    boxShadow: '0 32px 80px rgba(0,0,0,0.4)',
                    animation: 'fadeInUp 0.8s ease 0.2s both',
                }}>
                    <button className="voltar-btn" onClick={() => navigate('/')}>
                        <ChevronLeft size={15} /> Voltar ao início
                    </button>

                    {/* Form header */}
                    <div style={{ marginBottom: 32 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                            <div style={{ background: 'linear-gradient(135deg, #1A3C6E, #2563A8)', borderRadius: 10, padding: 10, display: 'flex' }}>
                                <User size={20} color="#fff" />
                            </div>
                            <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 800, margin: 0 }}>Cadastro de Paciente</h2>
                        </div>
                        <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: 13, marginLeft: 52 }}>Preencha os dados abaixo para criar a sua conta</p>
                    </div>

                    {/* Mensagem */}
                    {mensagem.texto && (
                        <div style={{
                            padding: '12px 16px',
                            borderRadius: 12,
                            marginBottom: 24,
                            fontSize: 13,
                            fontWeight: 500,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            animation: 'fadeInUp 0.4s ease both',
                            ...(mensagem.tipo === 'sucesso'
                                ? { background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)', color: '#4ade80' }
                                : { background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' })
                        }}>
                            {mensagem.tipo === 'sucesso' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
                            {mensagem.texto}
                        </div>
                    )}

                    {/* Género separado */}
                    <div style={{ marginBottom: 14 }}>
                        <label style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Género *</label>
                        <div style={{ display: 'flex', gap: 10 }}>
                            {['Masculino', 'Feminino'].map(g => (
                                <button key={g} onClick={() => setForm({ ...form, genero: g })} style={{
                                    flex: 1,
                                    padding: '11px',
                                    borderRadius: 10,
                                    border: form.genero === g ? '1.5px solid #2563A8' : '1.5px solid rgba(255,255,255,0.12)',
                                    background: form.genero === g ? 'rgba(37,99,168,0.25)' : 'rgba(255,255,255,0.05)',
                                    color: form.genero === g ? '#60a5fa' : 'rgba(255,255,255,0.5)',
                                    fontSize: 13,
                                    fontWeight: 600,
                                    fontFamily: 'Poppins, sans-serif',
                                    cursor: 'pointer',
                                    transition: 'all 0.25s',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 6,
                                }}>
                                    <Users size={14} />
                                    {g}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Campos */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
                        {campos.map((campo, i) => (
                            <div key={campo.key} className="field-wrapper" style={{
                                gridColumn: ['endereco', 'alergias'].includes(campo.key) ? 'span 3' : 'span 1',
                                animation: `fadeInUp 0.5s ease ${0.1 + i * 0.07}s both`,
                            }}>
                                <label style={{ color: 'rgba(255,255,255,0.45)', fontSize: 11, fontWeight: 600, letterSpacing: 0.8, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
                                    {campo.label}{campo.required ? ' *' : ''}
                                </label>
                                <div className="field-icon">{campo.icon}</div>
                                <input
                                    className="input-field"
                                    type={campo.type}
                                    placeholder={campo.type === 'date' ? '' : campo.placeholder}
                                    value={form[campo.key]}
                                    onChange={e => setForm({ ...form, [campo.key]: e.target.value })}
                                    onFocus={() => setFocusedField(campo.key)}
                                    onBlur={() => setFocusedField('')}
                                />
                                {(campo.key === 'alergias') && (
                                    <button
                                        type="button"
                                        onClick={() => marcarNenhuma(campo.key)}
                                        style={{
                                            marginTop: 6,
                                            border: '1px solid rgba(96,165,250,0.35)',
                                            background: String(form[campo.key] || '').trim().toLowerCase() === 'nenhuma'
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

                    {/* Submit */}
                    <button className="btn-cadastrar" onClick={handleSubmit} disabled={loading}>
                        {loading ? (
                            <>A processar...</>
                        ) : (
                            <><User size={17} /> Criar Conta <ArrowRight size={17} /></>
                        )}
                    </button>

                    {/* Login link */}
                    <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'rgba(255,255,255,0.4)', animation: 'fadeInUp 0.7s ease 1s both' }}>
                        Já tem conta?{' '}
                        <span
                            onClick={() => navigate('/paciente/login')}
                            style={{ color: '#60a5fa', cursor: 'pointer', fontWeight: 700, transition: 'color 0.2s' }}
                            onMouseEnter={e => e.target.style.color = '#93c5fd'}
                            onMouseLeave={e => e.target.style.color = '#60a5fa'}
                        >
                            Fazer login
                        </span>
                    </p>

                    {/* Footer info */}
                    <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                        <Shield size={12} color="rgba(255,255,255,0.3)" />
                        <span style={{ color: 'rgba(255,255,255,0.25)', fontSize: 11 }}>Dados protegidos — Hospital da Ponta-Gêa</span>
                    </div>
                </div>
            </div>
        </div>
    );
}