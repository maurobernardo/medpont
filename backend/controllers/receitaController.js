const fs = require('fs');
const db = require('../config/db');
const axios = require('axios');
const { persistirValoresFarmacia } = require('../utils/persistirFarmaciaValores');
const { buildReciboPagamentoPdfBuffer } = require('../utils/reciboPagamentoPdf');
const { farmaciasAtivas, farmaciaPorId } = require('../config/farmaciasParceiras');
const { encontrarMedicamento } = require('../utils/fuzzyMedMatch');
const farmaciasMetadadosLista = require('../config/farmacias');
require('dotenv').config();

const metaFarmaciaPortal = (id) => farmaciasMetadadosLista.farmaciaMetaPorId(id);

/** Valor gravado na farmácia ao receber a receita (alinha pagamento com POST pagamento-receita). */
const buscarValorCatalogadoFarmacia = async (farmacia, receitaExternaId) => {
    try {
        const headers = {};
        if (farmacia.token) headers['X-Integration-Token'] = farmacia.token;
        const url = `${farmacia.base}/integracao/medpont/receita-valor/${encodeURIComponent(String(receitaExternaId))}`;
        const r = await axios.get(url, { headers, timeout: 12000 });
        const v = r.data?.valor_catalogado_mzn;
        const num = v != null && v !== '' ? Number(v) : null;
        return {
            valor_catalogado_mzn: Number.isFinite(num) ? num : null,
            status: r.data?.status != null ? String(r.data.status) : null,
        };
    } catch {
        return null;
    }
};

const STATUS_VALIDOS_FARMAVIDA = ['Disponivel', 'Parcial', 'Indisponivel'];
const FARMAVIDA_ATIVO = String(process.env.FARMAVIDA_ENABLED || '').toLowerCase() === 'true';
const TAXA_MODERADORA_PUBLICA = Number.parseFloat(String(process.env.FARMACIA_PUBLICA_TAXA_MODERADORA || '5'));
const farmaciaHospitalarInternaId = () => String(process.env.FARMACIA_HOSPITALAR_INTERNA_ID || 'medpont_hospital').trim();
const farmaciaHospitalarInternaNome = () => String(process.env.FARMACIA_HOSPITALAR_INTERNA_NOME || 'Farmácia Hospitalar (interna)').trim();
let ultimoErroSync = { chave: '', em: 0 };

const scoreStatus = (status) => {
    if (status === 'Disponivel') return 3;
    if (status === 'Parcial') return 2;
    if (status === 'Indisponivel') return 1;
    return 0;
};

const agregarStatus = (rows) => {
    if (!rows?.length) return 'Pendente';
    let melhor = rows[0]?.status || 'Pendente';
    for (const r of rows) {
        if (scoreStatus(r.status) > scoreStatus(melhor)) melhor = r.status;
    }
    return melhor;
};

const mensagemErro = (err) => {
    if (!err) return 'Erro desconhecido';
    if (err.response?.data?.mensagem) return err.response.data.mensagem;
    if (err.response?.data?.message) return err.response.data.message;
    if (err.code && err.message) return `${err.code}: ${err.message}`;
    if (err.message) return err.message;
    try {
        return JSON.stringify(err);
    } catch {
        return String(err);
    }
};

