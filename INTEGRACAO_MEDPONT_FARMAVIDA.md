# Integracao MedPont <-> FarmaVida

Este documento descreve, de forma funcional e tecnica, as integracoes implementadas entre o sistema clinico **MedPont** e a farmacia **FarmaVida**, incluindo:

- tipos de integracao;
- endpoints e contratos;
- autenticacao e seguranca;
- estados de negocio;
- fluxos de pagamento e dashboard;
- estrategia de resiliencia e sincronizacao.

---

## 1) Visao geral da arquitetura

### Sistemas envolvidos
- **MedPont (Node.js/Express + MySQL)**: sistema clinico (medicos, pacientes, consultas, receitas).
- **FarmaVida (Flask + MySQL)**: sistema de farmacia (catalogo, rececao de receitas, stock, dashboard farmaceutico, vendas).

### Tipo de integracao adotado
- **API REST HTTP/JSON** entre servidores (server-to-server).
- **Integracao assincrona com reconciliacao**:
  - envio imediato de receita no momento de criacao;
  - reenvio automatico de pendencias quando a farmacia estiver indisponivel;
  - callback de status de dispensacao da farmacia para o MedPont;
  - confirmacao de pagamento em endpoint dedicado de integracao.

### Direcao de comunicacao
1. **MedPont -> FarmaVida**
   - envio/atualizacao de receitas;
   - consulta de catalogo farmaceutico;
   - registo de pagamento de receita.
2. **FarmaVida -> MedPont**
   - callback de atualizacao de status (dispensacao).

---

## 2) Integracoes implementadas

## 2.1 Catalogo de medicamentos (prescricao assistida)

### Objetivo
Permitir ao medico do MedPont escolher medicamentos alinhados ao catalogo real da FarmaVida (incluindo `medicamento_id`, preco, disponibilidade e unidades por embalagem).

### Fluxo
1. Frontend MedPont chama API interna:
   - `GET /api/integracao/farmavida/medicamentos-catalogo`
2. Backend MedPont proxy para FarmaVida:
   - `GET {FARMAVIDA_API}/loja/medicamentos`
3. MedPont devolve lista enxuta para prescricao.

### Beneficio
- Maior consistencia entre nome prescrito e medicamento em stock;
- Base para calculo de valor estimado e status por item.

---

## 2.2 Envio de receitas MedPont -> FarmaVida

### Objetivo
Enviar receitas emitidas no MedPont para validacao de stock e precificacao na FarmaVida.

### Endpoint de entrada no FarmaVida
- `POST /api/receitas/receber`

### Comportamento principal
- Aceita receita simples ou multi-itens (`medicamentos[]`);
- Resolve medicamento por `medicamento_id` (preferencial) ou por nome;
- Calcula status por item:
  - `Disponivel`
  - `Parcial`
  - `Indisponivel`
- Calcula `subtotal_mzn` por item e `valor_total_mzn` da receita;
- Atualiza `receitas_recebidas.status` e `valor_catalogado_mzn`.

### Persistencia em MedPont
Quando MedPont recebe resposta da farmacia:
- atualiza status agregado da receita;
- grava valores estimados por item e total (via utilitario interno);
- exibe estimativa para medico e paciente.

---

## 2.3 Reenvio automatico de pendencias (resiliencia)

### Objetivo
Garantir entrega eventual de receitas quando houver falha de rede/servico no momento do envio inicial.

### Como funciona
- Receita criada no MedPont fica com status `Pendente` se FarmaVida indisponivel;
- Tarefa de sincronizacao periodica tenta reenviar receitas pendentes;
- Em sucesso, status e valores sao atualizados.

### Configuracao
No MedPont:
- `FARMAVIDA_ENABLED=true`
- `FARMAVIDA_API=http://localhost:5000/api`
- `FARMAVIDA_SYNC_MS=60000` (exemplo)

---

## 2.4 Callback de dispensacao FarmaVida -> MedPont

### Objetivo
Permitir que a farmacia confirme estado final da receita no sistema clinico.

