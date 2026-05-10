# Multi-farmácias integradas ao MedPont

Este projeto agora suporta 5 sistemas de farmácia com a mesma lógica de integração:

1. FarmaVida (base) - `http://localhost:5000/api`
2. Farmácia MIQDADA - `http://localhost:5100/api`
3. Farmácia Crystal - `http://localhost:5200/api`
4. Farmácia Beija Flor - `http://localhost:5300/api`
5. Farmácia Premium Beira - `http://localhost:5400/api`

## Estrutura criada

- `sistemas/farmavida`
- `sistemas/farmacia-miqdada`
- `sistemas/farmacia-crystal`
- `sistemas/farmacia-beijaflor`
- `sistemas/farmacia-premium`

Cada sistema novo tem:

- backend Flask próprio (porta + base de dados própria no `.env`)
- frontend Next próprio (branding e cor principal diferente)

## Integração MedPont

No backend MedPont foi adicionado:

- `backend/config/farmaciasParceiras.js` para resolver APIs/token das 5 farmácias
- envio de receitas para todas as farmácias parceiras
- endpoint `GET /api/receitas/:id/opcoes-farmacias` para comparar disponibilidade/preço
- pagamento com seleção de farmácia (`farmacia_id`) no `POST /api/receitas/:id/pagar-farmavida`

No frontend MedPont (paciente):

- tela de pagamento lista farmácias por ordem de preço e disponibilidade
- paciente escolhe farmácia antes de pagar
- o pagamento é registado na farmácia escolhida

## Dados das farmácias (fornecidos pelo utilizador)

- MIQDADA: Rua Alfredo Lawley, Talhão nº 1, Esturro, Beira. `+258 87 606 3201`
- Crystal: Rua da Madeira, nº 502/524-A, Maquinino, Beira. `+258 84 308 0786`
- Beija Flor: Rua Correia de Brito, 1515, Beira. `+258 87 842 4070`
- Premium Beira: Rua Pedro Álvares Cabral, Beira. `+258 84 705 0957`

## Arranque recomendado

Para cada farmácia:

1. criar DB (ex.: `farmacia_crystal_db`)
2. aplicar `schema.sql`
3. configurar `.env`
4. arrancar backend (`python app.py`)
5. arrancar frontend (`npm run dev`)

No MedPont backend, configurar `backend/.env` com os endpoints das 5 farmácias (variáveis `FARMACIA_*`).