const dbQuery = (sql, params = []) =>
    new Promise((resolve, reject) => {
        db.query(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
    });

const parseHorariosTextoLivre = (s) => {
    const raw = String(s || '').trim();
    if (!raw) return null;
    const parts = raw
        .split(/[,;]+/)
        .map((x) => x.trim())
        .filter(Boolean);
    if (!parts.length) return null;
    try {
        return JSON.stringify(parts);
    } catch {
        return null;
    }
};

const frequenciaFromLabel = (label) => {
    const l = String(label || '').trim();
    if (['1x por dia', '2x por dia', '3x por dia', '4x por dia'].includes(l)) {
        return { frequencia_tipo: 'horario_dia', frequencia_label: l, intervalo_horas: null };
    }
    if (l === 'De 6 em 6 horas') return { frequencia_tipo: 'intervalo_horas', frequencia_label: l, intervalo_horas: 6 };
    if (l === 'De 8 em 8 horas') return { frequencia_tipo: 'intervalo_horas', frequencia_label: l, intervalo_horas: 8 };
    if (l === 'De 12 em 12 horas') return { frequencia_tipo: 'intervalo_horas', frequencia_label: l, intervalo_horas: 12 };
    if (l === 'Conforme necessário') return { frequencia_tipo: 'condicionado', frequencia_label: l, intervalo_horas: null };
    return { frequencia_tipo: 'condicionado', frequencia_label: l || null, intervalo_horas: null };
};

const linhasEnvioAPartirDePayload = (payload) => {
    if (payload?.medicamentos && Array.isArray(payload.medicamentos) && payload.medicamentos.length) {
        return payload.medicamentos;
    }
    if (payload?.medicamento) {
        return [
            {
                nome_medicamento: payload.medicamento,
                dose_por_toma: payload.dosagem,
                dosagem: payload.dosagem,
                instrucoes_adicionais: payload.instrucoes,
                quantidade_total: payload.quantidade || 1,
                medicamento_ref_farmacia_id: payload.medicamento_ref_farmacia_id,
                medicamento_ref_id: payload.medicamento_ref_id,
                medicamento_id: payload.medicamento_id,
            },
        ];
    }
    return [];
};

const construirMedicamentosResolvidosFuzzy = (farmacia, catalogo, linhas) =>
    (linhas || []).map((item) => {
        const nomeOriginal = String(item.nome_medicamento || item.medicamento || '').trim();
        const match = encontrarMedicamento(nomeOriginal, catalogo);
        const resolved = match && match.id != null ? Number.parseInt(String(match.id), 10) : null;
        const hasId = Number.isFinite(resolved) && resolved > 0;
        const refFarm = item.medicamento_ref_farmacia_id != null ? String(item.medicamento_ref_farmacia_id).trim() : '';
        const refId = item.medicamento_ref_id != null ? Number.parseInt(String(item.medicamento_ref_id), 10) : null;
        let medicamento_id = hasId ? resolved : null;
        if (refFarm && refFarm === String(farmacia.id) && Number.isFinite(refId) && refId > 0) {
            medicamento_id = refId;
        }
        const nomeResolvido = match?.nome ? String(match.nome) : null;
        const qRaw = item.quantidade_total != null ? Number(item.quantidade_total) : Number(item.quantidade);
        const qtd = Number.isFinite(qRaw) && qRaw > 0 ? Math.round(qRaw) : 1;
        const row = {
            nome_medicamento: nomeOriginal || nomeResolvido || 'Medicamento',
            nome_resolvido: nomeResolvido || null,
            forma_farmaceutica: item.forma_farmaceutica || null,
            dosagem: item.dose_por_toma || item.dosagem || null,
            dose_por_toma: item.dose_por_toma || item.dosagem || null,
            frequencia_tipo: item.frequencia_tipo || null,
            horarios_dia: item.horarios_dia || null,
            via_administracao: item.via_administracao || null,
            condicao_toma: item.condicao_toma || null,
            duracao_dias: item.duracao_dias != null ? Number(item.duracao_dias) : null,
            quantidade_total: qtd,
            instrucoes: item.instrucoes_adicionais || item.instrucoes || null,
            instrucoes_adicionais: item.instrucoes_adicionais || item.instrucoes || null,
        };
        if (medicamento_id != null) row.medicamento_id = medicamento_id;
        return row;
    });

const normalizarTexto = (s) =>
    String(s || '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

const encontrarNoCatalogoPorId = (catalogo, medicamentoId) => {
    if (medicamentoId == null || medicamentoId === '') return null;
    const mid = Number.parseInt(String(medicamentoId), 10);
    if (!Number.isFinite(mid) || mid <= 0) return null;
    const lista = Array.isArray(catalogo) ? catalogo : [];
    return lista.find((m) => Number.parseInt(String(m?.id), 10) === mid) || null;
};

const encontrarNoCatalogo = (catalogo, nome) => {
    const alvo = normalizarTexto(nome);
    if (!alvo) return null;
    const lista = Array.isArray(catalogo) ? catalogo : [];

    // 1) match exacto
    const exato = lista.find((m) => normalizarTexto(m?.nome) === alvo);
    if (exato) return exato;

    // 2) prefixo (receita "Amoxicilina" → "Amoxicilina 250mg")
    const prefixo = lista.find((m) => normalizarTexto(m?.nome).startsWith(alvo));
    if (prefixo) return prefixo;

    // 3) contém (substring) se termo tiver tamanho razoável
    if (alvo.length >= 3) {
        return lista.find((m) => normalizarTexto(m?.nome).includes(alvo)) || null;
    }
    return null;
};

/** Remove sufixo tipo "(comprimido…)" vindo do catálogo agregado para cruzar com o nome na BD. */
const termosMatchHospitalar = (nomePedido) => {
    const alvo = normalizarTexto(nomePedido);
    if (!alvo) return [];
    const base = (() => {
        const i = alvo.indexOf('(');
        return i > 0 ? alvo.slice(0, i).trim() : alvo;
    })();
    return [...new Set([alvo, base].filter((t) => t && t.length > 0))];
};

/** Linhas do stock interno que correspondem ao nome pedido na receita (FEFO por validade). */
const linhasCorrespondentesHospitalar = (rows, nomePedido) => {
    const termos = termosMatchHospitalar(nomePedido);
    if (!termos.length) return [];
    return (rows || [])
        .filter((r) => {
            const n = normalizarTexto(r.nome);
            if (!n) return false;
            return termos.some(
                (alvo) => n === alvo || n.startsWith(alvo) || alvo.startsWith(n) || (alvo.length >= 3 && n.includes(alvo))
            );
        })
        .sort((a, b) => {
            const va = a.validade ? new Date(a.validade).getTime() : Number.POSITIVE_INFINITY;
            const vb = b.validade ? new Date(b.validade).getTime() : Number.POSITIVE_INFINITY;
            return va - vb;
        });
};

const stockTotalHospitalarParaNome = (rows, nomePedido) => {
    const candidatos = linhasCorrespondentesHospitalar(rows, nomePedido);
    return candidatos.reduce((acc, r) => acc + (Number(r.quantidade) || 0), 0);
};

/** Opção sintética: stock em `farmacia_hospitalar_medicamentos`; cobrança = taxa moderadora única. */
const calcularOpcaoFarmaciaHospitalarInterna = async (itensReceita, moedaFallback) => {
    const fid = farmaciaHospitalarInternaId();
    const fnome = farmaciaHospitalarInternaNome();
    let rows = [];
    try {
        rows = await dbQuery(
            `SELECT id, nome, quantidade, validade, preco_referencia
             FROM farmacia_hospitalar_medicamentos
             WHERE ativo = 1`,
            []
        );
    } catch {
        return {
            farmacia_id: fid,
            farmacia_nome: fnome,
            disponivel: false,
            nivel_disponibilidade: 'indisponivel',
            pode_pagar: false,
            preco: null,
            preco_original: null,
            taxa_moderadora: TAXA_MODERADORA_PUBLICA,
            farmacia_publica: true,
            farmacia_hospitalar_interna: true,
            stock: 0,
            medicamento_encontrado: null,
            moeda: moedaFallback || 'MZN',
            itens: [],
        };
    }

    const lista = Array.isArray(rows) ? rows : [];
    const itens = (itensReceita || []).map((it) => {
        const nome = it.nome_medicamento || it.medicamento || it.nome || '';
        const quantidade = Number(it.quantidade_valorada ?? it.quantidade_total ?? 1);
        const q = Number.isFinite(quantidade) && quantidade > 0 ? quantidade : 1;
        const stock = stockTotalHospitalarParaNome(lista, nome);
        const candidatos = linhasCorrespondentesHospitalar(lista, nome);
        const hit = candidatos[0] || null;
        const disponivel = candidatos.length > 0 && stock >= q;
        return {
            nome_pedido: nome,
            nome_encontrado: hit?.nome || null,
            medicamento_id: null,
            medicamento_id_encontrado: hit?.id != null ? Number.parseInt(String(hit.id), 10) : null,
            quantidade: q,
            stock,
            preco_unitario: null,
            subtotal: null,
            disponivel,
        };
    });

    const todosDisponiveis = itens.length > 0 && itens.every((x) => x.disponivel);
    const taxa =
        Number.isFinite(TAXA_MODERADORA_PUBLICA) && TAXA_MODERADORA_PUBLICA >= 0 ? TAXA_MODERADORA_PUBLICA : 5;
    const stockMin = itens.length ? Math.min(...itens.map((x) => Number(x.stock ?? 0))) : 0;

    return {
        farmacia_id: fid,
        farmacia_nome: fnome,
        disponivel: Boolean(todosDisponiveis),
        nivel_disponibilidade: todosDisponiveis ? 'completo' : 'indisponivel',
        pode_pagar: Boolean(todosDisponiveis && taxa > 0),
        preco: todosDisponiveis ? taxa : null,
        preco_original: null,
        taxa_moderadora: taxa,
        farmacia_publica: true,
        farmacia_hospitalar_interna: true,
        stock: Number.isFinite(stockMin) ? stockMin : 0,
        medicamento_encontrado: itens.length === 1 ? itens[0]?.nome_encontrado || null : null,
        moeda: moedaFallback || 'MZN',
        itens,
    };
};

/** Baixa stock na farmácia hospitalar (FEFO); falha se não houver quantidade suficiente. */
const decrementarStockFarmaciaHospitalar = async (itensReceita, ctx = {}) => {
    const { receitaId, pacienteId } = ctx;
    const rows = await dbQuery(
        `SELECT id, nome, quantidade, validade, lote FROM farmacia_hospitalar_medicamentos WHERE ativo = 1`,
        []
    );
    const working = (Array.isArray(rows) ? rows : []).map((r) => ({
        ...r,
        q: Number(r.quantidade) || 0,
    }));

    for (const it of itensReceita || []) {
        const nome = it.nome_medicamento || it.medicamento || it.nome || '';
        let remaining = Number(it.quantidade_valorada ?? it.quantidade_total ?? 1);
        if (!Number.isFinite(remaining) || remaining <= 0) remaining = 1;

        const candidatos = linhasCorrespondentesHospitalar(working, nome).filter((r) => (r.q || 0) > 0);
        for (const row of candidatos) {
            if (remaining <= 0) break;
            const take = Math.min(remaining, row.q || 0);
            if (take <= 0) continue;
            const resultado = await dbQuery(
                `UPDATE farmacia_hospitalar_medicamentos SET quantidade = quantidade - ? WHERE id = ? AND quantidade >= ?`,
                [take, row.id, take]
            );
            const ok = resultado && Number(resultado.affectedRows) > 0;
            if (!ok) throw new Error('Stock insuficiente na farmácia hospitalar.');
            row.q -= take;
            remaining -= take;
            if (receitaId != null) {
                await dbQuery(
                    `INSERT INTO farmacia_hospitalar_movimentos
                     (medicamento_id, receita_id, paciente_id, tipo, quantidade, nome_linha_receita, lote, observacao)
                     VALUES (?, ?, ?, 'dispensa', ?, ?, ?, ?)`,
                    [
                        row.id,
                        receitaId,
                        pacienteId != null ? pacienteId : null,
                        take,
                        nome.slice(0, 200),
                        row.lote || null,
                        'Dispensa após pagamento da taxa moderadora (portal do paciente).',
                    ]
                );
            }
        }
        if (remaining > 0) throw new Error('Stock insuficiente na farmácia hospitalar.');
    }
};

const calcularOpcaoFarmacia = async (farmacia, itensReceita, moedaFallback) => {
    try {
        const r = await axios.get(farmacia.catalogoUrl, { timeout: 12000 });
        const catalogo = Array.isArray(r.data) ? r.data : [];

        const itens = (itensReceita || []).map((it) => {
            const nome = it.nome_medicamento || it.medicamento || it.nome || '';
            const refFarmacia = it.medicamento_ref_farmacia_id != null ? String(it.medicamento_ref_farmacia_id) : null;
            const refId = it.medicamento_ref_id ?? null;
            const medicamentoId =
                refFarmacia && refFarmacia === String(farmacia.id)
                    ? refId
                    : it.farmavida_medicamento_id ?? it.medicamento_id ?? it.medicamentoId ?? null;
            const quantidade = Number(it.quantidade_total ?? it.quantidade_valorada ?? 1);
            const q = Number.isFinite(quantidade) && quantidade > 0 ? quantidade : 1;
            const hit = encontrarNoCatalogoPorId(catalogo, medicamentoId) || encontrarNoCatalogo(catalogo, nome);
            const stock = Number(hit?.quantidade ?? 0);
            const preco = Number(hit?.preco ?? 0);
            const hitOk = Boolean(
                hit && (hit.disponivel == null || Boolean(hit.disponivel)) && Number.isFinite(preco) && preco >= 0
            );

            const upeN = Number.parseInt(String(hit?.unidades_por_embalagem ?? ''), 10);
            const upe = Number.isFinite(upeN) && upeN > 1 ? upeN : null;
            let unidadesSolic;
            if (upe) {
                const embSolic = Math.max(1, q);
                unidadesSolic = embSolic * upe;
            } else {
                unidadesSolic = Math.max(1, q);
            }

            let statusLinha = 'Indisponivel';
            let unidadesValoradas = 0;
            if (hitOk && unidadesSolic > 0) {
                if (stock >= unidadesSolic) {
                    statusLinha = 'Disponivel';
                    unidadesValoradas = unidadesSolic;
                } else if (stock > 0) {
                    statusLinha = 'Parcial';
                    unidadesValoradas = stock;
                }
            }

            let subtotal = 0;
            if (hitOk && unidadesValoradas > 0) {
                if (upe) {
                    const embEfect = unidadesValoradas / upe;
                    subtotal = Math.round(embEfect * preco * 100) / 100;
                } else {
                    subtotal = Math.round(unidadesValoradas * preco * 100) / 100;
                }
            }

            let motivo_indisponivel = null;
            let detalhe_calculo = null;
            if (!hit) {
                motivo_indisponivel =
                    'Medicamento não encontrado no catálogo desta farmácia (tente outra farmácia ou contacte o balcão).';
            } else if (!hitOk) {
                motivo_indisponivel = 'Produto sem preço válido registado no catálogo.';
            } else if (statusLinha === 'Indisponivel') {
                motivo_indisponivel =
                    stock <= 0
                        ? 'Sem stock disponível nesta farmácia.'
                        : 'Stock insuficiente para cobrir a quantidade prescrita pelo médico.';
            } else if (statusLinha === 'Parcial') {
                motivo_indisponivel = `Stock parcial: existem ${stock} unidade(s) em stock; a receita solicita ${unidadesSolic} unidade(s) prescrita(s)${
                    upe ? ` (${q} embalagem(ns) × ${upe} un./emb.)` : ''
                }.`;
            }

            if (hitOk && unidadesValoradas > 0) {
                detalhe_calculo = upe
                    ? `${(unidadesValoradas / upe).toFixed(2)} emb. × ${preco.toFixed(2)} MZN (preço por embalagem) = ${subtotal.toFixed(2)} MZN`
                    : `${unidadesValoradas} un. × ${preco.toFixed(2)} MZN (preço por unidade) = ${subtotal.toFixed(2)} MZN`;
            }

            return {
                nome_pedido: nome,
                nome_encontrado: hit?.nome || null,
                medicamento_id: medicamentoId != null ? Number.parseInt(String(medicamentoId), 10) : null,
                medicamento_id_encontrado: hit?.id != null ? Number.parseInt(String(hit.id), 10) : null,
                quantidade_prescrita: q,
                quantidade_unidades_pedidas: unidadesSolic,
                quantidade_unidades_facturadas: unidadesValoradas,
                quantidade: q,
                stock: Number.isFinite(stock) ? stock : 0,
                preco_unitario: hitOk ? preco : null,
                preco_por_embalagem: upe ? true : false,
                subtotal,
                disponivel: statusLinha === 'Disponivel',
                status_linha: statusLinha,
                unidades_por_embalagem: upe,
                motivo_indisponivel,
                detalhe_calculo,
            };
        });

        let nivelDisponibilidade = 'indisponivel';
        if (itens.length) {
            const allD = itens.every((x) => x.status_linha === 'Disponivel');
            const allI = itens.every((x) => x.status_linha === 'Indisponivel');
            if (allD) nivelDisponibilidade = 'completo';
            else if (allI) nivelDisponibilidade = 'indisponivel';
            else nivelDisponibilidade = 'parcial';
        }

        const totalValorado = itens.reduce(
            (acc, x) => acc + (Number.isFinite(Number(x.subtotal)) ? Number(x.subtotal) : 0),
            0
        );
        const stockMin = itens.length ? Math.min(...itens.map((x) => Number(x.stock ?? 0))) : 0;

        const isPublica = Boolean(farmacia?.publica || farmacia?.hospitalar);
        let precoOriginal =
            nivelDisponibilidade !== 'indisponivel' && totalValorado > 0 ? totalValorado : null;

        let precoFinal = precoOriginal;
        if (
            isPublica &&
            nivelDisponibilidade === 'completo' &&
            Number.isFinite(TAXA_MODERADORA_PUBLICA) &&
            TAXA_MODERADORA_PUBLICA >= 0
        ) {
            precoFinal = TAXA_MODERADORA_PUBLICA;
        }

        const todosDisponiveis = nivelDisponibilidade === 'completo';
        const podePagar = precoFinal != null && Number(precoFinal) > 0;

        return {
            farmacia_id: farmacia.id,
            farmacia_nome: farmacia.nome,
            disponivel: Boolean(todosDisponiveis),
            nivel_disponibilidade: nivelDisponibilidade,
            pode_pagar: Boolean(podePagar),
            preco: precoFinal,
            preco_original: precoOriginal,
            taxa_moderadora: isPublica ? TAXA_MODERADORA_PUBLICA : null,
            farmacia_publica: isPublica,
            stock: Number.isFinite(stockMin) ? stockMin : 0,
            medicamento_encontrado: itens.length === 1 ? itens[0]?.nome_encontrado || null : null,
            moeda: moedaFallback || 'MZN',
            itens,
        };
    } catch {
        return {
            farmacia_id: farmacia.id,
            farmacia_nome: farmacia.nome,
            disponivel: false,
            nivel_disponibilidade: 'indisponivel',
            pode_pagar: false,
            preco: null,
            preco_original: null,
            taxa_moderadora: Boolean(farmacia?.publica || farmacia?.hospitalar) ? TAXA_MODERADORA_PUBLICA : null,
            farmacia_publica: Boolean(farmacia?.publica || farmacia?.hospitalar),
            stock: 0,
            medicamento_encontrado: null,
            moeda: moedaFallback || 'MZN',
            itens: [],
            offline: true,
        };
    }
};

/** Um POST à farmácia; devolve status agregado e linhas `{ status_item }`. */
const postReceitaCompletaFarmacia = async (farmacia, payload) => {
    const pl = payload && typeof payload === 'object' ? { ...payload } : payload;
    if (pl?.medicamentos && Array.isArray(pl.medicamentos)) {
        pl.medicamentos = pl.medicamentos.map((m) => {
            const row = { ...m };
            const refFarm = row.medicamento_ref_farmacia_id != null ? String(row.medicamento_ref_farmacia_id) : null;
            const refId = row.medicamento_ref_id ?? null;
            if (refFarm && refFarm === String(farmacia.id) && refId != null) {
                row.medicamento_id = refId;
            } else if (row.medicamento_id == null || row.medicamento_id === '') {
                delete row.medicamento_id;
            }
            delete row.medicamento_ref_farmacia_id;
            delete row.medicamento_ref_id;
            return row;
        });
    }
    const resposta = await axios.post(farmacia.receberReceitaUrl, pl, { timeout: 20000 });
    const st = resposta?.data?.status;
    const itens = Array.isArray(resposta?.data?.itens) ? resposta.data.itens : [];
    return {
        status: STATUS_VALIDOS_FARMAVIDA.includes(st) ? st : 'Pendente',
        itens,
        resposta: resposta?.data || null,
        farmacia_id: farmacia.id,
        farmacia_nome: farmacia.nome,
    };
};

const enviarReceitaParaTodasFarmacias = async (payload) => {
    const ativas = farmaciasAtivas();
    if (!FARMAVIDA_ATIVO || !ativas.length) return [];
    const linhasFonte = linhasEnvioAPartirDePayload(payload);
    const settled = await Promise.allSettled(
        ativas.map(async (farmacia) => {
            let catalogo = [];
            try {
                const r = await axios.get(farmacia.catalogoUrl, { timeout: 12000 });
                catalogo = Array.isArray(r.data) ? r.data : [];
            } catch {
                catalogo = [];
            }
            const medicamentos = construirMedicamentosResolvidosFuzzy(farmacia, catalogo, linhasFonte);
            const body = {
                receita_id: payload.receita_id,
                paciente: payload.paciente,
                diagnostico: payload.diagnostico != null ? payload.diagnostico : null,
                medicamentos,
            };
            if (!medicamentos.length && payload.medicamento) {
                body.medicamento = payload.medicamento;
                body.dosagem = payload.dosagem;
                body.instrucoes = payload.instrucoes;
                body.quantidade = payload.quantidade || 1;
                if (payload.medicamento_id != null) body.medicamento_id = payload.medicamento_id;
            }
            return postReceitaCompletaFarmacia(farmacia, body);
        })
    );
    return settled.map((s, idx) => {
        if (s.status === 'fulfilled') return s.value;
        const f = ativas[idx];
        return {
            status: 'Pendente',
            itens: [],
            resposta: null,
            farmacia_id: f.id,
            farmacia_nome: f.nome,
            erro: mensagemErro(s.reason),
        };
    });
};

const sincronizarReceitasPendentes = async () => {
    if (!FARMAVIDA_ATIVO || !farmaciasAtivas().length) {
        return { totalPendentes: 0, reenviadas: 0 };
    }
    const receitas = await new Promise((resolve, reject) => {
        db.query(
            `SELECT r.*, p.nome AS paciente FROM receitas r
             JOIN pacientes p ON r.paciente_id = p.id
             WHERE r.status = 'Pendente'`,
            (err, rows) => (err ? reject(err) : resolve(rows))
        );
    });

    let reenviadas = 0;
    for (const receita of receitas) {
        try {
            const itens = await new Promise((resolve) => {
                db.query(
                    `SELECT id, nome_medicamento, dose_por_toma, instrucoes_adicionais,
                            quantidade_total, farmavida_medicamento_id, medicamento_ref_farmacia_id, medicamento_ref_id, unidades_por_embalagem
                     FROM receita_medicamentos WHERE receita_id = ? ORDER BY id ASC`,
                    [receita.id],
                    (itemErr, rows) => resolve(itemErr ? [] : rows)
                );
            });

            let status = 'Pendente';
            if (itens.length) {
                try {
                    const medicamentosPayload = itens.map((item) => {
                        const upe = Number.parseInt(String(item.unidades_por_embalagem || ''), 10);
                        const unid = Number(item.quantidade_total) || 1;
                        const qEmb =
                            Number.isFinite(upe) && upe > 1
                                ? Math.max(1, Math.round(unid / upe))
                                : unid;
                        const row = {
                            nome_medicamento: item.nome_medicamento,
                            dosagem: item.dose_por_toma,
                            instrucoes: item.instrucoes_adicionais,
                            quantidade_total: qEmb,
                            medicamento_id: item.farmavida_medicamento_id || undefined,
                            medicamento_ref_farmacia_id: item.medicamento_ref_farmacia_id || undefined,
                            medicamento_ref_id: item.medicamento_ref_id || undefined,
                        };
                        if (Number.isFinite(upe) && upe > 1) row.unidades_por_embalagem = upe;
                        return row;
                    });
                    const respostas = await enviarReceitaParaTodasFarmacias({
                        receita_id: receita.id,
                        paciente: receita.paciente,
                        medicamentos: medicamentosPayload,
                    });
                    const principal = respostas
                        .filter((r) => STATUS_VALIDOS_FARMAVIDA.includes(r.status))
                        .sort((a, b) => scoreStatus(b.status) - scoreStatus(a.status))[0];
                    status = agregarStatus(respostas);
                    if (principal?.resposta) await persistirValoresFarmacia(receita.id, principal.resposta);
                    for (let i = 0; i < itens.length; i += 1) {
                        const fvLinha = principal?.itens?.[i];
                        const statusItem = fvLinha?.status_item && STATUS_VALIDOS_FARMAVIDA.includes(fvLinha.status_item)
                            ? fvLinha.status_item
                            : status;
                        await new Promise((resolve, reject) => {
                            db.query(
                                'UPDATE receita_medicamentos SET status_farmavida = ? WHERE id = ?',
                                [statusItem, itens[i].id],
                                (uErr) => (uErr ? reject(uErr) : resolve())
                            );
                        });
                    }
                } catch (bulkErr) {
                    status = 'Pendente';
                }
            } else {
                try {
                    const respostas = await enviarReceitaParaTodasFarmacias({
                        receita_id: receita.id,
                        paciente: receita.paciente,
                        medicamento: receita.medicamento,
                        dosagem: receita.dosagem,
                        instrucoes: receita.instrucoes,
                    });
                    const principal = respostas
                        .filter((r) => STATUS_VALIDOS_FARMAVIDA.includes(r.status))
                        .sort((a, b) => scoreStatus(b.status) - scoreStatus(a.status))[0];
                    status = agregarStatus(respostas);
                    if (principal?.resposta) await persistirValoresFarmacia(receita.id, principal.resposta);
                } catch (_) {
                    status = 'Pendente';
                }
            }

            await new Promise((resolve, reject) => {
                db.query(
                    'UPDATE receitas SET status=?, respondida_em=NOW() WHERE id=?',
                    [status, receita.id],
                    (err) => (err ? reject(err) : resolve())
                );
            });
            reenviadas++;
        } catch (e) {
            const detalhe = mensagemErro(e);
            const chave = `${receita.id}|${detalhe}`;
            const agora = Date.now();
            // Evita poluir o terminal repetindo o mesmo erro em cada ciclo.
            if (ultimoErroSync.chave !== chave || (agora - ultimoErroSync.em) > 300000) {
                console.error(`Erro ao reenviar receita ${receita.id}: ${detalhe}`);
                ultimoErroSync = { chave, em: agora };
            }
        }
    }
    return { totalPendentes: receitas.length, reenviadas };
};

// Listar todas as receitas
exports.listar = (req, res) => {
    const query = `
        SELECT r.id, r.medicamento, r.dosagem, r.instrucoes, r.status,
               r.enviada_em, r.respondida_em, r.valor_estimado_farmacia, r.moeda_estimativa,
               r.pagamento_farmavida_status, r.pagamento_farmavida_em,
               p.nome AS paciente,
               COALESCE(m.nome, 'Médico não identificado') AS medico,
               COALESCE(c.diagnostico, 'N/D') AS diagnostico,
               GROUP_CONCAT(rm.nome_medicamento SEPARATOR ', ') AS medicamentos_detalhados
        FROM receitas r
        JOIN pacientes p ON r.paciente_id = p.id
        LEFT JOIN medicos m ON r.medico_id = m.id
        LEFT JOIN consultas c ON r.consulta_id = c.id
        LEFT JOIN receita_medicamentos rm ON rm.receita_id = r.id
        GROUP BY r.id, r.medicamento, r.dosagem, r.instrucoes, r.status, r.enviada_em, r.respondida_em,
                 r.valor_estimado_farmacia, r.moeda_estimativa,
                 r.pagamento_farmavida_status, r.pagamento_farmavida_em,
                 p.nome, m.nome, c.diagnostico
        ORDER BY r.enviada_em DESC
    `;
    db.query(query, (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao listar receitas.' });
        res.json(resultados);
    });
};

// Buscar receita por ID
exports.buscarPorId = (req, res) => {
    const { id } = req.params;
    const query = `
        SELECT r.*, p.nome AS paciente, p.alergias,
               COALESCE(m.nome, 'Médico não identificado') AS medico, COALESCE(c.diagnostico, 'N/D') AS diagnostico
        FROM receitas r
        JOIN pacientes p ON r.paciente_id = p.id
        LEFT JOIN medicos m ON r.medico_id = m.id
        LEFT JOIN consultas c ON r.consulta_id = c.id
        WHERE r.id = ?
    `;
    db.query(query, [id], (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao buscar receita.' });
        if (resultados.length === 0) return res.status(404).json({ mensagem: 'Receita não encontrada.' });
        if (req.usuario?.tipo === 'paciente' && Number(resultados[0].paciente_id) !== Number(req.usuario.id)) {
            return res.status(403).json({ mensagem: 'Acesso negado a esta receita.' });
        }
        db.query(
            `SELECT nome_medicamento, forma_farmaceutica, dose_por_toma, frequencia_tipo, frequencia_label, horarios_dia, hora_especifica,
                    intervalo_horas, condicao_toma, via_administracao, duracao_dias, quantidade_total, unidades_por_embalagem, instrucoes_adicionais, status_farmavida,
                    preco_unitario_estimado, subtotal_estimado, quantidade_valorada
             FROM receita_medicamentos
             WHERE receita_id = ?
             ORDER BY id ASC`,
            [id],
            (detailErr, detalhes) => {
                if (detailErr) return res.json({ ...resultados[0], medicamentos: [] });
                res.json({ ...resultados[0], medicamentos: detalhes || [] });
            }
        );
    });
};

/** PDF com identidade da farmácia onde o paciente pagou (após pagamento registado). */
exports.reciboPagamentoPdf = async (req, res) => {
    if (req.usuario?.tipo !== 'paciente') {
        return res.status(403).json({ mensagem: 'Acesso negado.' });
    }
    const { id } = req.params;
    try {
        const rows = await dbQuery(
            `SELECT r.*, p.nome AS paciente,
                    COALESCE(m.nome, '—') AS medico
             FROM receitas r
             JOIN pacientes p ON p.id = r.paciente_id
             LEFT JOIN medicos m ON m.id = r.medico_id
             WHERE r.id = ?`,
            [id]
        );
        if (!rows.length) return res.status(404).json({ mensagem: 'Receita não encontrada.' });
        const rx = rows[0];
        if (Number(rx.paciente_id) !== Number(req.usuario.id)) {
            return res.status(403).json({ mensagem: 'Não tem permissão para esta receita.' });
        }
        if (String(rx.pagamento_farmavida_status) !== 'Pago') {
            return res.status(400).json({ mensagem: 'Emita o recibo após concluir o pagamento na farmácia.' });
        }

        const meds = await dbQuery(
            `SELECT nome_medicamento, quantidade_total, quantidade_valorada, subtotal_estimado
             FROM receita_medicamentos WHERE receita_id = ? ORDER BY id ASC`,
            [id]
        );

        const fid = rx.farmacia_escolhida_id;
        const meta = metaFarmaciaPortal(fid);
        const parceira = farmaciaPorId(fid);
        const hid = farmaciaHospitalarInternaId();
        /** Logotipo opcional por farmácia: ficheiro local (PNG/JPG), caminho absoluto no servidor MedPont (.env). */
        const RECIBO_LOGO_ENV_POR_ID = {
            farmavida: 'RECIBO_LOGO_FARMAVIDA',
            miqdada: 'RECIBO_LOGO_MIQDADA',
            crystal: 'RECIBO_LOGO_CRYSTAL',
            beijaflor: 'RECIBO_LOGO_BEIJAFLOR',
            premium: 'RECIBO_LOGO_PREMIUM',
        };
        let logoPath = null;
        const ek = RECIBO_LOGO_ENV_POR_ID[String(fid || '').trim().toLowerCase()];
        const envLogo = ek ? process.env[ek] : process.env.RECIBO_LOGO_PADRAO;
        if (envLogo) {
            const p = String(envLogo).trim();
            if (p && fs.existsSync(p)) logoPath = p;
        }

        const branding = {
            nome:
                meta?.nome ||
                parceira?.nome ||
                (String(fid || '') === String(hid) ? farmaciaHospitalarInternaNome() : 'Farmácia parceira MedPont'),
            cor: meta?.cor || '#2563eb',
            endereco: meta?.endereco || '',
            telefone: meta?.telefone || '',
            logoPath,
        };

        const valor_display =
            rx.pagamento_valor_registado != null && Number.isFinite(Number(rx.pagamento_valor_registado))
                ? Number(rx.pagamento_valor_registado)
                : rx.valor_estimado_farmacia != null && Number.isFinite(Number(rx.valor_estimado_farmacia))
                  ? Number(rx.valor_estimado_farmacia)
                  : 0;

        const buf = await buildReciboPagamentoPdfBuffer({
            branding,
            receita: { ...rx, paciente: rx.paciente, medico: rx.medico, valor_display },
            linhasMedicamentos: meds || [],
        });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="recibo-medpont-receita-${id}.pdf"`);
        return res.send(buf);
    } catch (e) {
        console.error('[reciboPagamentoPdf]', e);
        return res.status(500).json({ mensagem: 'Erro ao gerar o recibo em PDF.' });
    }
};

// Listar receitas por paciente
exports.buscarPorPaciente = (req, res) => {
    const { paciente_id } = req.params;
    const query = `
        SELECT r.id, r.medicamento, r.dosagem, r.status, r.enviada_em,
               m.nome AS medico
        FROM receitas r
        JOIN medicos m ON r.medico_id = m.id
        WHERE r.paciente_id = ?
        ORDER BY r.enviada_em DESC
    `;
    db.query(query, [paciente_id], (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao buscar receitas do paciente.' });
        res.json(resultados);
    });
};

// Criar receita e enviar automaticamente às farmácias parceiras
exports.criar = (req, res) => {
    const b = req.body || {};
    const {
        consulta_id,
        paciente_id,
        medico_id,
        medicamento,
        dosagem,
        instrucoes,
        medicamento_ref_farmacia_id,
        medicamento_ref_id,
        medicamento_id,
        quantidade,
    } = b;
    const medicamentosArr = Array.isArray(b.medicamentos) && b.medicamentos.length ? b.medicamentos : null;

    if (!consulta_id || !paciente_id || !medico_id) {
        return res.status(400).json({ mensagem: 'Dados da consulta incompletos.' });
    }

    let medicamentoResumo;
    let dosagemResumo;
    let instrucoesResumo;

    if (medicamentosArr) {
        if (!String(b.diagnostico_principal || '').trim()) {
            return res.status(400).json({ mensagem: 'Diagnóstico principal é obrigatório.' });
        }
        const nomes = medicamentosArr.map((m) => String(m.nome_medicamento || '').trim()).filter(Boolean);
        if (!nomes.length || medicamentosArr.some((m) => !String(m.dose_por_toma || '').trim())) {
            return res.status(400).json({ mensagem: 'Cada medicamento precisa de nome e dose por toma.' });
        }
        medicamentoResumo = nomes.join(', ');
        dosagemResumo = String(medicamentosArr[0].dose_por_toma || '').trim();
        instrucoesResumo =
            medicamentosArr.map((m) => m.instrucoes_adicionais).filter(Boolean).join('\n') ||
            b.notas_farmaceutico ||
            null;
    } else {
        medicamentoResumo = String(medicamento || '').trim();
        dosagemResumo = String(dosagem || '').trim();
        instrucoesResumo = instrucoes != null ? instrucoes : null;
        if (!medicamentoResumo || !dosagemResumo) {
        return res.status(400).json({ mensagem: 'Todos os campos obrigatórios devem ser preenchidos.' });
        }
    }

    const proxima =
        b.proxima_consulta && String(b.proxima_consulta).trim() ? String(b.proxima_consulta).trim().slice(0, 10) : null;
    const gravidade = b.gravidade != null ? String(b.gravidade).trim().slice(0, 24) : null;
    const tipoReceita = b.tipo_receita != null ? String(b.tipo_receita).trim().slice(0, 24) : null;
    const obsClinicas = b.observacoes_clinicas != null ? String(b.observacoes_clinicas) : null;
    const notasFarm = b.notas_farmaceutico != null ? String(b.notas_farmaceutico) : null;
    const diagPrincipal = b.diagnostico_principal != null ? String(b.diagnostico_principal).trim() : null;

    db.query('SELECT id, alergias, nome FROM pacientes WHERE id = ?', [paciente_id], async (err, resultados) => {
        if (err) return res.status(500).json({ mensagem: 'Erro ao verificar paciente.' });
        if (resultados.length === 0) return res.status(404).json({ mensagem: 'Paciente não encontrado.' });

        const paciente = resultados[0];
        const nomesAlergia = medicamentosArr
            ? medicamentosArr.map((m) => String(m.nome_medicamento || '').trim()).filter(Boolean)
            : [medicamentoResumo];

        // Checks clínicos (base) — alergias e duplicidade simples.
        const alertas = [];
        const alergiasTexto = paciente.alergias ? String(paciente.alergias).toLowerCase() : '';
        const alergiasEstruturadas = await (async () => {
            try {
                const rows = await dbQuery(
                    `SELECT alergeno, gravidade
                     FROM paciente_alergias
                     WHERE paciente_id = ?`,
                    [paciente_id]
                );
                return rows || [];
            } catch {
                return [];
            }
        })();

        const alergiasLista = alergiasEstruturadas.map((a) => ({
            alergeno: String(a.alergeno || '').toLowerCase().trim(),
            gravidade: a.gravidade ? String(a.gravidade) : null,
        }));

        const nomesLower = nomesAlergia.map((n) => String(n).toLowerCase());
        const repetidos = nomesLower.filter((n, i) => n && nomesLower.indexOf(n) !== i);
        if (repetidos.length) {
            alertas.push({ tipo: 'duplicidade', mensagem: `Medicamentos repetidos na receita: ${[...new Set(repetidos)].join(', ')}` });
        }

        for (const nome of nomesAlergia) {
            const n = String(nome || '').trim();
            if (!n) continue;
            const nl = n.toLowerCase();
            if (alergiasTexto && alergiasTexto.includes(nl)) {
                return res.status(400).json({
                    mensagem: `⚠️ ALERTA: O paciente ${paciente.nome} tem alergia registada a ${n}. Receita não emitida.`,
                });
            }
            const hit = alergiasLista.find((a) => a.alergeno && (nl.includes(a.alergeno) || a.alergeno.includes(nl)));
            if (hit) {
                const g = hit.gravidade || 'Moderada';
                if (g === 'Grave') {
                    return res.status(400).json({
                        mensagem: `⚠️ ALERTA: Alergia grave registada (${hit.alergeno}). Receita não emitida.`,
                    });
                }
                alertas.push({ tipo: 'alergia', mensagem: `Alergia registada: ${hit.alergeno} (${g}). Rever antes de emitir.` });
            }
        }

        db.query(
            `INSERT INTO receitas (consulta_id, paciente_id, medico_id, medicamento, dosagem, instrucoes, status,
             diagnostico_principal, observacoes_clinicas, gravidade, tipo_receita, proxima_consulta, notas_farmaceutico)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                consulta_id,
                paciente_id,
                medico_id,
                medicamentoResumo,
                dosagemResumo,
                instrucoesResumo,
                'Pendente',
                diagPrincipal || null,
                obsClinicas || null,
                gravidade,
                tipoReceita,
                proxima || null,
                notasFarm || null,
            ],
            async (errIns, resultado) => {
                if (errIns) return res.status(500).json({ mensagem: 'Erro ao criar receita.' });

                const receitaId = resultado.insertId;

                if (diagPrincipal && consulta_id) {
                    db.query(
                        'UPDATE consultas SET diagnostico = COALESCE(?, diagnostico) WHERE id = ?',
                        [diagPrincipal, consulta_id],
                        () => {}
                    );
                }

                if (medicamentosArr) {
                    const valueTuples = [];
                    const flatParams = [];
                    for (const m of medicamentosArr) {
                        const freq = frequenciaFromLabel(m.frequencia);
                        let horariosDb = parseHorariosTextoLivre(m.horarios);
                        if (horariosDb == null && m.horarios_dia) {
                            horariosDb =
                                typeof m.horarios_dia === 'string' ? m.horarios_dia : JSON.stringify(m.horarios_dia);
                        }
                        const qtot = Number.parseInt(String(m.quantidade_total ?? 1), 10);
                        const dur = m.duracao_dias != null ? Number.parseInt(String(m.duracao_dias), 10) : null;
                        const refF =
                            m.medicamento_ref_farmacia_id != null
                                ? String(m.medicamento_ref_farmacia_id).trim()
                                : m.catalogo_farmacia_id != null
                                  ? String(m.catalogo_farmacia_id).trim()
                                  : null;
                        const refM =
                            m.medicamento_ref_id != null
                                ? Number.parseInt(String(m.medicamento_ref_id), 10)
                                : m.catalogo_med_id != null
                                  ? Number.parseInt(String(m.catalogo_med_id), 10)
                                  : null;
                        valueTuples.push('(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
                        flatParams.push(
                            receitaId,
                            String(m.nome_medicamento || '').trim(),
                            m.forma_farmaceutica || null,
                            String(m.dose_por_toma || '').trim() || null,
                            freq.frequencia_tipo,
                            freq.frequencia_label,
                            horariosDb,
                            freq.intervalo_horas,
                            m.condicao_toma || null,
                            m.via_administracao || null,
                            Number.isFinite(dur) ? dur : null,
                            Number.isFinite(qtot) && qtot > 0 ? qtot : 1,
                            m.instrucoes_adicionais || null,
                            refF || null,
                            Number.isFinite(refM) && refM > 0 ? refM : null
                        );
                    }
                    try {
                        await dbQuery(
                            `INSERT INTO receita_medicamentos
                             (receita_id, nome_medicamento, forma_farmaceutica, dose_por_toma, frequencia_tipo, frequencia_label,
                              horarios_dia, intervalo_horas, condicao_toma, via_administracao, duracao_dias, quantidade_total, instrucoes_adicionais,
                              medicamento_ref_farmacia_id, medicamento_ref_id)
                             VALUES ${valueTuples.join(',')}`,
                            flatParams
                        );
                    } catch (eLinha) {
                        console.error('Erro ao inserir receita_medicamentos:', eLinha.message);
                        try {
                            await dbQuery('DELETE FROM receitas WHERE id = ?', [receitaId]);
                        } catch (eDel) {
                            console.error('Rollback receita após falha nas linhas:', eDel.message);
                        }
                        return res.status(500).json({
                            mensagem:
                                'Erro ao gravar os medicamentos da receita. Verifique os dados (nome, dose, quantidades) e tente novamente.',
                            detalhe: mensagemErro(eLinha),
                        });
                    }
                }

                try {
                    let fvBody = {
                        receita_id: receitaId,
                        paciente: paciente.nome,
                        diagnostico: diagPrincipal || null,
                    };
                    if (medicamentosArr) {
                        fvBody.medicamentos = medicamentosArr.map((m) => {
                            const freq = frequenciaFromLabel(m.frequencia);
                            const horariosJson = parseHorariosTextoLivre(m.horarios) || null;
                            const row = {
                                nome_medicamento: String(m.nome_medicamento || '').trim(),
                                forma_farmaceutica: m.forma_farmaceutica || null,
                                dose_por_toma: m.dose_por_toma,
                                dosagem: m.dose_por_toma,
                                frequencia_tipo: freq.frequencia_tipo,
                                frequencia_label: freq.frequencia_label,
                                horarios_dia: horariosJson,
                                intervalo_horas: freq.intervalo_horas,
                                via_administracao: m.via_administracao || null,
                                condicao_toma: m.condicao_toma || null,
                                duracao_dias: m.duracao_dias != null ? Number(m.duracao_dias) : null,
                                quantidade_total: Number.parseInt(String(m.quantidade_total ?? 1), 10) || 1,
                                instrucoes_adicionais: m.instrucoes_adicionais || null,
                                instrucoes: m.instrucoes_adicionais || null,
                            };
                            const refF =
                                m.medicamento_ref_farmacia_id != null
                                    ? String(m.medicamento_ref_farmacia_id).trim()
                                    : m.catalogo_farmacia_id != null
                                      ? String(m.catalogo_farmacia_id).trim()
                                      : '';
                            const refM =
                                m.medicamento_ref_id != null
                                    ? Number.parseInt(String(m.medicamento_ref_id), 10)
                                    : m.catalogo_med_id != null
                                      ? Number.parseInt(String(m.catalogo_med_id), 10)
                                      : NaN;
                            if (refF && Number.isFinite(refM) && refM > 0) {
                                row.medicamento_ref_farmacia_id = refF;
                                row.medicamento_ref_id = refM;
                            }
                            return row;
                        });
                    } else {
                        const qtdParsed = Number.parseInt(String(quantidade ?? 1), 10);
                        const qtdFv = Number.isFinite(qtdParsed) && qtdParsed > 0 ? qtdParsed : 1;
                        fvBody = {
                            ...fvBody,
                            medicamento: medicamentoResumo,
                            dosagem: dosagemResumo,
                            instrucoes: instrucoesResumo,
                            quantidade: qtdFv,
                        };
                        const refFid =
                            medicamento_ref_farmacia_id != null ? String(medicamento_ref_farmacia_id).trim() : '';
                        const refMid = Number.parseInt(String(medicamento_ref_id ?? ''), 10);
                        if (refFid && Number.isFinite(refMid) && refMid > 0) {
                            fvBody.medicamentos = [
                                {
                                    nome_medicamento: medicamentoResumo,
                                    dosagem: dosagemResumo,
                                    instrucoes: instrucoesResumo,
                                    quantidade_total: qtdFv,
                                    medicamento_ref_farmacia_id: refFid,
                                    medicamento_ref_id: refMid,
                                },
                            ];
                            delete fvBody.medicamento;
                            delete fvBody.dosagem;
                            delete fvBody.instrucoes;
                            delete fvBody.quantidade;
                        } else if (medicamento_id != null && medicamento_id !== '') {
                            const mid = Number.parseInt(String(medicamento_id), 10);
                            if (Number.isFinite(mid) && mid > 0) fvBody.medicamento_id = mid;
                        }
                    }
                    const respostas = await enviarReceitaParaTodasFarmacias(fvBody);
                    const principal = respostas
                        .filter((r) => STATUS_VALIDOS_FARMAVIDA.includes(r.status))
                        .sort((a, b) => scoreStatus(b.status) - scoreStatus(a.status))[0];
                    const statusFarma = agregarStatus(respostas);
                    if (principal?.resposta) await persistirValoresFarmacia(receitaId, principal.resposta);

                    db.query(
                        'UPDATE receitas SET status=?, respondida_em=NOW() WHERE id=?',
                        [statusFarma, receitaId],
                        (errUp) => {
                            if (errUp) console.error('Erro ao actualizar status da receita.');
                        }
                    );

                    res.status(201).json({
                        mensagem: 'Receita criada e enviada às farmácias parceiras com sucesso.',
                        receita_id: receitaId,
                        status_farmavida: statusFarma,
                        observacao: null,
                        alertas: alertas || [],
                    });
                } catch (erroAxios) {
                    console.error('Envio a farmácias:', erroAxios.message);
                    res.status(201).json({
                        mensagem: 'Receita criada. Farmácias indisponíveis — será sincronizado automaticamente.',
                        receita_id: receitaId,
                        status_farmavida: 'Pendente',
                        alertas: alertas || [],
                    });
                }
            }
        );
    });
};