### Endpoint no MedPont
- `POST /api/integracao/farmavida/dispensacao`

### Regras
- Valida token de integracao (`X-Integration-Token`) quando configurado;
- Espera `receita_id` (ID da receita no MedPont);
- Aceita status: `Pendente`, `Disponivel`, `Parcial`, `Indisponivel`, `Dispensado`;
- Atualiza:
  - `receitas.status`
  - `receitas.respondida_em`
  - `receita_medicamentos.status_farmavida`

### Resultado
Paciente e medico passam a ver estado real da dispensacao no MedPont.

---

## 2.5 Pagamento de receita no portal do paciente (MedPont -> FarmaVida)

### Objetivo
Depois da farmacia devolver valor estimado, permitir pagamento dentro do MedPont, registando receita paga na FarmaVida.

### Endpoint no MedPont
- `POST /api/receitas/:id/pagar-farmavida`

### Validacoes no MedPont
- Apenas utilizador `paciente`;
- Receita pertence ao paciente autenticado;
- Receita nao pode estar `Indisponivel`;
- Nao pode estar ja paga;
- `valor_estimado_farmacia` deve existir e ser > 0;
- Integracao com farmacia deve estar ativa.

### Chamada server-to-server
MedPont chama:
- `POST {FARMAVIDA_API}/integracao/medpont/pagamento-receita`
com:
- `receita_id`
- `valor`
- `paciente_nome`
- header `X-Integration-Token` (quando configurado)

### Endpoint no FarmaVida
- valida token de integracao;
- evita duplicado por `receita_externa_id` (UNIQUE);
- valida valor contra `valor_catalogado_mzn` (tolerancia de 0.05);
- impede pagamento para receita `Indisponivel`;
- grava em `vendas_medpont`.

### Persistencia de pagamento no MedPont
Ao sucesso:
- `receitas.pagamento_farmavida_status = 'Pago'`
- `receitas.pagamento_farmavida_em = NOW()`
- `receitas.farmavida_venda_medpont_id = venda_id`

Tratamento de duplicado (HTTP 409):
- MedPont reconcilia localmente para estado pago, evitando inconsistencias.

---

## 2.6 Dashboard farmaceutico com vendas integradas

### Objetivo
Mostrar no dashboard da FarmaVida o impacto financeiro de pagamentos iniciados no MedPont.

### O que foi integrado no dashboard (`GET /api/dashboard`)
- `vendas_hoje`: soma de vendas loja + `vendas_medpont`;
- `total_vendas`: historico combinado;
- `vendas_7dias`: serie temporal unificada (UNION ALL);
- `vendas_medpont_hoje`;
- `pagamentos_medpont_recentes`.

### Resultado funcional
Quando paciente paga no MedPont, o valor entra no painel do farmaceutico sem trabalho manual adicional.

---

## 3) Modelo de dados de integracao

## 3.1 MedPont (tabelas/colunas relevantes)
- `receitas.valor_estimado_farmacia`
- `receitas.moeda_estimativa`
- `receitas.pagamento_farmavida_status`
- `receitas.pagamento_farmavida_em`
- `receitas.farmavida_venda_medpont_id`
- `receita_medicamentos.status_farmavida`
- `receita_medicamentos.preco_unitario_estimado`
- `receita_medicamentos.subtotal_estimado`
- `receita_medicamentos.quantidade_valorada`
- `receita_medicamentos.farmavida_medicamento_id`
- `receita_medicamentos.unidades_por_embalagem`

## 3.2 FarmaVida (tabelas/colunas relevantes)
- `receitas_recebidas.valor_catalogado_mzn`
- `vendas_medpont`:
  - `receita_externa_id` (UNIQUE)
  - `paciente_nome`
  - `valor`
  - `criado_em`

---

## 4) Seguranca e autenticacao

## 4.1 JWT de utilizador final
- MedPont protege rotas clinicas com JWT:
  - paciente (portal);
  - medico/admin (gestao).

