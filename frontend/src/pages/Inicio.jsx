import { useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import {
    Phone, Mail, Clock, Users, Heart, Shield, ArrowRight, ChevronRight, Activity, CheckCircle,
    Stethoscope, Pill, FileText, Baby, Landmark,
} from 'lucide-react';

export default function Inicio() {
    const navigate = useNavigate();
    const [scrolled, setScrolled] = useState(false);
    const [scrollY, setScrollY] = useState(0);
    const [visible, setVisible] = useState({});
    const statsRef = useRef(null);
    const observerRef = useRef(null);

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 80);
            setScrollY(window.scrollY);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        observerRef.current = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    setVisible(prev => ({ ...prev, [entry.target.id]: true }));
                }
            });
        }, { threshold: 0.15 });

        document.querySelectorAll('[id^="section-"]').forEach(el => {
            observerRef.current.observe(el);
        });

        return () => observerRef.current?.disconnect();
    }, []);

    const fadeUp = (id) => ({
        opacity: visible[id] ? 1 : 0,
        transform: visible[id] ? 'translateY(0)' : 'translateY(40px)',
        transition: 'opacity 0.7s ease, transform 0.7s ease',
    });

    return (
        <div style={{ fontFamily: "'Poppins', 'Poppins Fallback', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", margin: 0, padding: 0, width: '100%', overflowX: 'hidden', backgroundColor: '#f8fafc' }}>

            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800;900&family=Playfair+Display:wght@700;800;900&display=swap');

                * { margin: 0; padding: 0; box-sizing: border-box; }

                body, button, span, p, div, h1, h2, h3, h4, h5, h6 {
                    font-family: 'Poppins', 'Poppins Fallback', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
                }

                @keyframes float {
                    0%, 100% { transform: translateY(0px); }
                    50% { transform: translateY(-12px); }
                }
                @keyframes pulse-ring {
                    0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(37, 99, 168, 0.5); }
                    70% { transform: scale(1); box-shadow: 0 0 0 16px rgba(37, 99, 168, 0); }
                    100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(37, 99, 168, 0); }
                }
                @keyframes shimmer {
                    0% { background-position: -200% center; }
                    100% { background-position: 200% center; }
                }
                @keyframes fadeInDown {
                    from { opacity: 0; transform: translateY(-20px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes fadeInUp {
                    from { opacity: 0; transform: translateY(30px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes scaleIn {
                    from { opacity: 0; transform: scale(0.9); }
                    to { opacity: 1; transform: scale(1); }
                }
                @keyframes slideInLeft {
                    from { opacity: 0; transform: translateX(-40px); }
                    to { opacity: 1; transform: translateX(0); }
                }
                @keyframes gradient-shift {
                    0% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                    100% { background-position: 0% 50%; }
                }
                @keyframes spin-slow {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }

                .nav-link:hover { color: #2563A8 !important; }
                .btn-primary { transition: all 0.3s ease !important; }
                .btn-primary:hover { transform: translateY(-2px) !important; box-shadow: 0 12px 32px rgba(37, 99, 168, 0.45) !important; }
                .btn-outline:hover { background: rgba(255,255,255,0.15) !important; transform: translateY(-2px) !important; }
                .stat-card:hover { transform: translateY(-6px) scale(1.02) !important; box-shadow: 0 20px 48px rgba(26, 60, 110, 0.15) !important; }
                .service-card:hover { transform: translateY(-8px) !important; box-shadow: 0 24px 56px rgba(0,0,0,0.14) !important; }
                .service-card:hover .service-img { transform: scale(1.06) !important; }
                .access-card:hover { transform: translateY(-4px) !important; }
                .feature-item:hover { background: linear-gradient(135deg, #1A3C6E, #2563A8) !important; }
                .feature-item:hover span { color: #fff !important; }
                .feature-item:hover .feature-icon { background: rgba(255,255,255,0.2) !important; }
                .footer-link:hover { color: #93c5fd !important; }
                .scroll-indicator { animation: float 2s ease-in-out infinite; }
            `}</style>

            {/* NAVBAR */}
            <nav style={{
                position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
                backgroundColor: scrolled ? 'rgba(255,255,255,0.96)' : 'transparent',
                backdropFilter: scrolled ? 'blur(20px)' : 'none',
                boxShadow: scrolled ? '0 2px 32px rgba(0,0,0,0.10)' : 'none',
                borderBottom: scrolled ? '1px solid rgba(229,231,235,0.8)' : 'none',
                transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                padding: scrolled ? '14px 48px' : '22px 48px',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                animation: 'fadeInDown 0.6s ease both',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                        background: scrolled ? 'linear-gradient(135deg, #1A3C6E, #2563A8)' : 'rgba(255,255,255,0.2)',
                        backdropFilter: 'blur(10px)',
                        border: scrolled ? 'none' : '1.5px solid rgba(255,255,255,0.5)',
                        borderRadius: 12, padding: '8px 10px', display: 'flex',
                        transition: 'all 0.4s', animation: 'pulse-ring 2.5s infinite'
                    }}>
                        <Heart size={20} color="#fff" />
                    </div>
                    <div>
                        <span style={{ fontSize: 22, fontWeight: 900, color: scrolled ? '#1A3C6E' : '#fff', transition: 'all 0.4s', letterSpacing: -0.5 }}>MedPont</span>
                        <div style={{ fontSize: 10, color: scrolled ? '#6b7280' : 'rgba(255,255,255,0.7)', fontWeight: 600, letterSpacing: 1, marginTop: -2 }}>HOSPITAL DA PONTA-GÊA</div>
                    </div>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {['Início', 'Sobre Nós', 'Serviços', 'Contacto'].map((item, i) => (
                        <span key={item} className="nav-link" style={{
                            color: scrolled ? '#374151' : 'rgba(255,255,255,0.9)',
                            fontSize: 14, cursor: 'pointer', fontWeight: 500,
                            transition: 'all 0.3s', padding: '8px 16px', borderRadius: 8,
                            animation: `fadeInDown 0.6s ease ${i * 0.1}s both`,
                        }}>
                            {item}
                        </span>
                    ))}
                </div>

                <button onClick={() => navigate('/login')} className="btn-primary" style={{
                    background: scrolled ? 'linear-gradient(135deg, #1A3C6E, #2563A8)' : 'rgba(255,255,255,0.15)',
                    backdropFilter: 'blur(10px)',
                    color: '#fff',
                    border: scrolled ? 'none' : '1.5px solid rgba(255,255,255,0.6)',
                    borderRadius: 10, padding: '11px 24px', cursor: 'pointer',
                    fontSize: 14, fontWeight: 600,
                    display: 'flex', alignItems: 'center', gap: 8,
                    animation: 'fadeInDown 0.6s ease 0.4s both',
                }}>
                    Entrar no Sistema <ArrowRight size={15} />
                </button>
            </nav>

            {/* HERO */}
          <div style={{
    width: '100%', height: '100vh', position: 'relative',
    backgroundImage: 'url(/medico.jpg)',
    backgroundSize: 'cover', backgroundPosition: 'center',
    display: 'flex', alignItems: 'center',
}}>
                {/* Overlay gradient */}
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(110deg, rgba(8,20,55,0.88) 0%, rgba(10,30,80,0.75) 50%, rgba(8,20,55,0.40) 100%)' }} />

                {/* Decorative circles */}
                <div style={{ position: 'absolute', top: '15%', right: '8%', width: 400, height: 400, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.08)', animation: 'spin-slow 20s linear infinite' }} />
                <div style={{ position: 'absolute', top: '20%', right: '12%', width: 280, height: 280, borderRadius: '50%', border: '1px solid rgba(37,99,168,0.2)' }} />
                <div style={{ position: 'absolute', bottom: '10%', right: '20%', width: 180, height: 180, borderRadius: '50%', background: 'radial-gradient(circle, rgba(37,99,168,0.15), transparent)', animation: 'float 4s ease-in-out infinite' }} />

                {/* Floating badge — Sistema Activo only */}
                <div style={{
                    position: 'absolute', top: '22%', right: '6%',
                    background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(20px)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: 16, padding: '16px 20px',
                    animation: 'float 3s ease-in-out infinite',
                    display: 'flex', alignItems: 'center', gap: 12,
                }}>
                    <div style={{ background: 'linear-gradient(135deg, #10b981, #059669)', borderRadius: 10, padding: 8, display: 'flex' }}>
                        <Activity size={20} color="#fff" />
                    </div>
                    <div>
                        <div style={{ color: '#fff', fontWeight: 700, fontSize: 15 }}>Sistema Activo</div>
                        <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>24/7 Online</div>
                    </div>
                </div>

                {/* Hero content — paddingTop para sair debaixo do navbar fixo */}
                <div style={{ position: 'relative', zIndex: 2, padding: '0 80px', maxWidth: 760, paddingTop: '150px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(37,99,168,0.3)', backdropFilter: 'blur(10px)', border: '1px solid rgba(37,99,168,0.5)', borderRadius: 100, padding: '6px 16px', marginBottom: 24, animation: 'fadeInUp 0.8s ease 0.2s both' }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80', animation: 'pulse-ring 1.5s infinite' }} />
                        <span style={{ color: '#93c5fd', fontSize: 12, fontWeight: 600, letterSpacing: 2 }}>HOSPITAL DA PONTA-GÊA — SISTEMA DIGITAL</span>
                    </div>

                    <h1
                        className="hero-title-medpont"
                        style={{
                            color: '#fff',
                            fontSize: 'clamp(2rem, 5vw, 3.875rem)',
                            fontWeight: 800,
                            lineHeight: 1.08,
                            marginBottom: 24,
                            animation: 'fadeInUp 0.8s ease 0.4s both',
                        }}
                    >
                        <span style={{ display: 'block', whiteSpace: 'nowrap' }}>
                            Cuidados de{' '}
                            <span style={{
                                background: 'linear-gradient(135deg, #60a5fa, #93c5fd, #60a5fa)',
                                backgroundSize: '200% auto',
                                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                                animation: 'shimmer 3s linear infinite',
                            }}>Saúde</span>
                        </span>
                        <span style={{ display: 'block', whiteSpace: 'nowrap' }}>com Tecnologia</span>
                        <span style={{ display: 'block', whiteSpace: 'nowrap' }}>Moderna</span>
                    </h1>

                    <p style={{ color: 'rgba(203,213,225,0.9)', fontSize: 17, lineHeight: 1.8, marginBottom: 40, maxWidth: 520, fontWeight: 400, animation: 'fadeInUp 0.8s ease 0.6s both' }}>
                        O seu bem-estar é a nossa prioridade. Aceda ao sistema de gestão
                        hospitalar digital e acompanhe os seus cuidados de saúde em tempo real.
                    </p>

                    <div style={{ display: 'flex', gap: 16, marginBottom: 48, animation: 'fadeInUp 0.8s ease 0.8s both' }}>
                        <button onClick={() => navigate('/paciente/cadastro')} className="btn-primary" style={{
                            background: 'linear-gradient(135deg, #2563A8, #1d4ed8)',
                            color: '#fff', border: 'none', borderRadius: 12,
                            padding: '16px 32px', fontSize: 15, fontWeight: 700,
                            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10,
                            boxShadow: '0 8px 32px rgba(37,99,168,0.5)',
                        }}>
                            Cadastrar-me <ArrowRight size={18} />
                        </button>
                        <button onClick={() => navigate('/paciente/login')} className="btn-outline" style={{
                            backgroundColor: 'rgba(255,255,255,0.1)',
                            backdropFilter: 'blur(10px)',
                            color: '#fff', border: '1.5px solid rgba(255,255,255,0.5)',
                            borderRadius: 12, padding: '16px 32px', fontSize: 15,
                            fontWeight: 700, cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: 10,
                        }}>
                            Já tenho conta <ChevronRight size={18} />
                        </button>
                    </div>

                    {/* Horário card */}
                    <div style={{
                        background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(24px)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        borderRadius: 16, padding: '20px 28px',
                        display: 'inline-flex', gap: 32, alignItems: 'center',
                        animation: 'fadeInUp 0.8s ease 1s both',
                        boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ background: 'rgba(37,99,168,0.4)', borderRadius: 8, padding: 8, display: 'flex' }}>
                                <Clock size={18} color="#93c5fd" />
                            </div>
                            <div>
                                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: 600, letterSpacing: 1 }}>HORÁRIO</div>
                                <div style={{ color: '#fff', fontSize: 14, fontWeight: 700 }}>24h / 7 dias</div>
                            </div>
                        </div>
                        <div style={{ width: 1, height: 36, background: 'rgba(255,255,255,0.2)' }} />
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ background: 'rgba(16,185,129,0.3)', borderRadius: 8, padding: 8, display: 'flex' }}>
                                <Phone size={18} color="#4ade80" />
                            </div>
                            <div>
                                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: 600, letterSpacing: 1 }}>CONTACTO DIRECTO</div>
                                <div style={{ color: '#fff', fontSize: 14, fontWeight: 700 }}>+258 84 513 3822</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Scroll indicator */}
                <div className="scroll-indicator" style={{ position: 'absolute', bottom: 32, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, letterSpacing: 2 }}>SCROLL</span>
                    <div style={{ width: 1, height: 40, background: 'linear-gradient(to bottom, rgba(255,255,255,0.5), transparent)' }} />
                </div>
            </div>

   

            {/* ABOUT */}
            <div id="section-about" style={{ padding: '100px 80px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 100, alignItems: 'center', backgroundColor: '#fff', ...fadeUp('section-about') }}>
                <div style={{ position: 'relative' }}>
                    <div style={{ position: 'absolute', top: -20, left: -20, width: '100%', height: '100%', background: 'linear-gradient(135deg, #1A3C6E15, #2563A810)', borderRadius: 24, zIndex: 0 }} />
                    <img src="/sobre.jpg"
                        alt="Hospital da Ponta-Gêa" style={{ width: '100%', borderRadius: 20, objectFit: 'cover', height: 480, position: 'relative', zIndex: 1, boxShadow: '0 24px 64px rgba(26,60,110,0.25)' }} />
                    <div style={{ position: 'absolute', bottom: 28, left: 28, zIndex: 2, background: 'linear-gradient(135deg, #1A3C6E, #2563A8)', borderRadius: 16, padding: '18px 24px', display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 12px 40px rgba(26,60,110,0.4)' }}>
                        <div style={{ background: 'rgba(255,255,255,0.2)', borderRadius: 10, padding: 10, display: 'flex' }}>
                            <Heart size={22} color="#fff" />
                        </div>
                        <div>
                            <div style={{ color: '#fff', fontWeight: 800, fontSize: 16 }}>Referência na Beira</div>
                            <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>Até 30 000 utentes por mês</div>
                        </div>
                    </div>
                    <div style={{ position: 'absolute', top: 28, right: -20, zIndex: 2, background: '#fff', borderRadius: 16, padding: '16px 20px', boxShadow: '0 8px 32px rgba(0,0,0,0.12)', display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ background: 'linear-gradient(135deg, #10b981, #059669)', borderRadius: 10, padding: 10, display: 'flex' }}>
                            <CheckCircle size={20} color="#fff" />
                        </div>
                        <div>
                            <div style={{ color: '#111827', fontWeight: 700, fontSize: 14 }}>Sistema Integrado</div>
                            <div style={{ color: '#6b7280', fontSize: 12 }}>MedPont + FarmaVida</div>
                        </div>
                    </div>
                </div>

                <div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 100, padding: '6px 16px', marginBottom: 20 }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#2563A8' }} />
                        <span style={{ color: '#2563A8', fontSize: 12, fontWeight: 700, letterSpacing: 1.5 }}>SOBRE NÓS</span>
                    </div>
                    <h2 style={{ fontSize: 44, fontWeight: 800, color: '#0f172a', lineHeight: 1.15, marginBottom: 20 }}>
                        Excelência Clínica,<br />
                        <span style={{ color: '#2563A8' }}>Princípios Humanos</span>
                    </h2>
                    <p style={{ color: '#6b7280', fontSize: 16, lineHeight: 1.9, marginBottom: 36, fontWeight: 400 }}>
                        O Hospital da Ponta-Gêa atende até <strong style={{ color: '#0f172a' }}>30 000 pacientes por mês</strong> e é a{' '}
                        <strong style={{ color: '#0f172a' }}>segunda maior unidade sanitária pública</strong> da cidade da Beira.
                        Com o MedPont, pacientes, equipa clínica e administração trabalham de forma integrada e segura,
                        em articulação com serviços como urgências 24 horas, maternidade e farmácia parceira FarmaVida.
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {[
                            { icon: <Users size={18} color="#2563A8" />, titulo: 'Grande referência na Beira', desc: 'Volume ambulatorial elevado e rede de cuidados primários à população.' },
                            { icon: <Clock size={18} color="#2563A8" />, titulo: 'Urgências 24 horas', desc: 'Atendimento geral contínuo para emergências, todos os dias.' },
                            { icon: <Shield size={18} color="#2563A8" />, titulo: 'Acessibilidade', desc: 'Rampas de entrada e estacionamento adaptado para cadeiras de rodas.' },
                        ].map((item, i) => (
                            <div key={i} className="feature-item" style={{
                                display: 'flex', alignItems: 'center', gap: 16,
                                background: '#f8fafc', borderRadius: 14,
                                padding: '16px 20px', cursor: 'default',
                                transition: 'all 0.3s ease', border: '1px solid #e5e7eb',
                            }}>
                                <div className="feature-icon" style={{ background: '#EFF6FF', borderRadius: 10, padding: 10, display: 'flex', flexShrink: 0, transition: 'all 0.3s' }}>
                                    {item.icon}
                                </div>
                                <div>
                                    <div style={{ fontSize: 14, color: '#111827', fontWeight: 700, marginBottom: 2 }}>{item.titulo}</div>
                                    <div style={{ fontSize: 13, color: '#6b7280' }}>{item.desc}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* SERVIÇOS */}
            <div id="section-services" style={{ padding: '100px 80px', background: 'linear-gradient(180deg, #f8fafc 0%, #EFF6FF 100%)', ...fadeUp('section-services') }}>
                <div style={{ textAlign: 'center', marginBottom: 64 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 100, padding: '6px 16px', marginBottom: 20 }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#2563A8' }} />
                        <span style={{ color: '#2563A8', fontSize: 12, fontWeight: 700, letterSpacing: 1.5 }}>SERVIÇOS</span>
                    </div>
                    <h2 style={{ fontSize: 44, fontWeight: 800, color: '#0f172a', marginBottom: 16 }}>
                        Os Nossos Serviços Médicos
                    </h2>
                    <p style={{ color: '#6b7280', fontSize: 16, maxWidth: 640, margin: '0 auto' }}>
                        Serviços hospitalares de proximidade e plataforma digital MedPont integrada à FarmaVida
                    </p>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 28 }}>
                    {[
                        { img: '/ric.jpeg', icon: <Stethoscope size={20} color="#2563A8" />, titulo: 'Cuidados de Saúde Primários', desc: 'Consultas gerais e atendimento ambulatorial diário.', tag: 'Ambulatório' },
                        { img: 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=600&q=80', icon: <Baby size={20} color="#2563A8" />, titulo: 'Maternidade e SMCI', desc: 'Consultas pré-natais, planeamento familiar e partos.', tag: 'SMCI' },
                        { img: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=600&q=80', icon: <Landmark size={20} color="#2563A8" />, titulo: 'Registo civil', desc: 'Posto fixo para registo de crianças e emissão de cédulas pessoais.', tag: 'Serviço público' },
                        { img: '/farma.png', icon: <Pill size={20} color="#2563A8" />, titulo: 'MedPont + FarmaVida', desc: 'Receitas digitais e integração com a farmácia parceira para levantamento de medicamentos.', tag: 'Digital' },
                    ].map((s, i) => (
                        <div key={i} className="service-card" style={{
                            borderRadius: 20, overflow: 'hidden', background: '#fff',
                            boxShadow: '0 4px 24px rgba(0,0,0,0.07)',
                            transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                            animation: `fadeInUp 0.7s ease ${i * 0.15}s both`,
                        }}>
                            <div style={{ overflow: 'hidden', height: 220, position: 'relative' }}>
                                <img src={s.img} alt={s.titulo} className="service-img" style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.5s ease' }} />
                                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.3), transparent)' }} />
                                <div style={{ position: 'absolute', top: 16, right: 16, background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 100, padding: '4px 12px' }}>
                                    <span style={{ color: '#fff', fontSize: 11, fontWeight: 600 }}>{s.tag}</span>
                                </div>
                            </div>
                            <div style={{ padding: '28px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                                    <div style={{ background: '#EFF6FF', borderRadius: 8, padding: 8, display: 'flex' }}>{s.icon}</div>
                                    <h3 style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>{s.titulo}</h3>
                                </div>
                                <p style={{ fontSize: 14, color: '#6b7280', lineHeight: 1.8, margin: 0 }}>{s.desc}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* ACESSO */}
            <div id="section-access" style={{ padding: '100px 80px', backgroundColor: '#fff', ...fadeUp('section-access') }}>
                <div style={{ textAlign: 'center', marginBottom: 64 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 100, padding: '6px 16px', marginBottom: 20 }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#2563A8' }} />
                        <span style={{ color: '#2563A8', fontSize: 12, fontWeight: 700, letterSpacing: 1.5 }}>ACESSO AO SISTEMA</span>
                    </div>
                    <h2 style={{ fontSize: 44, fontWeight: 800, color: '#0f172a', marginBottom: 16 }}>
                        Aceda ao Sistema MedPont
                    </h2>
                    <p style={{ color: '#6b7280', fontSize: 16 }}>Escolha o seu perfil para começar</p>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28, maxWidth: 900, margin: '0 auto' }}>
                    <div className="access-card" style={{
                        background: '#f8fafc', border: '2px solid #e5e7eb',
                        borderRadius: 24, padding: '48px 36px',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
                        transition: 'all 0.3s ease', cursor: 'default',
                    }}>
                        <div style={{ background: 'linear-gradient(135deg, #EFF6FF, #DBEAFE)', border: '1px solid #BFDBFE', borderRadius: 20, padding: 24 }}>
                            <Users size={48} color="#1A3C6E" />
                        </div>
                        <h3 style={{ fontSize: 24, fontWeight: 700, color: '#0f172a', margin: 0 }}>Sou Paciente</h3>
                        <p style={{ fontSize: 15, color: '#6b7280', textAlign: 'center', lineHeight: 1.7, margin: 0 }}>
                            Aceda ao seu portal pessoal e acompanhe as suas consultas e receitas em tempo real
                        </p>
                        <button onClick={() => navigate('/paciente/cadastro')} className="btn-primary" style={{
                            width: '100%', background: 'linear-gradient(135deg, #1A3C6E, #2563A8)',
                            color: '#fff', border: 'none', borderRadius: 12,
                            padding: '15px', fontSize: 15, fontWeight: 700, cursor: 'pointer',
                            boxShadow: '0 8px 24px rgba(26,60,110,0.3)',
                        }}>
                            Cadastrar-me
                        </button>
                        <button onClick={() => navigate('/paciente/login')} style={{
                            width: '100%', background: 'transparent',
                            color: '#1A3C6E', border: '2px solid #1A3C6E',
                            borderRadius: 12, padding: '13px', fontSize: 15,
                            fontWeight: 700, cursor: 'pointer',
                        }}>
                            Já tenho conta
                        </button>
                    </div>

                    <div className="access-card" style={{
                        background: 'linear-gradient(135deg, #1A3C6E 0%, #0f2447 100%)',
                        borderRadius: 24, padding: '48px 36px',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
                        transition: 'all 0.3s ease', cursor: 'default',
                        boxShadow: '0 16px 48px rgba(26,60,110,0.35)',
                        position: 'relative', overflow: 'hidden',
                    }}>
                        <div style={{ position: 'absolute', top: -40, right: -40, width: 180, height: 180, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.08)' }} />
                        <div style={{ position: 'absolute', bottom: -30, left: -30, width: 120, height: 120, borderRadius: '50%', background: 'rgba(37,99,168,0.3)' }} />
                        <div style={{ background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 20, padding: 24, position: 'relative', zIndex: 1 }}>
                            <Heart size={48} color="#fff" />
                        </div>
                        <h3 style={{ fontSize: 24, fontWeight: 700, color: '#fff', margin: 0, position: 'relative', zIndex: 1 }}>Médico / Administração</h3>
                        <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.65)', textAlign: 'center', lineHeight: 1.7, margin: 0, position: 'relative', zIndex: 1 }}>
                            Aceda ao sistema clínico completo para gerir consultas, receitas e pacientes
                        </p>
                        <button onClick={() => navigate('/login')} className="btn-primary" style={{
                            width: '100%', background: '#fff',
                            color: '#1A3C6E', border: 'none',
                            borderRadius: 12, padding: '15px', fontSize: 15,
                            fontWeight: 700, cursor: 'pointer', position: 'relative', zIndex: 1,
                            boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                        }}>
                            Entrar no Sistema
                        </button>
                    </div>
                </div>
            </div>

            {/* FOOTER */}
            <footer style={{ background: '#060f1e', padding: '80px 80px 0' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 48, paddingBottom: 56, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                            <div style={{ background: 'linear-gradient(135deg, #1A3C6E, #2563A8)', borderRadius: 10, padding: '8px 10px', display: 'flex' }}>
                                <Heart size={18} color="#fff" />
                            </div>
                            <div>
                                <div style={{ fontSize: 20, fontWeight: 800, color: '#fff' }}>MedPont</div>
                                <div style={{ fontSize: 10, color: '#475569', letterSpacing: 1, fontWeight: 600 }}>HOSPITAL DA PONTA-GÊA</div>
                            </div>
                        </div>
                        <p style={{ color: '#64748b', fontSize: 14, lineHeight: 1.9, maxWidth: 300 }}>
                            Hospital da Ponta-Gêa — segunda maior unidade sanitária pública da Beira. Até 30 000 utentes por mês.
                            MedPont e FarmaVida ao serviço da comunidade.
                        </p>
                    </div>
                    {[
                        { titulo: 'Sistema', links: ['Portal do Paciente', 'Login Médicos', 'Administração', 'FarmaVida'] },
                        { titulo: 'Serviços', links: ['Consultas', 'Receitas Digitais', 'Histórico Clínico', 'Emergências'] },
                        { titulo: 'Contacto', links: ['+258 84 513 3822', 'Beira, cidade da Beira — Sofala', 'Urgências: 24h contínuas', 'Rampas e estacionamento adaptado'] },
                    ].map((col, i) => (
                        <div key={i}>
                            <p style={{ color: '#fff', fontWeight: 700, fontSize: 15, marginBottom: 20 }}>{col.titulo}</p>
                            {col.links.map((link, j) => (
                                <p key={j} className="footer-link" style={{ color: '#64748b', fontSize: 14, marginBottom: 10, cursor: 'pointer', transition: 'color 0.2s' }}>{link}</p>
                            ))}
                        </div>
                    ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '28px 0', color: '#334155', fontSize: 13 }}>
                    <span>© {new Date().getFullYear()} Hospital da Ponta-Gêa — MedPont. Todos os direitos reservados.</span>
                    <div style={{ display: 'flex', gap: 16 }}>
                        <span style={{ cursor: 'pointer', color: '#475569' }}>Privacidade</span>
                        <span style={{ cursor: 'pointer', color: '#475569' }}>Termos</span>
                    </div>
                </div>
            </footer>
        </div>
    );
}