/** Lista farmácias parceiras com disponibilidade/preço para esta receita, ordenado por preço. */
exports.opcoesFarmaciasReceita = async (req, res) => {
    if (req.usuario?.tipo !== 'paciente') {
        return res.status(403).json({ mensagem: 'Apenas pacientes podem consultar opções de farmácia.' });
    }
    const { id } = req.params;
    try {
        const rows = await dbQuery(
            `SELECT r.id, r.paciente_id, r.medicamento, r.moeda_estimativa, r.enviada_em,
                    r.diagnostico_principal, r.tipo_receita, r.notas_farmaceutico,
                    p.nome AS paciente_nome,
                    COALESCE(m.nome, 'Médico') AS medico_nome,
                    c.data_consulta,
                    COALESCE(r.diagnostico_principal, c.diagnostico) AS diagnostico_exibicao
             FROM receitas r
             JOIN pacientes p ON p.id = r.paciente_id
             LEFT JOIN medicos m ON m.id = r.medico_id
             LEFT JOIN consultas c ON c.id = r.consulta_id
             WHERE r.id = ?`,
            [id]
        );
        if (!rows.length) return res.status(404).json({ mensagem: 'Receita não encontrada.' });
        const rx = rows[0];
        if (Number(rx.paciente_id) !== Number(req.usuario.id)) {
            return res.status(403).json({ mensagem: 'Não tem permissão para esta receita.' });
        }

        const itens = await dbQuery(
            `SELECT nome_medicamento, dose_por_toma, instrucoes_adicionais, quantidade_total, quantidade_valorada,
                    forma_farmaceutica, via_administracao, duracao_dias, frequencia_label,
                    farmavida_medicamento_id, medicamento_ref_farmacia_id, medicamento_ref_id
             FROM receita_medicamentos
             WHERE receita_id = ?
             ORDER BY id ASC`,
            [id]
        );

        // Compatibilidade com receitas antigas (1 medicamento)
        const itensPedido = itens?.length
            ? itens
            : [
                  {
                      nome_medicamento: rx.medicamento,
                      quantidade_total: 1,
                      quantidade_valorada: null,
                      farmavida_medicamento_id: null,
                  },
              ];

        const opcaoHospital = await calcularOpcaoFarmaciaHospitalarInterna(itensPedido, rx.moeda_estimativa || 'MZN');
        const farmAtivas = farmaciasAtivas();
        const opcoesParceirasRaw = await Promise.all(
            farmAtivas.map((f) => calcularOpcaoFarmacia(f, itensPedido, rx.moeda_estimativa || 'MZN'))
        );
        const opcoesParceiras = await Promise.all(
            opcoesParceirasRaw.map(async (op, idx) => {
                const f = farmAtivas[idx];
                const cat = await buscarValorCatalogadoFarmacia(f, rx.id);
                if (
                    !cat ||
                    cat.valor_catalogado_mzn == null ||
                    !Number.isFinite(Number(cat.valor_catalogado_mzn)) ||
                    Number(cat.valor_catalogado_mzn) <= 0
                ) {
                    return op;
                }
                const v = Number(cat.valor_catalogado_mzn);
                const st = String(cat.status || '');
                if (op.farmacia_publica) {
                    return {
                        ...op,
                        valor_catalogado_farmacia: v,
                        status_na_farmacia: st,
                        nota_valor_catalogo:
                            'Valor de referência na farmácia. Em farmácias com taxa moderadora o montante final pode seguir regra própria.',
                    };
                }
                if (st === 'Indisponivel') {
                    return {
                        ...op,
                        valor_catalogado_farmacia: v,
                        status_na_farmacia: st,
                        pode_pagar: false,
                        preco: v,
                        preco_original: v,
                        nivel_disponibilidade: 'indisponivel',
                        disponivel: false,
                    };
                }
                const nivel =
                    st === 'Disponivel' ? 'completo' : st === 'Parcial' ? 'parcial' : op.nivel_disponibilidade;
                return {
                    ...op,
                    valor_catalogado_farmacia: v,
                    status_na_farmacia: st,
                    preco: v,
                    preco_original: v,
                    pode_pagar: true,
                    pagamento_alinhado_catalogo: true,
                    nivel_disponibilidade: nivel,
                    disponivel: nivel === 'completo',
                };
            })
        );

        const rankNivel = (o) => {
            const n = o.nivel_disponibilidade;
            if (n === 'completo') return 0;
            if (n === 'parcial') return 1;
            return 2;
        };
        const enrichMeta = (o) => {
            const meta = metaFarmaciaPortal(o.farmacia_id);
            return {
                ...o,
                endereco: meta?.endereco || null,
                telefone: meta?.telefone || null,
                cor_marca: meta?.cor || null,
            };
        };
        const parceirasOrdenadas = opcoesParceiras.map(enrichMeta).sort((a, b) => {
            const dr = rankNivel(a) - rankNivel(b);
            if (dr !== 0) return dr;
            if (a.preco == null && b.preco == null) return 0;
            if (a.preco == null) return 1;
            if (b.preco == null) return -1;
            return a.preco - b.preco;
        });
        const opcaoHospitalEnr = enrichMeta(opcaoHospital);
        const opcoes = [opcaoHospitalEnr, ...parceirasOrdenadas];
        const completosComPreco = opcoes.filter((o) => o.nivel_disponibilidade === 'completo' && o.preco != null);
        const maisBarato = completosComPreco.slice().sort((a, b) => a.preco - b.preco)[0];
        const opcoesComBadges = opcoes.map((o) => ({
            ...o,
            badge_mais_barato: Boolean(
                maisBarato && o.farmacia_id === maisBarato.farmacia_id && o.nivel_disponibilidade === 'completo'
            ),
            badge_tudo_disponivel: o.nivel_disponibilidade === 'completo',
        }));

        return res.json({
            receita_id: rx.id,
            medicamento: rx.medicamento,
            paciente_nome: rx.paciente_nome,
            medico_nome: rx.medico_nome,
            data_consulta: rx.data_consulta,
            enviada_em: rx.enviada_em,
            diagnostico: rx.diagnostico_exibicao,
            tipo_receita: rx.tipo_receita,
            notas_farmaceutico: rx.notas_farmaceutico,
            medicamentos_linhas: itens,
            itens: itensPedido.map((x) => ({
                nome_medicamento: x.nome_medicamento,
                quantidade: Number(x.quantidade_total ?? x.quantidade_valorada ?? 1) || 1,
            })),
            opcoes: opcoesComBadges,
        });
    } catch (e) {
        return res.status(500).json({ mensagem: 'Erro ao carregar receita.', detalhe: mensagemErro(e) });
    }
};

