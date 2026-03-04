# TODO — Gestão de Dívida Ativa

- [x] Configurar tema de cores institucional (azul, verde, vermelho, amarelo)
- [x] Criar tipos TypeScript para Devedor e Fase
- [x] Criar contexto/store de devedores com AsyncStorage
- [x] Implementar lógica de mudança automática de fase por datas
- [x] Tela Dashboard: cards de resumo por fase e valor total
- [x] Tela Dashboard: lista rápida dos últimos atualizados
- [x] Tela Dashboard: FAB para adicionar novo devedor
- [x] Tela Lista de Devedores: FlatList com cards coloridos por fase
- [x] Tela Lista de Devedores: filtros por fase (chips horizontais)
- [x] Tela Lista de Devedores: busca por nome/CPF/CNPJ
- [x] Tela Detalhes do Devedor: todos os campos da planilha
- [x] Tela Detalhes: botão de mudar fase com bottom sheet
- [x] Tela Detalhes: histórico de mudanças de fase
- [x] Formulário de Cadastro/Edição com validação
- [x] Tela Relatórios: resumo por fase e valor
- [x] Importar dados da planilha DividaAtiva.xls como dados iniciais
- [x] Configurar ícones da tab bar
- [x] Gerar logo do aplicativo
- [x] Configurar branding no app.config.ts

## Adaptação Desktop/Web

- [x] Layout responsivo com sidebar para desktop (>= 768px) e tab bar para mobile
- [x] Dashboard desktop: cards em grid 3 colunas + tabela de devedores recentes
- [x] Lista de devedores desktop: tabela com colunas ordenáveis
- [x] Tela detalhes desktop: layout em 2 colunas (dados + painel de fase)
- [x] Formulário cadastro desktop: campos em grid 2 colunas
- [x] Relatórios desktop: cards de resumo em linha + grid 2 colunas + tabela
- [x] Componente de navegação lateral (Sidebar) responsivo

## Versão Web Desktop (HTML Standalone)

- [x] Criar sistema web HTML/CSS/JS standalone para computador
- [x] Dashboard com cards de fases e tabela de devedores recentes
- [x] Tabela completa de devedores com filtros e busca
- [x] Modal de detalhes e mudança de fase
- [x] Formulário de cadastro/edição
- [x] Tela de relatórios com gráficos
- [x] Persistência de dados no localStorage
- [x] Importar dados da planilha como dados iniciais

## Novas Funcionalidades (Sistema Web)

- [x] Datas retroativas: remover restrição de data mínima nos campos de data
- [x] Datas retroativas: aceitar qualquer data passada no formulário
- [x] Login compartilhado: tela de login com usuário e senha
- [x] Login compartilhado: backend com autenticação JWT
- [x] Login compartilhado: banco de dados PostgreSQL para dados compartilhados
- [x] Login compartilhado: múltiplos usuários com acesso simultâneo
- [x] Login compartilhado: dados sincronizados em tempo real entre usuários

## Correções

- [x] Corrigir tela de login: mostrar formulário de cadastro do primeiro acesso corretamente

## Novas Funcionalidades — Fase 3

- [x] Campo tipo de dívida: IPTU, Taxa de Lixo, Horas Máquinas, ISS, Outras
- [x] Schema banco: adicionar coluna tipoDivida na tabela devedores
- [x] Backend: endpoint de arrecadação por ano (total pessoas pagas, total valor)
- [x] Aba Arrecadação: tabela por ano com total de pessoas e valor arrecadado
- [x] Aba Arrecadação: atualiza automaticamente conforme pagamentos registrados no sistema
- [x] Impressão de relatórios: botão Imprimir em todas as telas de relatório
- [x] Impressão: layout CSS otimizado para impressão (print media query)
- [x] Importação inteligente de Excel: não duplicar credores já existentes
- [x] Importação inteligente: preservar fase, histórico e dados de quem já pagou/foi notificado
- [x] Importação inteligente: acrescentar apenas novas dívidas/credores não existentes
- [x] Importação: campo para upload de arquivo .xls/.xlsx diretamente no navegador

## Nova Página Web Completa (Fase 4)

