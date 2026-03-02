# Design — Gestão de Dívida Ativa

## Identidade Visual

**Paleta de Cores:**
- Primary: `#1A56DB` (azul institucional)
- Success: `#057A55` (verde — pago)
- Warning: `#C27803` (amarelo — notificado/parcelamento)
- Error: `#E02424` (vermelho — jurídico/protesto)
- Surface: `#F9FAFB` (cinza claro — cards)
- Background: `#FFFFFF` (fundo)
- Foreground: `#111928` (texto principal)
- Muted: `#6B7280` (texto secundário)

## Fases de Dívida Ativa

| Fase | Cor | Ícone |
|------|-----|-------|
| Pendente | Cinza | clock |
| Notificado | Amarelo | bell.fill |
| Parcelamento/Refis | Azul | doc.text.fill |
| Pago | Verde | checkmark.circle.fill |
| Jurídico | Laranja | briefcase.fill |
| Protestado | Vermelho | exclamationmark.triangle.fill |

## Telas

### 1. Dashboard (Home)
- Header com título "Dívida Ativa" e botão de busca
- Cards de resumo: Total de devedores, Valor total, por fase
- Gráfico de barras horizontal com contagem por fase
- Lista rápida dos últimos adicionados/atualizados
- FAB (Floating Action Button) para adicionar novo devedor

### 2. Lista de Devedores
- Barra de busca por nome/CPF/CNPJ
- Filtros por fase (chips horizontais scrolláveis)
- FlatList com cards de devedor:
  - Nome, CPF/CNPJ, Valor, Fase (badge colorido)
  - Cadastro Municipal, Ano da dívida
- Ordenação por nome, valor, data
- Pull-to-refresh

### 3. Detalhes do Devedor
- Header com nome e badge de fase
- Seção de dados pessoais: CPF/CNPJ, Telefone, Cadastro Municipal
- Seção financeira: Valor, Ano da dívida, Parcelamento, Refis 2025
- Seção de datas: Notificação, Fim notificação, Pagamento, Cartório
- Botões de ação: Mudar fase, Editar, Excluir
- Histórico de mudanças de fase

### 4. Mudar Fase (Bottom Sheet)
- Lista de fases disponíveis com ícones e cores
- Fase atual destacada
- Campo de observação opcional
- Botão confirmar

### 5. Formulário de Cadastro/Edição
- Campos: Nome, CPF/CNPJ, Valor, Telefone, Ano da dívida
- Cadastro Municipal, Parcelamento, Refis 2025
- Datas: Notificação, Fim notificação, Pagamento, Cartório
- Validação em tempo real
- Botão salvar

### 6. Relatórios/Exportação
- Resumo por fase
- Lista filtrada por fase
- Exportar como CSV

## Fluxos Principais

### Fluxo de Mudança de Fase
1. Usuário abre lista → toca no devedor
2. Tela de detalhes → botão "Mudar Fase"
3. Bottom sheet com fases → seleciona nova fase
4. Confirma → fase atualizada automaticamente
5. Badge na lista atualizado

### Fluxo de Cadastro
1. Dashboard → FAB (+)
2. Formulário de cadastro
3. Preenche dados → salva
4. Retorna à lista com novo devedor

### Fluxo de Busca
1. Toca na lupa → barra de busca
2. Digita nome/CPF/CNPJ
3. Lista filtrada em tempo real
4. Toca no resultado → detalhes

## Layout Mobile (9:16 Portrait)

- Tab bar com 3 abas: Dashboard, Devedores, Relatórios
- Cards com bordas arredondadas (12px)
- Espaçamento generoso (16px padding)
- Tipografia: Bold para títulos, Regular para dados
- Badges de fase com fundo colorido e texto branco