/** Paciente paga valor estimado; MedPont regista no FarmaVida (vendas_medpont) para o dashboard do farmacêutico. */
exports.pagarFarmavidaReceita = async (req, res) => {
    if (req.usuario?.tipo !== 'paciente') {
        return res.status(403).json({ mensagem: 'Apenas pacientes podem usar este pagamento.' });
    }
    const { id } = req.params;
    const ativo = String(process.env.FARMAVIDA_ENABLED || '').toLowerCase() === 'true';
    const farmaciaIdPedido = String(req.body?.farmacia_id || '').trim();
    const eFarmaciaHospitalInterna = farmaciaIdPedido === farmaciaHospitalarInternaId();

    try {
        const rows = await dbQuery(
            `SELECT r.id, r.paciente_id, r.status, r.medicamento, r.moeda_estimativa,
                    r.pagamento_farmavida_status, p.nome AS paciente_nome
             FROM receitas r
             JOIN pacientes p ON p.id = r.paciente_id
             WHERE r.id = ?`,
            [id]
        );
        if (!rows.length) return res.status(404).json({ mensagem: 'Receita não encontrada.' });
        const rx = rows[0];
        if (Number(rx.paciente_id) !== Number(req.usuario.id)) {
            return res.status(403).json({ mensagem: 'Não tem permissão para esta receita.' });
        }
        if (rx.pagamento_farmavida_status === 'Pago') {
            return res.status(400).json({ mensagem: 'Esta receita já foi paga.' });
        }
        if (!eFarmaciaHospitalInterna && !ativo) {
            return res.status(503).json({ mensagem: 'Integração com a farmácia desactivada.' });
        }

        const itens = await dbQuery(
            `SELECT nome_medicamento, quantidade_total, quantidade_valorada,
                    farmavida_medicamento_id, medicamento_ref_farmacia_id, medicamento_ref_id
             FROM receita_medicamentos
             WHERE receita_id = ?
             ORDER BY id ASC`,
            [id]
        );
        const itensPedido = itens?.length
            ? itens
            : [
                  {
                      nome_medicamento: rx.medicamento,
                      quantidade_total: 1,
                      quantidade_valorada: null,
                      farmavida_medicamento_id: null,
                  },
              ];

        if (eFarmaciaHospitalInterna) {
            let opcaoHospital;
            try {
                opcaoHospital = await calcularOpcaoFarmaciaHospitalarInterna(itensPedido, rx.moeda_estimativa || 'MZN');
            } catch (errH) {
                return res.status(500).json({ mensagem: 'Erro ao validar stock da farmácia hospitalar.', detalhe: mensagemErro(errH) });
            }
            if (!opcaoHospital.disponivel || opcaoHospital.preco == null || !(opcaoHospital.preco > 0)) {
                return res.status(400).json({
                    mensagem: 'A farmácia hospitalar não tem stock suficiente para esta receita.',
                    farmacia_id: farmaciaHospitalarInternaId(),
                    farmacia_nome: farmaciaHospitalarInternaNome(),
                    itens: opcaoHospital.itens || [],
                });
            }
            const valorCobrado = Number(opcaoHospital.preco);
            try {
                await decrementarStockFarmaciaHospitalar(itensPedido, {
                    receitaId: Number(id),
                    pacienteId: Number(req.usuario.id),
                });
            } catch (deErr) {
                return res.status(409).json({
                    mensagem: deErr.message || 'Não foi possível concluir a dispensa — stock alterado. Tente novamente.',
                    farmacia_id: farmaciaHospitalarInternaId(),
                });
            }
            db.query(
                `UPDATE receitas SET pagamento_farmavida_status='Pago', pagamento_farmavida_em=NOW(),
                 farmavida_venda_medpont_id=NULL, pagamento_valor_registado=? WHERE id=? AND paciente_id=?`,
                [valorCobrado, id, req.usuario.id],
                (uerr) => {
                    if (uerr) console.error('[pagar-hospital-interno] UPDATE receitas:', uerr.message);
                    return res.status(201).json({
                        mensagem: 'Taxa moderadora registada. Dispensa na farmácia hospitalar concluída.',
                        valor: valorCobrado,
                        taxa_moderadora: opcaoHospital.taxa_moderadora,
                        farmacia_publica: true,
                        farmacia_hospitalar_interna: true,
                        moeda: rx.moeda_estimativa || 'MZN',
                        farmacia_id: farmaciaHospitalarInternaId(),
                        farmacia_nome: farmaciaHospitalarInternaNome(),
                    });
                }
            );
            return;
        }

        const farmaciaEscolhida = farmaciaPorId(req.body?.farmacia_id) || farmaciasAtivas()[0];
        if (!farmaciaEscolhida) {
            return res.status(503).json({ mensagem: 'Nenhuma farmácia parceira activa para processar pagamento.' });
        }

        const opcao = await calcularOpcaoFarmacia(farmaciaEscolhida, itensPedido, rx.moeda_estimativa || 'MZN');
        if (!opcao.pode_pagar || opcao.preco == null || !(opcao.preco > 0)) {
            return res.status(400).json({
                mensagem: 'A farmácia escolhida não tem stock/preço para processar este pagamento.',
                farmacia_id: farmaciaEscolhida.id,
                farmacia_nome: farmaciaEscolhida.nome,
                itens: opcao.itens || [],
            });
        }

        const metaF = metaFarmaciaPortal(farmaciaEscolhida.id);
        const medsDisp = (opcao.itens || [])
            .filter((i) => i.status_linha === 'Disponivel' || i.status_linha === 'Parcial')
            .map((i) => ({
                nome: i.nome_pedido,
                status_linha: i.status_linha,
                subtotal: i.subtotal,
                detalhe_calculo: i.detalhe_calculo || null,
            }));
        const medsInd = (opcao.itens || [])
            .filter((i) => i.status_linha === 'Indisponivel')
            .map((i) => ({ nome: i.nome_pedido, motivo: i.motivo_indisponivel || null }));

        const headers = { 'Content-Type': 'application/json' };
        if (farmaciaEscolhida.token) headers['X-Integration-Token'] = farmaciaEscolhida.token;

        const catPagamentoPre = await buscarValorCatalogadoFarmacia(farmaciaEscolhida, rx.id);
        let valorCobrado = Number(opcao.preco);
        if (
            catPagamentoPre &&
            catPagamentoPre.valor_catalogado_mzn != null &&
            Number.isFinite(Number(catPagamentoPre.valor_catalogado_mzn)) &&
            Number(catPagamentoPre.valor_catalogado_mzn) > 0 &&
            String(catPagamentoPre.status || '') !== 'Indisponivel' &&
            !opcao.farmacia_publica
        ) {
            valorCobrado = Number(catPagamentoPre.valor_catalogado_mzn);
        }

        try {
            const fv = await axios.post(
                farmaciaEscolhida.pagarReceitaUrl,
                {
                    receita_id: String(rx.id),
                    valor: valorCobrado,
                    paciente_nome: rx.paciente_nome,
                },
                { headers, timeout: 20000 }
            );
            const vendaId = fv.data?.venda_id;
            db.query(
                `UPDATE receitas SET pagamento_farmavida_status='Pago', pagamento_farmavida_em=NOW(),
                 farmavida_venda_medpont_id=?, farmacia_escolhida_id=?, pagamento_valor_registado=? WHERE id=? AND paciente_id=?`,
                [vendaId != null ? vendaId : null, farmaciaEscolhida.id, valorCobrado, id, req.usuario.id],
                (uerr) => {
                    if (uerr) console.error('[pagar-farmavida] UPDATE receitas:', uerr.message);
                    return res.status(201).json({
                        mensagem: fv.data?.mensagem || 'Pagamento registado na farmácia.',
                        venda_farmavida_id: vendaId,
                        numero_transacao: vendaId != null ? String(vendaId) : null,
                        valor: valorCobrado,
                        taxa_moderadora: opcao.taxa_moderadora,
                        farmacia_publica: opcao.farmacia_publica,
                        moeda: rx.moeda_estimativa || 'MZN',
                        farmacia_id: farmaciaEscolhida.id,
                        farmacia_nome: farmaciaEscolhida.nome,
                        endereco: metaF?.endereco || null,
                        telefone: metaF?.telefone || null,
                        medicamentos_disponiveis: medsDisp,
                        medicamentos_indisponiveis: medsInd,
                        nivel_disponibilidade: opcao.nivel_disponibilidade,
                    });
                }
            );
        } catch (e) {
            if (e.response?.status === 409) {
                const vid = e.response.data?.venda_id;
                db.query(
                    `UPDATE receitas SET pagamento_farmavida_status='Pago', pagamento_farmavida_em=NOW(),
                     farmavida_venda_medpont_id=COALESCE(?, farmavida_venda_medpont_id),
                     farmacia_escolhida_id=?, pagamento_valor_registado=? WHERE id=? AND paciente_id=?`,
                    [vid != null ? vid : null, farmaciaEscolhida.id, valorCobrado, id, req.usuario.id],
                    () =>
                        res.status(200).json({
                            mensagem: e.response.data?.mensagem || 'Pagamento já estava registado na farmácia.',
                            venda_farmavida_id: vid,
                            numero_transacao: vid != null ? String(vid) : null,
                            valor: valorCobrado,
                            ja_existia: true,
                            farmacia_id: farmaciaEscolhida.id,
                            farmacia_nome: farmaciaEscolhida.nome,
                            endereco: metaF?.endereco || null,
                            telefone: metaF?.telefone || null,
                            medicamentos_disponiveis: medsDisp,
                            medicamentos_indisponiveis: medsInd,
                        })
                );
                return;
            }
            const st = e.response?.status || 502;
            return res.status(st).json({
                mensagem: mensagemErro(e),
                detalhe: e.response?.data || null,
            });
        }
    } catch (e) {
        return res.status(500).json({ mensagem: 'Erro ao processar pagamento.', detalhe: mensagemErro(e) });
    }
};