- [x] Reescrever index.html com design moderno e profissional
- [x] Layout: sidebar fixa com logo, menu e info do usuário
- [x] Dashboard: cards de fases, valor total, gráfico de barras por fase
- [x] Devedores: tabela paginada com busca, filtros e ordenação
- [x] Modal de detalhes: dados completos, histórico e mudança de fase
- [x] Formulário cadastro/edição: campos organizados em seções
- [x] Relatórios: gráficos, tabela por fase e botão imprimir
- [x] Arrecadação por Ano: tabela com progresso e totais
- [x] Importar Excel: upload com feedback de resultado
- [x] Usuários: listagem e criação de novos usuários
- [x] Login: tela moderna com logo e campos de acesso
- [x] Impressão: CSS otimizado para todas as telas

## Correções de Login (Fase 5)

- [x] Separar tela de Login (Entrar) da função de Cadastrar novo usuário
- [x] Login: mostrar apenas usuário/senha com botão Entrar quando já há usuários
- [x] Cadastrar: acessível apenas pelo admin dentro do sistema (menu Usuários)
- [x] Corrigir cookie de sessão para funcionar corretamente no navegador

## Tela de Perfil

- [x] Backend: endpoint localAuth.changePassword (senha atual + nova senha + confirmação)
- [x] Frontend: aba Perfil na sidebar com formulário de alteração de senha
- [x] Frontend: validação de senha atual antes de alterar
- [x] Frontend: confirmação de nova senha com feedback visual

## Sincronização e Correções (Fase 6)

- [x] Corrigir aba Arrecadação por Ano (dados incorretos ou não carregando)
- [x] App mobile: migrar de AsyncStorage para API backend compartilhada
- [x] App mobile: sincronização automática quando há internet
- [x] App mobile: fallback offline com dados em cache local
- [x] Tela de Perfil: formulário de alteração de senha (senha atual + nova + confirmação)
- [x] Tela de Perfil: link na sidebar para acessar o perfil

## Sistema de Notificações de Vencimentos

- [x] Backend: endpoint para buscar devedores com alertas (notificados há X dias sem retorno, parcelamentos vencidos)
- [x] Dashboard web: painel de alertas com contagem de devedores em atenção
- [x] Dashboard web: lista de devedores com vencimento próximo ou atrasado
- [x] Dashboard web: badge de notificação na sidebar com contagem de alertas
- [x] Dashboard web: ações rápidas direto do painel de alertas (mudar fase, ver detalhes)
- [x] Configuração: prazo padrão de alerta (ex.: 30 dias após notificação sem retorno)

## Correção Aba Arrecadação (Urgente)

- [x] Investigar query getArrecadacaoPorAno — verificar se considera valorPago corretamente
- [x] Corrigir: pagamentos registrados devem aparecer na aba Arrecadação automaticamente
- [x] Adicionar coluna Data de Pagamento na tabela de arrecadação
- [x] Mostrar lista detalhada de devedores pagos por ano (com data de pagamento)
- [x] Garantir que ao registrar um pagamento, a aba Arrecadação seja atualizada em tempo real

## Reformulação Aba Arrecadação

- [x] Backend: endpoint listaPagamentos — retorna todos devedores com fase=Pago, com nome, dataPagamento, valorPago, anoDivida, tipoDivida
- [x] Frontend: aba Arrecadação mostra tabela com Nome, Data de Pagamento, Valor Pago, Ano da Dívida, Tipo
- [x] Frontend: filtro por mês/ano de pagamento na tabela
- [x] Frontend: cards de totais (total arrecadado, quantidade de pagamentos, média por pagamento)
- [x] Frontend: ordenação por data de pagamento (mais recente primeiro)

## Correções Urgentes

- [x] Corrigir erro na tela de Cadastro de Usuário (Gerenciar Usuários)
- [x] Corrigir erro na tela de Arrecadação

## Correções Alertas e Relatórios

- [x] Alertas: excluir devedores com fase=Pago da lista de alertas de vencimento
- [x] Relatórios: corrigir exibição de valor na fase Pago (deve mostrar valorPago, não zero)
- [x] Relatórios: verificar se o total arrecadado bate com a aba Arrecadação

## Filtro por Tipo de Dívida nos Alertas

- [x] Alertas: adicionar barra de filtro por tipo (Todos, IPTU, ISS, Taxa de Lixo, Horas Máquinas, Outras)
- [x] Alertas: filtro atualiza os grupos e contadores em tempo real sem recarregar do servidor
- [x] Alertas: mostrar contagem de cada tipo no filtro

