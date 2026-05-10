import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { theme } from '../styles/theme';

const ToastContext = createContext(null);

let idSeq = 0;

const VARIANT_STYLES = {
    success: {
        border: '#86efac',
        bg: 'linear-gradient(135deg, #ecfdf5 0%, #f0fdf4 100%)',
        color: '#14532d',
        icon: CheckCircle2,
        iconColor: '#16a34a',
    },
    error: {
        border: '#fca5a5',
        bg: 'linear-gradient(135deg, #fef2f2 0%, #fff1f2 100%)',
        color: '#7f1d1d',
        icon: AlertCircle,
        iconColor: '#dc2626',
    },
    warning: {
        border: '#fcd34d',
        bg: 'linear-gradient(135deg, #fffbeb 0%, #fefce8 100%)',
        color: '#78350f',
        icon: AlertCircle,
        iconColor: '#d97706',
    },
    info: {
        border: '#93c5fd',
        bg: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)',
        color: '#1e3a8a',
        icon: Info,
        iconColor: theme.colors.primary2,
    },
};

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const timers = useRef({});

    const remove = useCallback((id) => {
        setToasts((list) => list.filter((t) => t.id !== id));
        const t = timers.current[id];
        if (t) clearTimeout(t);
        delete timers.current[id];
    }, []);

    const push = useCallback(
        (message, variant = 'success', durationMs) => {
            const id = ++idSeq;
            const dur =
                durationMs ?? (variant === 'error' ? 10000 : variant === 'warning' ? 8000 : 6500);
            setToasts((list) => [...list.slice(-4), { id, message, variant }]);
            timers.current[id] = setTimeout(() => remove(id), dur);
            return id;
        },
        [remove]
    );

    const value = useMemo(
        () => ({
            success: (msg, dur) => push(String(msg), 'success', dur),
            error: (msg, dur) => push(String(msg), 'error', dur),
            warning: (msg, dur) => push(String(msg), 'warning', dur),
            info: (msg, dur) => push(String(msg), 'info', dur),
            dismiss: remove,
        }),
        [push, remove]
    );

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div
                className="medpont-toast-host"
                style={{
                    position: 'fixed',
                    top: 16,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    zIndex: 100050,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    width: 'min(440px, calc(100vw - 20px))',
                    pointerEvents: 'none',
                    fontFamily: 'Poppins, Segoe UI, system-ui, sans-serif',
                }}
            >
                {toasts.map((t) => {
                    const cfg = VARIANT_STYLES[t.variant] || VARIANT_STYLES.info;
                    const Icon = cfg.icon;
                    return (
                        <div
                            key={t.id}
                            role="alert"
                            className="medpont-toast-enter"
                            style={{
                                pointerEvents: 'auto',
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 12,
                                padding: '14px 16px',
                                borderRadius: 14,
                                border: `1px solid ${cfg.border}`,
                                background: cfg.bg,
                                color: cfg.color,
                                boxShadow: '0 18px 50px rgba(15, 23, 42, 0.18)',
                                fontSize: 14,
                                fontWeight: 600,
                                lineHeight: 1.45,
                            }}
                        >
                            <Icon size={22} color={cfg.iconColor} strokeWidth={2} style={{ flexShrink: 0, marginTop: 1 }} />
                            <div style={{ flex: 1, minWidth: 0 }}>{t.message}</div>
                            <button
                                type="button"
                                onClick={() => remove(t.id)}
                                aria-label="Fechar"
                                style={{
                                    flexShrink: 0,
                                    border: 'none',
                                    background: 'rgba(255,255,255,0.5)',
                                    borderRadius: 8,
                                    padding: 6,
                                    cursor: 'pointer',
                                    color: cfg.color,
                                    display: 'grid',
                                    placeItems: 'center',
                                }}
                            >
                                <X size={16} strokeWidth={2.5} />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) {
        return {
            success: () => {},
            error: () => {},
            warning: () => {},
            info: () => {},
            dismiss: () => {},
        };
    }
    return ctx;
}