## 4.2 Token de integracao entre sistemas
- Header: `X-Integration-Token`
- Variaveis suportadas:
  - no MedPont: `MEDPONT_INTEGRATION_TOKEN` / `FARMAVIDA_CALLBACK_TOKEN`
  - no FarmaVida: `MEDPONT_INTEGRATION_TOKEN` ou fallback `FARMAVIDA_CALLBACK_TOKEN`
- Recomendacao: usar o **mesmo segredo compartilhado** em ambos.

## 4.3 Rotas sem JWT mas com token de integracao
- FarmaVida -> MedPont: `/api/integracao/farmavida/dispensacao`
- MedPont -> FarmaVida: `/api/integracao/medpont/pagamento-receita` (token validado no FarmaVida)

---

## 5) Estados e semantica de negocio

Estados de receita usados na integracao:
- `Pendente`: ainda sem resposta final/na fila de sincronizacao;
- `Disponivel`: farmacia consegue atender integralmente;
- `Parcial`: farmacia atende parcialmente;
- `Indisponivel`: sem capacidade de atender;
- `Dispensado`: dispensacao concluida.

Estado de pagamento:
- `pagamento_farmavida_status = 'Pago'` quando venda integrada e confirmada.

---

## 6) Fluxos ponta-a-ponta (resumo)

## 6.1 Fluxo A - Prescricao com sincronizacao
1. Medico conclui consulta e cria receita no MedPont.
2. MedPont envia receita para FarmaVida.
3. FarmaVida calcula disponibilidade e valor.
4. MedPont grava status e estimativa.
5. Paciente visualiza receita e valor no portal.

## 6.2 Fluxo B - Pagamento no MedPont refletido no dashboard FarmaVida
1. Paciente abre receita e clica em pagar.
2. MedPont valida regras de negocio.
3. MedPont chama endpoint de pagamento da FarmaVida.
4. FarmaVida valida valor e regista venda em `vendas_medpont`.
5. MedPont marca receita como paga.
6. Dashboard da FarmaVida mostra esse valor em KPIs e historico recente.

## 6.3 Fluxo C - Dispensacao confirmada pela farmacia
1. FarmaVida envia callback de dispensacao ao MedPont.
2. MedPont atualiza status da receita e itens.
3. Estado atualizado fica visivel para clinica e paciente.

---

## 7) Observabilidade e tratamento de erro

- Timeouts HTTP configurados nas chamadas externas;
- Mensagens de erro normalizadas (`mensagemErro`) no MedPont;
- Reconciliacao em casos de duplicado de pagamento (409);
- Log de integracao no FarmaVida (`registrar_log`);
- Reenvio de pendencias para falhas temporarias.

---

## 8) Configuracao recomendada para ambientes

## Desenvolvimento
- Pode funcionar sem token (quando variavel de token vazia), dependendo da regra local.

## Producao
- Exigir token de integracao em ambos os lados;
- Definir `FARMAVIDA_API` com URL confiavel;
- Habilitar TLS/HTTPS;
- Manter rotacao de segredo e auditoria de logs.

---

## 9) Ficheiros da integracao e codigo-chave

Esta secao mostra **onde esta o codigo** que implementa a comunicacao entre sistemas.

## 9.1 MedPont (backend Node/Express)

- `backend/controllers/receitaController.js`
  - envio de receita para FarmaVida (`postReceitaCompletaFarmaVida`);
  - reenvio de pendencias (`sincronizarReceitasPendentes`);
  - pagamento de receita (`pagarFarmavidaReceita`).
- `backend/controllers/integracaoFarmavidaController.js`
  - callback FarmaVida -> MedPont (`confirmarDispensacao`);
  - proxy de catalogo (`catalogoMedicamentos`).
- `backend/routes/receitaRoutes.js`
  - rota `POST /api/receitas/:id/pagar-farmavida`.
- `backend/routes/integracaoFarmavidaRoutes.js`
  - rota callback `POST /api/integracao/farmavida/dispensacao`;
  - rota catalogo `GET /api/integracao/farmavida/medicamentos-catalogo`.