## Data de Pagamento Manual

- [x] Modal de mudança de fase: exibir campo de data quando fase selecionada = "Pago"
- [x] Backend: salvar dataPagamento informada pelo usuário ao mudar fase para Pago
- [x] Aba Arrecadação: exibir a data de pagamento registrada manualmente

## Redefinir Senha de Usuário

- [x] Backend: endpoint usuarios.resetPassword (admin redefine senha de qualquer usuário)
- [x] Frontend: botão "Redefinir Senha" na linha de cada usuário na tela Gerenciar Usuários
- [x] Frontend: modal de confirmação com campo de nova senha e confirmação

## Histórico de Ações por Devedor

- [x] Banco: criar tabela historico_acoes (id, devedor_id, fase_anterior, fase_nova, observacao, usuario_id, usuario_nome, created_at)
- [x] Backend: registrar entrada no histórico a cada mudança de fase (mudarFase)
- [x] Backend: endpoint devedores.historico para buscar o log de um devedor
- [x] Frontend: exibir timeline de histórico no modal de detalhes do devedor
- [x] Frontend: mostrar fase anterior → fase nova, data formatada e nome do usuário responsável

## Observação Obrigatória em Fases Críticas

- [x] Modal de mudança de fase: campo Observação obrigatório quando fase = Jurídico ou Protestado
- [x] Indicador visual: label com asterisco vermelho e borda destacada no campo quando obrigatório
- [x] Validação: bloquear confirmação e exibir mensagem de erro se observação estiver vazia

## Valor Pago Editável no Registro de Pagamento

- [x] Modal: exibir campo "Valor Pago" pré-preenchido com valorDivida ao selecionar fase Pago
- [x] Modal: permitir edição do valor para quitação parcial ou com desconto
- [x] Modal: mostrar saldo devedor calculado em tempo real (valorDivida - valorPago)
- [x] Backend: salvar o valorPago informado pelo usuário (não apenas copiar valorDivida)
- [x] Frontend: exibir saldo devedor atualizado na lista e no modal de detalhes

## Lixeira de Devedores Excluídos

- [x] Banco: adicionar coluna deletedAt na tabela devedores (soft delete)
- [x] Backend: endpoint deleteDevedor usa soft delete (seta deletedAt, não apaga)
- [x] Backend: endpoint lixeira.list — lista devedores excluídos com data e usuário que excluiu
- [x] Backend: endpoint lixeira.restaurar — remove deletedAt, devedor volta à lista normal
- [x] Backend: endpoint lixeira.excluirDefinitivo — apaga permanentemente (apenas admin)
- [x] Frontend: tela Lixeira na sidebar com lista de excluídos (nome, data exclusão, quem excluiu)
- [x] Frontend: botão Restaurar em cada item da lixeira
- [x] Frontend: botão Excluir Definitivamente com confirmação dupla
- [x] Frontend: toast "Desfazer" por 8 segundos após exclusão na lista de devedores
- [x] Frontend: badge na sidebar mostrando quantidade de itens na lixeira

## Busca na Lixeira

- [x] Lixeira: campo de busca por nome ou CPF/CNPJ
- [x] Lixeira: filtragem em tempo real sem nova requisição ao servidor
- [x] Lixeira: mensagem "Nenhum resultado encontrado" quando a busca não retorna itens

## Esvaziar Lixeira (Admin)

- [x] Backend: endpoint lixeira.esvaziar — apaga permanentemente todos os registros da lixeira
- [x] Frontend: botão "🗑️ Esvaziar Lixeira" visível apenas para administrador
- [x] Frontend: confirmação dupla antes de esvaziar ("Tem certeza?" + digitar "CONFIRMAR")
- [x] Frontend: badge da sidebar atualizado para zero após esvaziar

## Log de Auditoria Geral

