import { Bell, HeartPulse, LogOut, Search, UserCircle2 } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { theme } from '../../styles/theme';

export default function PatientLayout({ title, subtitle, menu, activeTab, onTabChange, children }) {
    const navigate = useNavigate();
    const paciente = useMemo(() => JSON.parse(localStorage.getItem('paciente') || '{}'), []);

    const logout = () => {
        localStorage.removeItem('token_paciente');
        localStorage.removeItem('paciente');
        navigate('/');
    };

    return (
        <div style={styles.page}>
            <aside style={styles.sidebar}>
                <div style={styles.brand}>
                    <div style={styles.logo}><HeartPulse size={18} color="#fff" /></div>
                    <div>
                        <div style={styles.brandTitle}>MedPont</div>
                        <div style={styles.brandSub}>Portal do Paciente</div>
                    </div>
                </div>
                <div style={styles.menuLabel}>Navegação</div>
                {menu.map((item) => (
                    <button
                        key={item.id}
                        onClick={() => onTabChange(item.id)}
                        style={{ ...styles.menuItem, ...(activeTab === item.id ? styles.menuItemActive : {}) }}
                    >
                        {item.icon} {item.label}
                    </button>
                ))}
                <button style={styles.logout} onClick={logout}>
                    <LogOut size={16} /> Terminar sessão
                </button>
            </aside>

            <div style={styles.contentWrap}>
                <header style={styles.topbar}>
                    <div>
                        <div style={styles.title}>{title}</div>
                        {subtitle && <div style={styles.subtitle}>{subtitle}</div>}
                    </div>
                    <div style={styles.topRight}>
                        <div style={styles.search}>
                            <Search size={15} color={theme.colors.textMuted} />
                            <input placeholder="Pesquisar..." style={styles.searchInput} />
                        </div>
                        <button style={styles.iconBtn}><Bell size={16} color={theme.colors.textSoft} /></button>
                        <div style={styles.user}>
                            <UserCircle2 size={22} color={theme.colors.primary2} />
                            <div>
                                <div style={styles.userName}>{paciente?.nome || 'Paciente'}</div>
                                <div style={styles.userSub}>Paciente</div>
                            </div>
                        </div>
                    </div>
                </header>
                <main style={styles.main}>{children}</main>
            </div>
        </div>
    );
}

const styles = {
    page: { minHeight: '100vh', display: 'flex', background: theme.colors.bg, fontFamily: 'Poppins, system-ui, sans-serif' },
    sidebar: {
        width: 260,
        background: `linear-gradient(180deg, ${theme.colors.sidebar}, ${theme.colors.sidebarSoft})`,
        padding: '20px 14px',
        position: 'relative'
    },
    brand: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 26, padding: '0 10px' },
    logo: { width: 40, height: 40, borderRadius: 12, background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`, display: 'grid', placeItems: 'center' },
    brandTitle: { fontSize: 18, fontWeight: 800, color: '#fff' },
    brandSub: { fontSize: 11, color: 'rgba(255,255,255,0.45)' },
    menuLabel: { color: 'rgba(255,255,255,0.38)', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700, padding: '0 10px', marginBottom: 10 },
    menuItem: {
        border: 'none',
        background: 'transparent',
        color: 'rgba(255,255,255,0.75)',
        borderRadius: 12,
        padding: '11px 12px',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        cursor: 'pointer',
        fontWeight: 700,
        textAlign: 'left',
        marginBottom: 6
    },
    menuItemActive: { background: '#fff', color: theme.colors.sidebar },
    logout: {
        marginTop: 12,
        border: 'none',
        background: 'transparent',
        color: 'rgba(255,255,255,0.92)',
        borderRadius: 12,
        padding: '8px 10px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 8,
        cursor: 'pointer',
        fontWeight: 700
    },
    contentWrap: { flex: 1, display: 'flex', flexDirection: 'column' },
    topbar: {
        background: 'rgba(255,255,255,0.92)',
        borderBottom: `1px solid ${theme.colors.border}`,
        padding: '16px 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        position: 'sticky',
        top: 0,
        zIndex: 30,
        backdropFilter: 'blur(8px)'
    },
    title: { fontSize: 23, fontWeight: 800, color: theme.colors.text },
    subtitle: { marginTop: 3, fontSize: 13, color: theme.colors.textSoft },
    topRight: { display: 'flex', alignItems: 'center', gap: 10 },
    search: { height: 38, borderRadius: 10, border: `1px solid ${theme.colors.border}`, background: '#fff', display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px' },
    searchInput: { border: 'none', outline: 'none', width: 180, color: theme.colors.text },
    iconBtn: { width: 38, height: 38, borderRadius: 10, border: `1px solid ${theme.colors.border}`, background: '#fff', display: 'grid', placeItems: 'center' },
    user: { display: 'flex', alignItems: 'center', gap: 8, border: `1px solid ${theme.colors.border}`, padding: '6px 8px', borderRadius: 10 },
    userName: { fontSize: 13, fontWeight: 700, color: theme.colors.text },
    userSub: { fontSize: 11, color: theme.colors.textMuted },
    main: { padding: 24, display: 'grid', gap: 16, width: 'min(1400px, 100%)', margin: '0 auto' }
};
