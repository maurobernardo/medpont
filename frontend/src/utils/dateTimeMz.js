/** Moçambique: Central Africa Time (UTC+2), sem horário de verão. */
export const TZ_MOZ = 'Africa/Maputo';

export function formatDateMz(iso, opts = {}) {
    if (!iso) return '—';
    const t = new Date(iso);
    if (Number.isNaN(t.getTime())) return '—';
    return t.toLocaleDateString('pt-MZ', { timeZone: TZ_MOZ, ...opts });
}

export function formatDateTimeMz(iso, opts = {}) {
    if (!iso) return '—';
    const t = new Date(iso);
    if (Number.isNaN(t.getTime())) return '—';
    return t.toLocaleString('pt-MZ', { timeZone: TZ_MOZ, ...opts });
}
