# Fluxos da Integracao com Codigo (MedPont <-> FarmaVida)

Este documento responde diretamente ao pedido:
**"em cada fluxo, qual e o codigo que faz isso"**.

> Nota: os numeros de linha abaixo referem-se ao estado atual dos ficheiros no projeto.

---

## Fluxo A — O medico cria uma receita

### 1) Medico cria receita no MedPont
**Ficheiro:** `backend/controllers/receitaController.js`  
**Linhas:** `L221-L255`

```js
exports.criar = (req, res) => {
  // valida campos...
  db.query(
    'INSERT INTO receitas (...) VALUES (...)',
    [..., 'Pendente'],
    async (err, resultado) => {
      const receitaId = resultado.insertId;
      // ...
    }
  );
};
```

### 2) MedPont envia receita para FarmaVida
**Ficheiro:** `backend/controllers/receitaController.js`  
**Linhas:** `L256-L273`

```js
const fvBody = { receita_id: receitaId, paciente: paciente.nome, medicamento, dosagem, instrucoes, quantidade: qtdFv };
const { status: statusFarma, resposta } = await postReceitaCompletaFarmaVida(fvBody);
if (resposta) await persistirValoresFarmacia(receitaId, resposta);
```

### 3) FarmaVida verifica stock e calcula valor
**Ficheiro:** `sistemas/farmavida/backend/app.py`  
**Linhas:** `L896-L1033` (`/api/receitas/receber`)

```python
status_item = "Disponivel" if disponivel >= unidades_solic > 0 else ("Parcial" if disponivel > 0 else "Indisponivel")
subtotal = ...
valor_total_mzn = round(sum(i["subtotal_mzn"] for i in itens_out), 2)
status_final = status_por_itens(statuses)
query("UPDATE receitas_recebidas SET status=%s, valor_catalogado_mzn=%s WHERE id=%s", (status_final, valor_total_mzn, receita_id))
```

### 4) MedPont guarda resultado (disponivel/parcial/indisponivel)
**Ficheiro:** `backend/controllers/receitaController.js`  
**Linhas:** `L272-L282`

```js
const { status: statusFarma, resposta } = await postReceitaCompletaFarmaVida(fvBody);
if (resposta) await persistirValoresFarmacia(receitaId, resposta);
db.query('UPDATE receitas SET status=?, respondida_em=NOW() WHERE id=?', [statusFarma, receitaId], ...);
```

### 5) Paciente ve receita + valor estimado no portal
**Backend de dados:** `backend/controllers/pacienteController.js` (`L175-L191`)  
**Frontend de exibicao:** `frontend/src/pages/paciente/PacientePortal.jsx` (`L454-L461`)

```js
// backend
SELECT ... r.status, r.valor_estimado_farmacia, r.moeda_estimativa ...

// frontend
{formatarValorFarmacia(r.valor_estimado_farmacia, r.moeda_estimativa) && (
  <>Estimativa na farmácia (FarmaVida): {formatarValorFarmacia(...)} </>
)}
```

---

## Fluxo B — O paciente paga a receita

### 1) Paciente clica em "Pagar" no portal
**Ficheiro:** `frontend/src/pages/paciente/PacientePortal.jsx`  
**Linhas:** `L466-L474`

```jsx
{podePagarFarmacia(r) && (
  <button onClick={() => navigate(`/paciente/pagamento-farmacia/${r.id}`)}>
    Pagar na farmácia
  </button>
)}
```

### 2) Tela de pagamento chama endpoint de pagamento do MedPont
**Ficheiro:** `frontend/src/pages/paciente/PagamentoFarmaciaReceita.jsx`  
**Linhas:** `L105-L115`

```js
const res = await api.post(
  `/receitas/${receitaId}/pagar-farmavida`,
  { metodo_pagamento: metodo },
  auth
);
```

### 3) MedPont valida regras da receita/paciente
**Ficheiro:** `backend/controllers/receitaController.js`  
**Linhas:** `L306-L343`

```js
if (req.usuario?.tipo !== 'paciente') ...
if (Number(rx.paciente_id) !== Number(req.usuario.id)) ...
if (rx.pagamento_farmavida_status === 'Pago') ...
if (rx.status === 'Indisponivel') ...
if (!Number.isFinite(valor) || valor <= 0) ...
```

