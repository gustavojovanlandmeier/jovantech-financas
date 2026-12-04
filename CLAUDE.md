# Jovantech Finanças — notas técnicas

Fluxo de caixa da Jovantech (empresa do Gustavo, só ele, sem sócios nem funcionários) junto com as contas pessoais, mais clientes e orçamentos. Substitui o Excel. Responda sempre em português do Brasil, direto e objetivo.

## Onde está cada peça
- **Site:** Cloudflare **Workers** (projeto `jovantech-financas`, Workers Builds ligado a este repositório, branch `main`, comando `npx wrangler deploy`). O `wrangler.jsonc` publica a pasta `site` como arquivos estáticos. Endereço: https://jovantech-financas.gugojovan.workers.dev . Todo push na `main` publica. Publicar sozinho ao terminar uma mudança (commit + push), sem deixar para o Gustavo.
- **Autor dos commits:** `--author="gustavojovanlandmeier <353822540+gustavojovanlandmeier@users.noreply.github.com>"`.
- **Código:** `site/index.html` (app inteiro). Bibliotecas locais: `site/supabase.js` (@supabase/supabase-js 2.45.4 UMD), `site/jspdf.js` (jspdf 2.5.2), `site/jspdf-autotable.js` (3.8.4).
- **Banco + login:** Supabase, projeto **`dccsbhlzmtrvlkinurpb` (jovantech-financas)**, São Paulo, plano grátis. Separado de propósito do projeto do Controle de Caixas (`lwnsggentahbrtynumgb`) — não misturar.
- **Migrações:** `supabase/migrations/`. Ao mudar o banco, salvar o SQL aqui também.

## Acesso
- Login por e-mail e senha (Supabase Auth). O **primeiro usuário criado vira o dono** (tabela `dono`, gatilho `primeiro_dono`). Todas as tabelas exigem `user_id = auth.uid() and is_dono()`; qualquer outra conta entra e não vê nada (o app mostra "sem acesso" e sai).