// Actualizar status da receita (chamado pelo FarmaVida)
exports.actualizarStatus = (req, res) => {
    const { id } = req.params;
    const { status, observacao } = req.body;

    const statusValidos = ['Pendente', 'Disponivel', 'Parcial', 'Indisponivel', 'Dispensado'];
    if (!statusValidos.includes(status)) {
        return res.status(400).json({ mensagem: 'Status inválido.' });
    }

    db.query(
        'UPDATE receitas SET status=?, respondida_em=NOW() WHERE id=?',
        [status, id],
        (err, resultado) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao actualizar status.' });
            if (resultado.affectedRows === 0) return res.status(404).json({ mensagem: 'Receita não encontrada.' });
            res.json({ mensagem: `Status da receita actualizado para ${status}.` });
        }
    );
};

// Reenviar receitas pendentes ao FarmaVida (sincronização automática)
exports.reenviarPendentes = async (req, res) => {
    try {
        const { totalPendentes, reenviadas } = await sincronizarReceitasPendentes();
        if (!totalPendentes) return res.json({ mensagem: 'Nenhuma receita pendente.' });
        res.json({ mensagem: `${reenviadas} receita(s) reenviada(s) ao FarmaVida.` });
    } catch (err) {
        res.status(500).json({ mensagem: 'Erro ao buscar receitas pendentes.' });
    }
};

