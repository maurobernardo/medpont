import { Search } from 'lucide-react';
import { theme } from '../styles/theme';

export function PageShell({ children }) {
    return <div style={{ display: 'grid', gap: 20, width: '100%' }}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions }) {
    return (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
            <div>
                <h1 style={{ margin: 0, color: theme.colors.text, fontSize: 28, fontWeight: 800 }}>{title}</h1>
                {subtitle && <p style={{ margin: '6px 0 0', color: theme.colors.textSoft, fontSize: 14 }}>{subtitle}</p>}
            </div>
            {actions && <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{actions}</div>}
        </div>
    );
}

export function Card({ children, style }) {
    return (
        <div style={{
            background: theme.colors.panel,
            border: `1px solid ${theme.colors.border}`,
            borderRadius: theme.radius.lg,
            boxShadow: theme.shadow.sm,
            transition: 'box-shadow 120ms ease, transform 120ms ease',
            ...style
        }}>
            {children}
        </div>
    );
}

export function SectionTitle({ title, subtitle }) {
    return (
        <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: theme.colors.text }}>{title}</div>
            {subtitle && <div style={{ marginTop: 4, fontSize: 13, color: theme.colors.textSoft }}>{subtitle}</div>}
        </div>
    );
}

export function PrimaryButton({ children, style, ...props }) {
    return (
        <button
            {...props}
            style={{
                height: 42,
                padding: '0 16px',
                border: 'none',
                borderRadius: 12,
                background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primary2})`,
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 10px 24px rgba(37, 99, 168, 0.22)',
                transition: 'all 120ms ease',
                opacity: props.disabled ? 0.6 : 1,
                ...style
            }}
        >
            {children}
        </button>
    );
}

export function SecondaryButton({ children, style, ...props }) {
    return (
        <button
            {...props}
            style={{
                height: 42,
                padding: '0 16px',
                borderRadius: 12,
                border: `1px solid ${theme.colors.borderStrong}`,
                background: '#fff',
                color: theme.colors.text,
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 120ms ease',
                opacity: props.disabled ? 0.6 : 1,
                ...style
            }}
        >
            {children}
        </button>
    );
}

export function DangerButton({ children, style, ...props }) {
    return (
        <button
            {...props}
            style={{
                height: 38,
                padding: '0 14px',
                borderRadius: 10,
                border: 'none',
                background: '#fee2e2',
                color: '#b91c1c',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 120ms ease',
                ...style
            }}
        >
            {children}
        </button>
    );
}

export function Input(props) {
    return (
        <input
            {...props}
            style={{
                height: 44,
                borderRadius: 12,
                border: `1px solid ${theme.colors.borderStrong}`,
                background: '#fff',
                padding: '0 14px',
                color: theme.colors.text,
                fontSize: 14,
                width: '100%',
                boxSizing: 'border-box',
                ...(props.style || {})
            }}
        />
    );
}

export function Select(props) {
    return (
        <select
            {...props}
            style={{
                height: 44,
                borderRadius: 12,
                border: `1px solid ${theme.colors.borderStrong}`,
                background: '#fff',
                padding: '0 14px',
                color: theme.colors.text,
                fontSize: 14,
                width: '100%',
                boxSizing: 'border-box',
                ...(props.style || {})
            }}
        />
    );
}

export function Textarea(props) {
    return (
        <textarea
            {...props}
            style={{
                minHeight: 110,
                borderRadius: 12,
                border: `1px solid ${theme.colors.borderStrong}`,
                background: '#fff',
                padding: '12px 14px',
                color: theme.colors.text,
                fontSize: 14,
                width: '100%',
                boxSizing: 'border-box',
                resize: 'vertical',
                ...(props.style || {})
            }}
        />
    );
}

export function SearchField(props) {
    return (
        <div style={{ position: 'relative', minWidth: 260 }}>
            <Search size={16} color={theme.colors.textMuted} style={{ position: 'absolute', left: 14, top: 14 }} />
            <Input {...props} style={{ paddingLeft: 40, ...(props.style || {}) }} />
        </div>
    );
}

export function Banner({ tone = 'success', text }) {
    const tones = {
        success: { bg: '#dcfce7', color: '#166534' },
        aviso: { bg: '#fef3c7', color: '#92400e' },
        erro: { bg: '#fee2e2', color: '#991b1b' }
    };
    const current = tones[tone] || tones.success;
    return (
        <div style={{ background: current.bg, color: current.color, padding: '12px 14px', borderRadius: 12, fontSize: 14, fontWeight: 600 }}>
            {text}
        </div>
    );
}

export function StatCard({ icon, label, value, accent, hint, onClick }) {
    return (
        <Card
            style={{
                padding: 20,
                cursor: onClick ? 'pointer' : 'default',
                transition: 'transform 120ms ease, box-shadow 120ms ease',
                userSelect: 'none'
            }}
            onClick={onClick}
            onMouseEnter={(e) => {
                if (!onClick) return;
                e.currentTarget.style.transform = 'translateY(-1px)';
                e.currentTarget.style.boxShadow = '0 14px 30px rgba(15, 23, 42, 0.10)';
            }}
            onMouseLeave={(e) => {
                if (!onClick) return;
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '';
            }}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            onKeyDown={(e) => {
                if (!onClick) return;
                if (e.key === 'Enter' || e.key === ' ') onClick();
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div>
                    <div style={{ color: theme.colors.textMuted, fontSize: 13, fontWeight: 600 }}>{label}</div>
                    <div style={{ color: theme.colors.text, fontSize: 30, fontWeight: 800, marginTop: 10 }}>{value}</div>
                    {hint && <div style={{ color: theme.colors.textSoft, fontSize: 13, marginTop: 6 }}>{hint}</div>}
                </div>
                <div style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    background: accent,
                    display: 'grid',
                    placeItems: 'center'
                }}>
                    {icon}
                </div>
            </div>
        </Card>
    );
}

export function SimpleTable({ columns, rows, emptyText, renderRow }) {
    return (
        <Card style={{ overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`, padding: '14px 18px', background: theme.colors.panelSoft, borderBottom: `1px solid ${theme.colors.border}` }}>
                {columns.map((column) => (
                    <div key={column} style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6 }}>
                        {column}
                    </div>
                ))}
            </div>
            <div style={{ overflowX: 'auto' }}>
                {rows.length === 0 ? (
                    <div style={{ padding: 28, color: theme.colors.textSoft, textAlign: 'center' }}>{emptyText}</div>
                ) : (
                    rows.map(renderRow)
                )}
            </div>
        </Card>
    );
}

export function Badge({ children, tone = 'default' }) {
    const tones = {
        default: { bg: '#eef2ff', color: '#4338ca' },
        success: { bg: '#dcfce7', color: '#166534' },
        warning: { bg: '#fef3c7', color: '#92400e' },
        danger: { bg: '#fee2e2', color: '#991b1b' },
        info: { bg: '#dbeafe', color: '#1d4ed8' }
    };
    const current = tones[tone] || tones.default;
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', padding: '5px 10px', borderRadius: 999, background: current.bg, color: current.color, fontSize: 12, fontWeight: 700 }}>
            {children}
        </span>
    );
}
