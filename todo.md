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

- [ ] Corrigir tela de login: mostrar formulário de cadastro do primeiro acesso corretamente