- `backend/config/schemaSetup.js`
  - colunas de integracao e pagamento em `receitas` e `receita_medicamentos`.
- `backend/.env.example`
  - configuracao `FARMAVIDA_API`, `FARMAVIDA_ENABLED`, `FARMAVIDA_SYNC_MS`, tokens.

### Trecho 1 - MedPont chama FarmaVida para pagamento
```js
const url = `${String(base).replace(/\/$/, '')}/integracao/medpont/pagamento-receita`;
const headers = { 'Content-Type': 'application/json' };
if (token) headers['X-Integration-Token'] = token;
const fv = await axios.post(
  url,
  { receita_id: String(rx.id), valor, paciente_nome: rx.paciente_nome },
  { headers, timeout: 20000 }
);
```

### Trecho 2 - Callback da farmacia atualiza status no MedPont
```js
db.query('UPDATE receitas SET status = ?, respondida_em = NOW() WHERE id = ?', [st, id], ...);
db.query(
  'UPDATE receita_medicamentos SET status_farmavida = ? WHERE receita_id = ?',
  [statusItem, id],
  ...
);
```

## 9.2 FarmaVida (backend Flask)

- `sistemas/farmavida/backend/app.py`
  - `integration_token_medpont_ok` (valida token server-to-server);
  - `run_migrations` (cria `vendas_medpont` e `valor_catalogado_mzn`);
  - `@app.post("/api/receitas/receber")` (recebe receita MedPont);
  - `@app.post("/api/integracao/medpont/pagamento-receita")` (regista pagamento);
  - `@app.get("/api/dashboard")` (agrega vendas loja + vendas MedPont);
  - `@app.get("/api/loja/medicamentos")` (catalogo consumido pelo MedPont).

### Trecho 3 - Validacao de token de integracao no FarmaVida
```python
def integration_token_medpont_ok(req):
    expected = (os.getenv("MEDPONT_INTEGRATION_TOKEN") or os.getenv("FARMAVIDA_CALLBACK_TOKEN") or "").strip()
    if not expected:
        return True
    return (req.headers.get("X-Integration-Token") or "").strip() == expected
```

### Trecho 4 - Endpoint de pagamento vindo do MedPont
```python
@app.post("/api/integracao/medpont/pagamento-receita")
def medpont_pagamento_receita():
    if not integration_token_medpont_ok(request):
        return jsonify({"mensagem": "Token de integração inválido."}), 401
    # ... valida valor e duplicado ...
    ins = query(
        "INSERT INTO vendas_medpont (receita_externa_id, paciente_nome, valor) VALUES (%s, %s, %s)",
        (receita_externa_id, paciente_nome, valor_f),
    )
```

## 9.3 Frontend (pontos que disparam a comunicacao)

- `frontend/src/pages/Receitas.jsx`
  - medico cria receita e aciona envio para FarmaVida via backend MedPont.
- `frontend/src/pages/paciente/PagamentoFarmaciaReceita.jsx`
  - paciente confirma pagamento e chama `POST /api/receitas/:id/pagar-farmavida`.
- `frontend/src/pages/paciente/PacientePortal.jsx`
  - mostra valor estimado e estado de pagamento.
- `sistemas/farmavida/frontend/app/dashboard/page.jsx`
  - exibe `pagamentos_medpont_recentes` e KPIs com vendas integradas.

---

## 10) Conclusao

A integracao implementada entre MedPont e FarmaVida nao e apenas uma chamada isolada de API: e um **ecossistema de interoperabilidade clinico-farmaceutica** com:

- prescricao digital integrada ao stock;
- sincronizacao robusta com fallback;
- status de dispensacao bidirecional;
- pagamento no portal do paciente;
- reflexo financeiro direto no dashboard farmaceutico.

Isso reduz friccao operacional, melhora visibilidade para medico/paciente/farmaceutico e cria rastreabilidade completa do ciclo da receita.

