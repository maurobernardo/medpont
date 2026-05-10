import Navbar from './Navbar';
import Sidebar from './Sidebar';
import { theme } from '../styles/theme';

export default function Layout({ children }) {
    return (
        <div style={styles.wrapper}>
            <Navbar />
            <div style={styles.corpo}>
                <Sidebar />
                <div style={styles.conteudo}>
                    <div style={styles.inner}>{children}</div>
                </div>
            </div>
        </div>
    );
}

const styles = {
    wrapper: { display: 'flex', flexDirection: 'column', minHeight: '100vh', background: theme.colors.bg },
    corpo: { display: 'flex', flex: 1 },
    conteudo: {
        flex: 1, padding: '24px',
        backgroundColor: theme.colors.bg,
        minWidth: 0
    },
    inner: { width: 'min(1400px, 100%)', margin: '0 auto', display: 'grid', gap: 16 }
};