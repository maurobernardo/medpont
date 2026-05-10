const PDFDocument = require('pdfkit');
const fs = require('fs');

function hexToRgb01(hex) {
    const h = String(hex || '').replace('#', '');
    if (h.length !== 6) return [0.145, 0.388, 0.922];
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}

function mixWithWhite(hex, amount = 0.9) {
    const [r, g, b] = hexToRgb01(hex);
    return [r * (1 - amount) + amount, g * (1 - amount) + amount, b * (1 - amount) + amount];
}

function formatMz(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('pt-MZ', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * @param {object} opts.branding — nome, cor, endereco, telefone, logoPath? (path absoluto a PNG/JPG)
 */
function buildReciboPagamentoPdfBuffer(opts) {
    const { branding, receita, linhasMedicamentos } = opts;
    const primary = String(branding.cor || '#2563eb').trim();
    const [pr, pg, pb] = hexToRgb01(primary);
    const bgHeader = mixWithWhite(primary, 0.88);
    const rowTint = mixWithWhite(primary, 0.94);

    const doc = new PDFDocument({ size: 'A4', margin: 44, info: { Title: `Recibo — ${branding.nome}` } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    const done = new Promise((resolve, reject) => {
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
    });

    const left = doc.page.margins.left;
    const right = doc.page.width - doc.page.margins.right;
    const pageW = right - left;
    let y = doc.page.margins.top;

    /* Cabeçalho com identidade da farmácia — PDFKit: usar fillColor(r,g,b) 0..1 ou hex (#rrggbb), nunca string "rgb(...)" */
    const headerH = 78;
    doc.save();
    doc.roundedRect(left, y, pageW, headerH, 6).fill(...bgHeader);
    doc.strokeColor(pr, pg, pb).lineWidth(3).roundedRect(left, y, pageW, headerH, 6).stroke();
    doc.fillColor(pr, pg, pb);

    let titleX = left + 14;
    const lp = branding.logoPath;
    if (lp && typeof lp === 'string' && fs.existsSync(lp)) {
        try {
            doc.image(lp, left + 12, y + 10, { height: 56, width: 56, fit: [56, 56] });
            titleX = left + 78;
        } catch {
            /* ficheiro inválido */
        }
    }

    doc.fontSize(18).font('Helvetica-Bold').fillColor(pr, pg, pb).text(branding.nome, titleX, y + 16, {
        width: right - titleX - 14,
        lineBreak: true,
    });
    doc.fontSize(8.8).font('Helvetica').fillColor('#475569').text('Recibo de pagamento — MedPont (demonstração)', titleX, y + 42, {
        width: right - titleX - 14,
    });
    doc.restore();
    y += headerH + 16;

    doc.fontSize(9).font('Helvetica').fillColor('#64748b');
    if (branding.endereco) {
        doc.text(branding.endereco, left, y, { width: pageW });
        y = doc.y + 2;
    }
    if (branding.telefone) {
        doc.text(`Tel. ${branding.telefone}`, left, y, { width: pageW });
        y = doc.y + 4;
    }

    doc.moveTo(left, (y += 8)).lineTo(right, y).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
    y += 14;

    doc.fontSize(11).font('Helvetica-Bold').fillColor(pr, pg, pb).text('Dados do documento', left, y);
    y = doc.y + 6;
    doc.fontSize(8).font('Helvetica').fillColor('#64748b').text(`Emitido em ${formatMz(new Date().toISOString())}`, left, y);
    y = doc.y + 12;

    const half = pageW / 2 - 6;
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#64748b').text('Referência', left, y);
    doc.font('Helvetica').fillColor('#0f172a').text(`MP/RX/${receita.id}`, left, y + 10, { width: half });
    doc.font('Helvetica-Bold').fillColor('#64748b').text('Transação / venda', left + half + 12, y);
    doc.font('Helvetica').fillColor('#0f172a').text(String(receita.farmavida_venda_medpont_id ?? '—'), left + half + 12, y + 10, { width: half });
    y += 36;

    /* Destaque do valor — borda na cor da farmácia */
    const valBoxH = 68;
    doc.save();
    doc.roundedRect(left, y, pageW, valBoxH, 8).fill('#fffbeb');
    doc.strokeColor(pr, pg, pb).lineWidth(1.2).roundedRect(left, y, pageW, valBoxH, 8).stroke();
    doc.fillColor(pr, pg, pb).font('Helvetica-Bold').fontSize(9).text('Valor pago', left + 12, y + 10, { width: pageW - 24 });
    doc.fillColor('#0f172a').fontSize(16).text(
        `${Number(receita.valor_display || 0).toFixed(2)} ${receita.moeda_estimativa || 'MZN'}`,
        left + 12,
        y + 26,
        { width: pageW - 24 }
    );
    doc.font('Helvetica').fontSize(8).fillColor('#64748b').text(
        receita.pagamento_valor_registado != null
            ? 'Montante exacto registado neste pagamento.'
            : 'Montante por estimativa (receita antiga).',
        left + 12,
        y + 48,
        { width: pageW - 24 }
    );
    doc.restore();
    y += valBoxH + 14;

    doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b').text('Paciente', left, y);
    doc.font('Helvetica').fontSize(10).fillColor('#0f172a').text(receita.paciente || '—', left, y + 10, { width: half });
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b').text('Médico', left + half + 12, y);
    doc.font('Helvetica').fontSize(10).fillColor('#0f172a').text(receita.medico || '—', left + half + 12, y + 10, { width: half });
    y += 34;
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b').text('Data do pagamento', left, y);
    doc.font('Helvetica').fontSize(10).fillColor('#0f172a').text(formatMz(receita.pagamento_farmavida_em), left, y + 10);
    y += 36;

    doc.fontSize(10).font('Helvetica-Bold').fillColor(pr, pg, pb).text('Itens associados', left, y);
    y = doc.y + 8;

    const lista = Array.isArray(linhasMedicamentos) ? linhasMedicamentos : [];
    if (!lista.length) {
        doc.font('Helvetica').fontSize(9).fillColor('#334155').text(receita.medicamento || '—', left, y, { width: pageW });
        y = doc.y + 12;
    } else {
        lista.forEach((m, i) => {
            const nome = m.nome_medicamento || '—';
            const q = m.quantidade_total ?? m.quantidade_valorada ?? '—';
            const sub = m.subtotal_estimado != null ? Number(m.subtotal_estimado).toFixed(2) : null;
            const lh = 40;
            doc.save();
            doc.roundedRect(left, y, pageW, lh, 6).fill(...rowTint);
            doc.strokeColor('#e2e8f0').lineWidth(0.4).roundedRect(left, y, pageW, lh, 6).stroke();
            doc.restore();
            doc.font('Helvetica-Bold').fontSize(9).fillColor(pr, pg, pb).text(`${i + 1}. ${nome}`, left + 10, y + 8, { width: pageW - 20 });
            doc.font('Helvetica').fontSize(8).fillColor('#475569').text(`Qtd. ${q}${sub ? `  ·  ${sub} ${receita.moeda_estimativa || 'MZN'}` : ''}`, left + 10, y + 22, {
                width: pageW - 20,
            });
            y += lh + 6;
        });
    }

    y += 14;
    doc.moveTo(left, y).lineTo(right, y).strokeColor('#e2e8f0').stroke();
    y += 10;
    doc.fontSize(6.8).font('Helvetica').fillColor('#94a3b8').text(
        'Demonstração MedPont — não equivale a factura fiscal nem à liquidação no operador móvel/bancário. Comprovativo de registo interno.',
        left,
        y,
        { width: pageW, align: 'justify' }
    );

    doc.end();
    return done;
}

module.exports = { buildReciboPagamentoPdfBuffer };