exports.debugUltima = (req, res) => {
                    db.query(
        `SELECT r.id, r.consulta_id, r.paciente_id, r.medico_id, r.medicamento, r.dosagem, r.status, r.enviada_em, r.respondida_em,
                p.nome AS paciente, COALESCE(m.nome, 'Médico não identificado') AS medico
         FROM receitas r
         JOIN pacientes p ON p.id = r.paciente_id
         LEFT JOIN medicos m ON m.id = r.medico_id
         ORDER BY r.id DESC
         LIMIT 1`,
        (err, rows) => {
            if (err) return res.status(500).json({ mensagem: 'Erro ao consultar última receita.', erro: err.message });
            if (!rows.length) return res.json({ mensagem: 'Nenhuma receita encontrada.', receita: null, itens: [] });
            const receita = rows[0];
            db.query(
                `SELECT id, nome_medicamento, forma_farmaceutica, dose_por_toma, frequencia_tipo, horarios_dia, hora_especifica,
                        intervalo_horas, condicao_toma, via_administracao, duracao_dias, quantidade_total, instrucoes_adicionais, status_farmavida
                 FROM receita_medicamentos
                 WHERE receita_id = ?
                 ORDER BY id ASC`,
                [receita.id],
                (err2, itens) => {
                    if (err2) return res.status(500).json({ mensagem: 'Erro ao consultar itens da última receita.', erro: err2.message, receita });
                    res.json({ receita, itens: itens || [], total_itens: (itens || []).length });
                }
            );
        }
    );
};

exports.reenviarPendentesInterno = sincronizarReceitasPendentes;