- [x] Banco: criar tabela auditoria (id, acao, descricao, usuarioId, usuarioNome, ip, devedorId, devedorNome, dadosExtras, createdAt)
- [x] Backend: função registrarAuditoria e listarAuditoria no db.ts
- [x] Backend: registrar login bem-sucedido e tentativa de login falha com IP
- [x] Backend: registrar criação, edição e exclusão de usuário
- [x] Backend: registrar redefinição de senha
- [x] Backend: registrar exclusão de devedor (soft delete para lixeira)
- [x] Backend: registrar mudança de fase (com fase anterior e nova)
- [x] Backend: registrar esvaziar lixeira
- [ ] Backend: registrar importação de Excel (quantidade de registros)
- [x] Backend: endpoint auditoria.list com filtros (ação, usuário, período, devedor)
- [x] Frontend: tela Auditoria na sidebar (apenas admin)
- [x] Frontend: tabela com ação, descrição, usuário, data/hora e IP
- [x] Frontend: filtros por tipo de ação, usuário e período
- [x] Frontend: busca por nome do devedor ou usuário
- [x] Frontend: exportar log em CSV

## App Mobile — Login e Sincronização

- [x] Tela de login no app mobile (mesmas credenciais do web)
- [x] AuthGuard — redireciona para /login se não autenticado no mobile
- [x] Correção do mapeamento de dados do backend (result.data)
- [x] Sincronização automática após login com 521 devedores
- [x] Botão de logout no header do dashboard mobile
- [x] Exibição do usuário logado e logout na sidebar web
- [x] Indicador de última sincronização na sidebar

## Correção Auditoria Web

- [x] Corrigir link da tela de Auditoria na sidebar (não aparece no web)
- [x] Corrigir URL do backend na tela de auditoria (estava usando caminho relativo)
- [x] Registrar rota /auditoria no Stack do _layout.tsx
- [x] Garantir que os registros de auditoria sejam exibidos corretamente

## Filtro de Usuário na Auditoria

- [x] Buscar lista de usuários do sistema para popular o seletor
- [x] Adicionar seletor dropdown de usuário nos filtros da tela de auditoria
- [x] Filtrar registros de auditoria pelo usuário selecionado

## Correção Link Auditoria na Sidebar

- [x] Verificar por que o link de Auditoria não aparece na sidebar
- [x] Corrigir condição de visibilidade (role admin) — adicionado localAuth.me na inicialização
- [x] Filtro de usuário na auditoria aplica automaticamente ao selecionar no dropdown

## Correção Definitiva Auditoria na Sidebar

- [x] Mover Auditoria para os itens principais da sidebar (sem dependência de role)
- [x] Adicionar tab de Auditoria na tab bar (visível em qualquer largura)
- [x] Criar app/(tabs)/auditoria.tsx para a rota da tab funcionar

## Sincronização Web Original ↔ App Mobile

- [x] Verificar qual backend o web original usa — já usa o mesmo backend (porta 3000)
- [x] Web original e app mobile compartilham o mesmo banco PostgreSQL
- [x] Login/logout funcionam em ambos com o mesmo banco de dados
- [x] Adicionar função renderAuditoria no web original (9 registros visíveis)
- [x] Sincronização bidirecional confirmada: mesmo backend, mesmo banco

## Gráfico de Arrecadação por Usuário

- [x] Backend: endpoint relatorios.arrecadacaoPorUsuario no routers.ts
- [x] Web original: gráfico de barras + doughnut + tabela na tela de Relatórios
- [x] Web original: estado vazio com mensagem quando não há dados ainda

## Edição de Username/Nome de Usuário

- [x] Backend: endpoint usuarios.update já aceita username e displayName
- [x] Web original: botão ✏️ Editar com modal para alterar login, nome e perfil do usuário


## Correção Movimentação de Status da Dívida

- [ ] Diagnosticar erro na movimentação de status (qual é o erro exato?)
- [ ] Criar endpoint de edição completa do devedor (valor principal, valor pago, status, datas)
- [ ] Adicionar modal de edição com campos: valor principal, valor pago, status, data notificação, data refis, observação
- [ ] Permitir editar status para: Pendente, Notificado, Pago, Refis/Parcelamento, Jurídico, Protestado


## Correção Erro Edição de Devedor

- [x] Corrigir erro "Invalid input: expected string, received number" no valorDivida e valorPago (web original)
- [ ] Adicionar campos juros e multas no schema do banco
- [ ] Backend: permitir editar valor original, valor pago, juros, multas, status e datas
- [ ] App mobile: modal de edição completa com cálculo de saldo devedor
- [ ] Web original: adicionar campos juros e multas no formulário de edição
- [ ] Testar edição completa em ambas as plataformas