### 4) MedPont envia pagamento para FarmaVida
**Ficheiro:** `backend/controllers/receitaController.js`  
**Linhas:** `L345-L356`

```js
const url = `${String(base).replace(/\/$/, '')}/integracao/medpont/pagamento-receita`;
const fv = await axios.post(url, { receita_id: String(rx.id), valor, paciente_nome: rx.paciente_nome }, { headers, timeout: 20000 });
```

### 5) FarmaVida valida valor e regista venda
**Ficheiro:** `sistemas/farmavida/backend/app.py`  
**Linhas:** `L1036-L1093`

```python
if not integration_token_medpont_ok(request): ...
duplicado = query("SELECT id FROM vendas_medpont WHERE receita_externa_id=%s", ...)
rr = query("SELECT id, valor_catalogado_mzn, status FROM receitas_recebidas WHERE receita_externa_id=%s", ...)
ins = query("INSERT INTO vendas_medpont (receita_externa_id, paciente_nome, valor) VALUES (%s, %s, %s)", ...)
```

### 6) MedPont marca receita como paga
**Ficheiro:** `backend/controllers/receitaController.js`  
**Linhas:** `L357-L370`

```js
db.query(
  `UPDATE receitas SET pagamento_farmavida_status='Pago', pagamento_farmavida_em=NOW(),
   farmavida_venda_medpont_id=? WHERE id=? AND paciente_id=?`,
  [vendaId, id, req.usuario.id],
  ...
);
```

### 7) Dashboard da FarmaVida atualiza KPIs automaticamente
**Backend KPI:** `sistemas/farmavida/backend/app.py` (`L344-L447`)  
**Frontend KPI:** `sistemas/farmavida/frontend/app/dashboard/page.jsx` (`L181-L212`)

```python
vendas_medpont_hoje = query("SELECT COALESCE(SUM(valor), 0) AS total FROM vendas_medpont WHERE DATE(criado_em)=%s", ...)
vendas_hoje = float(vendas_loja_hoje) + float(vendas_medpont_hoje)
```

```jsx
{(data.pagamentos_medpont_recentes || []).map((p) => (
  <tr key={p.id}>
    <td>#{p.receita_externa_id}</td>
    <td>{Number(p.valor || 0).toFixed(2)} MZN</td>
  </tr>
))}
```

---

## Fluxo C — A farmacia confirma a dispensacao

### 1) FarmaVida notifica MedPont (callback)
**Rota:** `backend/routes/integracaoFarmavidaRoutes.js` (`L7`)  
**Controller:** `backend/controllers/integracaoFarmavidaController.js` (`L50-L96`)

```js
router.post('/dispensacao', integracaoFarmavidaController.confirmarDispensacao);
```

```js
exports.confirmarDispensacao = (req, res) => {
  // valida token e receita_id...
  db.query('UPDATE receitas SET status = ?, respondida_em = NOW() WHERE id = ?', [st, id], ...);
  db.query('UPDATE receita_medicamentos SET status_farmavida = ? WHERE receita_id = ?', [statusItem, id], ...);
}
```

### 2) MedPont atualiza estado para "Dispensado"
**Ficheiro:** `backend/controllers/integracaoFarmavidaController.js`  
**Linhas:** `L65-L83`

```js
const st = (status || 'Dispensado').trim();
db.query('UPDATE receitas SET status = ?, respondida_em = NOW() WHERE id = ?', [st, id], ...);
```

### 3) Medico e paciente veem estado real no sistema
**Paciente lista:** `backend/controllers/pacienteController.js` (`L178-L183`)  
**Paciente UI:** `frontend/src/pages/paciente/PacientePortal.jsx` (`L450`)  
**Medico/Admin lista:** `backend/controllers/receitaController.js` (`L149-L164`)

```js
// pacienteController
SELECT ... r.status ... FROM receitas r ...

// PacientePortal
<div style={styles.badge}>{r.status}</div>
```

---

## Bonus: comunicacao resiliente (quando FarmaVida esta offline)

**Ficheiro:** `backend/controllers/receitaController.js`  
**Linhas:** `L40-L145` (funcao `sincronizarReceitasPendentes`) e `L291-L299` (fallback na criacao)

```js
// se envio falhar na criacao
mensagem: 'Receita criada. FarmaVida indisponível — será sincronizado automaticamente.'

// rotina de reenvio
const { totalPendentes, reenviadas } = await sincronizarReceitasPendentes();
```

