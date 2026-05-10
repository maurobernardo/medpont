/** Carteira móvel MZ — prefixos e PIN (demonstração), alinhado às farmácias. */
export const MOVEL_PAGAMENTO_CFG = {
    emola: {
        pinDigits: 6,
        prefixes: ['86', '87'],
        hint: 'Movitel: 9 dígitos começando por 86 ou 87. PIN: 6 dígitos.',
        placeholder: '87xxxxxxx',
    },
    mpesa: {
        pinDigits: 4,
        prefixes: ['84', '85'],
        hint: 'M-Pesa: 9 dígitos começando por 84 ou 85. PIN: 4 dígitos.',
        placeholder: '84xxxxxxx',
    },
    mkesh: {
        pinDigits: 4,
        prefixes: ['82', '83'],
        hint: 'mKesh: 9 dígitos começando por 82 ou 83. PIN: 4 dígitos.',
        placeholder: '82xxxxxxx',
    },
};

export function normalizarDigitosTelefoneMz(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.startsWith('00258')) d = d.slice(5);
    else if (d.startsWith('258')) d = d.slice(3);
    return d;
}

export function validarLinhaMovel(metodoId, telefone, pin) {
    const cfg = MOVEL_PAGAMENTO_CFG[metodoId];
    if (!cfg) return { ok: false, mensagem: 'Seleccione o operador.' };
    const n = normalizarDigitosTelefoneMz(telefone);
    if (n.length !== 9) {
        return { ok: false, mensagem: 'Indique o número com 9 dígitos (formato nacional).' };
    }
    if (!cfg.prefixes.some((p) => n.startsWith(p))) {
        return {
            ok: false,
            mensagem: `Número inválido para este operador — deve começar por ${cfg.prefixes.join(' ou ')}.`,
        };
    }
    const pinStr = String(pin || '');
    if (!/^\d+$/.test(pinStr) || pinStr.length !== cfg.pinDigits) {
        return { ok: false, mensagem: `PIN: exatamente ${cfg.pinDigits} dígitos para este operador.` };
    }
    return { ok: true };
}
