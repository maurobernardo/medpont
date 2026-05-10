import { Bell, ChevronDown, LogOut, Search, UserCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { theme } from '../styles/theme';

export default function Navbar() {
    const navigate = useNavigate();
    const usuario = JSON.parse(localStorage.getItem('usuario'));

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('usuario');
        navigate('/');
    };

    return (
        <div style={styles.navbar}>
            <div>
                <div style={styles.welcome}>Bem-vindo de volta, {usuario?.nome || 'Utilizador'}</div>
                <div style={styles.role}>{usuario?.perfil} • MedPont</div>
            </div>
            <div style={styles.direita}>
                <div style={styles.search}>
                    <Search size={16} color={theme.colors.textMuted} />
                    <input placeholder="Pesquisar..." style={styles.searchInput} />
                </div>
                <button style={styles.iconBtn}>
                    <Bell size={18} color={theme.colors.textSoft} />
                </button>
                <div style={styles.userCard}>
                    <UserCircle2 size={28} color={theme.colors.primary2} />
                    <div>
                        <div style={styles.userName}>{usuario?.nome}</div>
                        <div style={styles.userRole}>{usuario?.perfil}</div>
                    </div>
                    <ChevronDown size={16} color={theme.colors.textMuted} />
                </div>
                <button style={styles.logout} onClick={handleLogout}>
                    <LogOut size={16} /> Sair
                </button>
            </div>
        </div>
    );
}

const styles = {
    navbar: {
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.92)',
        padding: '14px 22px', color: theme.colors.text,
        borderBottom: `1px solid ${theme.colors.border}`,
        position: 'sticky',
        top: 0,
        zIndex: 40,
        backdropFilter: 'blur(8px)'
    },
    welcome: { fontSize: 18, fontWeight: 800, color: theme.colors.text },
    role: { fontSize: 12, color: theme.colors.textSoft, marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 },
    direita: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' },
    search: {
        height: 40, minWidth: 220, display: 'flex', alignItems: 'center', gap: 10,
        background: theme.colors.panelSoft, border: `1px solid ${theme.colors.border}`,
        borderRadius: 12, padding: '0 14px'
    },
    searchInput: { border: 'none', outline: 'none', background: 'transparent', width: '100%', color: theme.colors.text },
    iconBtn: {
        width: 42, height: 42, display: 'grid', placeItems: 'center', borderRadius: 12,
        background: theme.colors.panelSoft, border: `1px solid ${theme.colors.border}`, cursor: 'pointer'
    },
    userCard: {
        display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px',
        border: `1px solid ${theme.colors.border}`, borderRadius: 14, background: '#fff'
    },
    userName: { fontSize: 14, fontWeight: 700, color: theme.colors.text },
    userRole: { fontSize: 12, color: theme.colors.textMuted },
    logout: {
        height: 40, padding: '0 12px', display: 'flex', alignItems: 'center', gap: 8,
        background: theme.colors.sidebar, color: '#fff', border: 'none', borderRadius: 12, cursor: 'pointer', fontWeight: 700
    }
};