## Regras de negócio (do Gustavo, 03/12/2026)
- Impostos: **revenda 7,47%**, **serviço 9%** (sobre o que sai com nota). Editáveis em Ajustes (`config`).
- **ICMS interno RS 17%.** Compra com ICMS menor (ex.: 4%) soma a diferença (DIFAL) ao custo: `custo × (1 + (17 − icms)/100)`.
- Orçamento por item: part number (opcional), nome, custo unit., ICMS da compra, qtd compra, qtd venda, venda unit. → total compra (com DIFAL), total venda, imposto, lucro. Lucro usa o custo das **unidades vendidas**; total compra é o desembolso.
- PDF do orçamento: logo padrão `site/logo.png` (Jovantech azul-marinho, fundo transparente; Ajustes pode trocar por `empresa.logo`), cores da marca (#253A57 e linha #80AEBE). Mostra só o que o cliente vê: itens, qtd, unitário, total, condições e observações. Nunca custo/margem.
- WhatsApp: no celular usa o compartilhamento do sistema com o PDF anexado; no computador baixa o PDF e abre `wa.me` com a mensagem. E-mail: baixa o PDF e abre `mailto:`. Enviar muda rascunho → enviado.
- "Aprovado: lançar venda" cria lançamentos: venda (produtos, com custo das unidades vendidas), serviço, compra da mercadoria (despesa Fornecedores, sem DIFAL). Marca o orçamento `aprovado` + `lancado`.
- **Parcelas (04/12/2026):** pagamento nunca é único. Cada parcela = 1 lançamento (com `venc` ou `pg`) e `forma` (Pix, Boleto, Pix agendado, Dinheiro, Cartão, Transferência; DIFAL usa "Guia"). Descrição leva "(j/n)". Editor de parcelas (`newPE`/`peHTML`/`peRowsHTML`/`peGen`, estado em `S.PE`): entrada + N vezes a cada X dias — **gera as parcelas sozinho** ao digitar (sem botão) e ao mudar o total; depois dá para editar/remover/adicionar; soma tem que bater com o total.
- **DIFAL/ST (04/12/2026):** Gustavo paga só a guia do Simples e o INSS do pró-labore. DIFAL entra **só no custo** (lucro/análise), nunca vira conta a pagar nem pede data/pago.
- "Aprovado: gerar venda" abre o editor duas vezes: recebimento do cliente (total da venda; cada parcela vira venda + serviço proporcionais, custo rateado) e pagamento ao fornecedor (total compra sem DIFAL, `cliente_nome` = fornecedor). Orçamento lançado mostra "Virou venda" e o bloco "Venda e pagamentos" com as parcelas (marcar recebido/pago ali). Enviado com validade passada aparece como "Vencido".
- Categorias de Despesa PJ (04/12/2026, lista do Gustavo): **Fornecedores** (compra de mercadoria; orçamento e estoque usam esta), **Imposto Simples**, **Imposto Pró-labore** (INSS), **Contabilidade**, **Combustível**, Outros.
- Lançamento avulso novo: opção "Dividir em parcelas" (compra de estoque etc.); Despesa PJ tem campo Fornecedor.
- **Estoque (04/12/2026):** tabela `estoque` (pn, nome, custo unit. sem DIFAL, icms, qtd, fornecedor, data). Tela Estoque (menu Jovantech): "Entrada no estoque" cria o item e, opcional, lança a compra com parcelas (DIFAL só no custo). "Puxar do estoque" no orçamento (item com `est`, qc=0, custo/ICMS travados → não lança compra de novo) e na venda avulsa (qtd, custo = custo c/ DIFAL × qtd). Gerar venda / lançar venda baixa a qtd. Sobra de compra do orçamento (qtd compra > qtd venda) pode ir para o estoque. Excluir lançamento NÃO devolve ao estoque (corrigir à mão na tela Estoque).
- Clientes: cadastro pelo CNPJ via BrasilAPI (`brasilapi.com.br/api/cnpj/v1/`), com reserva em `publica.cnpj.ws`. Clientes são só empresas (CNPJ).
- Tipos de lançamento: venda, servico, despesa (PJ), retirada (sai da PJ e entra na PF), gasto (PF), receita (PF). Caixa = saldo inicial + tudo pago/recebido (data `pg`).
- Sem lançamentos reais, painel mostra dados de exemplo (gerados no navegador, nunca gravados).
- Visual (v2, 03/12/2026, modelo de referência escolhido pelo Gustavo): menu escuro fixo com grupos e ícones coloridos (esquerda por padrão; Ajustes → Aparência troca para a direita, `localStorage` `jf_side`); no celular o menu abre por botão. Barra de atalhos flutuante embaixo (`#dock`: nova venda, serviço, despesa, gasto, orçamento, cliente | receber e pagar com contador de vencidas, lançamentos, ajustes). Space Grotesk + Inter.

## Painel e períodos (03/12/2026)
- Filtro de período (Mensal, Bimestral, Trimestral, Semestral, Anual) no topo do Painel, Lançamentos, Vendas e Pessoal (`S.per`, lembrado no aparelho em `localStorage` `jf_per`). Períodos alinhados ao calendário (bimestre jan–fev, trimestre jan–mar…). Gráfico: 12 meses / 6 bimestres / 8 trimestres / 6 semestres / 5 anos. Contas fixas seguem sendo mensais (mês atual dentro do período).
- Painel no estilo do modelo: abas de período no topo, faixa de indicadores e **3 colunas independentes** (alvenaria) de blocos com cabeçalho colorido (alguns com corpo escuro: Atalhos, Receber e pagar). Botão Organizar: arrastar entre colunas ou setas (subir/descer, coluna esquerda/direita), ocultar/mostrar, Restaurar padrão. Salvo em `config.painel` (jsonb `[{id,c,h}]`, c = coluna 1–3; kpis c=0). Telas menores: 2 ou 1 coluna (redistribui). Blocos em `WG`/`DEFLAY`.
