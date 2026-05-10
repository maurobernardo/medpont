import {
    Activity,
    ClipboardList,
    FileBarChart2,
    HeartPulse,
    LayoutDashboard,
    LogOut,
    Pill,
    PackagePlus,
    Stethoscope,
    UserCog,
    Users
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { theme } from '../styles/theme';

export default function Sidebar() {
    const navigate = useNavigate();
    const location = useLocation();
    const usuario = JSON.parse(localStorage.getItem('usuario'));
    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('usuario');
        navigate('/');
    };

    const menusComuns = [
        { label: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard size={18} /> },
        { label: 'Pacientes', path: '/pacientes', icon: <Users size={18} /> },
        { label: 'Consultas', path: '/consultas', icon: <Stethoscope size={18} /> },
        { label: 'Consultas Online', path: '/consultas-online', icon: <ClipboardList size={18} /> },
        { label: 'Receitas', path: '/receitas', icon: <Pill size={18} /> },
        { label: 'Farmácia Hospitalar', path: '/farmacia-hospitalar', icon: <PackagePlus size={18} /> },
        { label: 'Relatórios', path: '/relatorios', icon: <FileBarChart2 size={18} /> },
    ];

    const menusAdmin = [
        ...menusComuns,
        { label: 'Gerir Médicos', path: '/admin/medicos', icon: <UserCog size={18} /> },
    ];

    const menus = usuario?.perfil === 'Admin' ? menusAdmin : menusComuns;

    return (
        <div style={styles.sidebar}>
            <div style={styles.brand}>
                <div style={styles.logoBox}><HeartPulse size={18} color="#fff" /></div>
                <div>
                    <div style={styles.brandTitle}>MedPont</div>
                    <div style={styles.brandSub}>Hospital Dashboard</div>
                </div>
            </div>
            <div style={styles.sectionLabel}>Menu Principal</div>
            {menus.map((menu) => (
                <div key={menu.path}
                    style={{ ...styles.item, backgroundColor: location.pathname === menu.path ? '#fff' : 'transparent', color: location.pathname === menu.path ? theme.colors.sidebar : 'rgba(255,255,255,0.72)' }}
                    onClick={() => navigate(menu.path)}>
                    {menu.icon}
                    {menu.label}
                </div>
            ))}
            <button style={styles.logout} onClick={handleLogout}>
                <LogOut size={18} />
                Terminar Sessão
            </button>
        </div>
    );
}

const styles = {
    sidebar: {
        width: '260px',
        background: `linear-gradient(180deg, ${theme.colors.sidebar}, ${theme.colors.sidebarSoft})`,
        padding: '20px 14px',
        position: 'relative',
        borderRadius: 0
    },
    brand: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28, padding: '0 10px' },
    logoBox: {
        width: 42, height: 42, borderRadius: 14, background: 'linear-gradient(135deg, #1A3C6E, #2563A8)',
        display: 'grid', placeItems: 'center'
    },
    brandTitle: { color: '#fff', fontSize: 20, fontWeight: 800 },
    brandSub: { color: 'rgba(255,255,255,0.45)', fontSize: 12 },
    sectionLabel: { color: 'rgba(255,255,255,0.38)', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, padding: '0 12px', marginBottom: 10 },
    item: {
        padding: '13px 14px', cursor: 'pointer', fontSize: '14px', borderRadius: '14px',
        margin: '4px 0', display: 'flex', alignItems: 'center', gap: 12, fontWeight: 700,
        transition: 'all 120ms ease'
    },
    logout: {
        marginTop: 12,
        height: 40, borderRadius: 10, border: 'none', background: 'transparent',
        color: 'rgba(255,255,255,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 10, cursor: 'pointer', fontWeight: 700, padding: '0 12px'
    }
};