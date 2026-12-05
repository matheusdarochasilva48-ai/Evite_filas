# Sistema de Carteirinhas CIPTEA e Girassol

Sistema web para solicitação de carteirinhas de identificação para pessoas com Transtorno do Espectro Autista (CIPTEA) e pessoas com deficiências invisíveis (Girassol).

Desenvolvido para a **Secretaria Municipal de Direitos Humanos (SEMDIH)** da **Prefeitura de Japeri — RJ**.

---

## Sobre o projeto

O sistema permite que o cidadão:
- Preencha um formulário online com seus dados pessoais
- Selecione foto 3x4 e laudo médico (PDF ou imagem) para validar a solicitação
- Solicite a emissão de sua carteirinha física
- Acompanhe o andamento da solicitação em tempo real através de uma linha do tempo de status
- Receba notificação referente a emissão da carteirinha via WhatsApp ou e-mail assim que estiver pronta para retirada na secretaria

A carteirinha deverá contar com um QR Code para acesso ao laudo médico integral. Após a aprovação da solicitação, o cidadão ou responsável deverá definir uma senha; ao escanear o QR Code, será necessário informar essa senha para abrir o documento. O QR Code não deverá conter a senha nem permitir acesso direto ao arquivo.

---

## Tecnologias utilizadas

| Tecnologia | Versão | Uso |
|---|---|---|
| React | 19 | Interface do usuário |
| Vite | 8 | Bundler e servidor de desenvolvimento |
| Chakra UI | v3 | Componentes e estilização |
| React Router DOM | v7 | Navegação entre páginas |
| IMask | — | Máscaras de input (CPF, telefone, CEP) |
| ViaCEP | — | Consulta automática de endereço pelo CEP |
| IBGE | — | Consulta de estados e municípios |
| Supabase | — | Backend, autenticação e storage *(pendente)* |

---

## Desenvolvimento realizado

O protótipo já possui:

- Formulário compartilhado para CIPTEA e Girassol
- Aviso de elegibilidade da CIPTEA com confirmação de laudo de TEA antes de abrir o formulário
- Navegação entre login, seleção de carteirinha e formulários
- Máscaras para CPF, telefone e CEP
- Consulta automática de estados e municípios pela API do IBGE
- Consulta automática de endereço pela API ViaCEP
- Exibição do endereço apenas após consulta do CEP; campos retornados ficam editáveis
- Opção de preenchimento manual para quem não sabe o CEP
- Escolha obrigatória do polo de preferência para retirada da carteirinha entre três unidades de Japeri
- Opção “Sem número (S/N)” no endereço, exibida na prévia da carteirinha e dispensada na validação do número
- Campo opcional de complemento/referência, como quadra e lote, também exibido na prévia
- Campo de tipo sanguíneo na etapa de identificação
- Campos controlados no formulário compartilhado
- Validação dos campos obrigatórios antes da geração da solicitação
- Geração de protocolo para a solicitação
- Resumo temporário da última solicitação na sessão do navegador
- Linha do tempo visual da solicitação
- Exibição do protocolo e do nome na tela de acompanhamento
- Seleção obrigatória de laudo médico e foto 3x4 antes de gerar a solicitação
- Validação local dos anexos; nenhum arquivo é enviado ou persistido ainda
- Campo para especificar o vínculo do responsável exibido somente quando “Outro” é selecionado
- Pré-visualização dinâmica de frente e verso das carteirinhas, com dados do formulário e foto selecionada
- Foto reposicionável por arrasto e zoom por gesto de pinça, com controles de ajuste e centralização
- Prévia vertical na proporção física de 54 × 85,6 mm, marcada como não oficial e sem controles de impressão ou download
- CPF do responsável no verso, telefone centralizado abaixo do rótulo e espaço reservado para o QR do laudo ao lado da assinatura

A migração e as funções de backend foram publicadas no projeto Supabase em 04/12/2026. O envio no frontend continua desativado enquanto `VITE_SUPABASE_SUBMISSIONS_ENABLED` estiver ausente ou falso; nenhum pedido real foi enviado neste processo. Os dados da confirmação ficam apenas na sessão do navegador; registros antigos do protótipo são reduzidos a um resumo e removidos do `localStorage`. A prévia da carteirinha não impede captura de tela ou acesso técnico às imagens; a emissão oficial continua sendo responsabilidade da Secretaria.

O formulário aceita um único WhatsApp opcional, separado do telefone de emergência. O CPF do titular da carteirinha é o identificador de login; o WhatsApp serve para contato e para validar o convite enviado manualmente pela equipe. A ativação cria uma conta interna sem usar o CPF como e-mail nem incluí-lo no link. Contas já vinculadas são migradas para esse login sem redefinir a senha. Sem WhatsApp, a solicitação ainda pode ser feita, mas o acesso ao portal exige um procedimento presencial fora do fluxo automatizado. O convite tem código de uso único de 16 dígitos válido por sete dias; ele é armazenado como hash e não é mostrado novamente. Um convite novo revoga o anterior. Não existe cadastro público de contas administrativas.

O portal permite consultar os próprios pedidos com atualizações em tempo real e solicitar segunda via de uma carteirinha emitida. A equipe pode manter o painel aberto para receber automaticamente as novas solicitações e alterações de status. Também pode convidar solicitantes, atualizar os estados dos pedidos e das segundas vias, visualizar o laudo e a foto em uma área autenticada e filtrar solicitações por status. A equipe pode excluir uma solicitação incorreta; a exclusão remove os anexos privados e registros dependentes, mas mantém a conta de acesso do solicitante. Os anexos ficam em buckets privados e são acessados pela equipe por links assinados com validade de cinco minutos. A visualização dos anexos está publicada no Supabase; ainda deve ser validada com uma conta da equipe. A recuperação automática de senha ainda não está implementada. O QR da carteirinha continuará sendo uma consulta pública independente do portal.

## Próximas etapas: preparar as contas da equipe e validar

Antes de habilitar o envio, configure ao menos uma conta da equipe e teste o fluxo com dados fictícios. Publique também a função `get-applicant-attachments` para ativar a visualização dos documentos no ambiente remoto. A tela da equipe não substitui a validação do laudo nem o processo oficial de emissão.

Para preparar uma conta administrativa:

1. Crie um usuário da equipe em **Authentication → Users → Add user**, com o e-mail real da pessoa e uma senha.
2. No SQL Editor do Supabase, associe o UUID desse usuário ao papel de equipe:

```sql
insert into public.perfis (user_id, papel)
values ('<UUID do usuário criado>', 'equipe');
```

Na tela de login, a equipe entra com e-mail e senha; solicitantes entram com o CPF do titular e a senha escolhida na ativação. O WhatsApp não é usado como credencial. Crie papéis administrativos somente para membros autorizados. A tabela de perfis não permite que o próprio usuário se promova a administrador.

Após a aprovação, o QR Code deverá abrir uma página de consulta do laudo sem exigir senha. O arquivo não deverá ficar em um endereço público direto: a página usará um identificador aleatório e revogável, armazenando o documento em área privada e transmitindo-o somente para visualização. A interface poderá ocultar controles de download e solicitar que o navegador não mantenha cache, mas isso não impede capturas de tela, cópias ou salvamento por ferramentas do próprio aparelho. Portanto, o sistema não deve prometer que o documento não poderá ser guardado por quem o consultar.

---

## Estrutura de pastas

```
src/
├── components/
│   ├── FormularioBase.jsx          # Formulário reutilizável para CIPTEA e Girassol
│   ├── FileUploadList.jsx          # Lista visual de imagens selecionadas
│   ├── PreVizualizacaoCiptea.jsx   # Estrutura reservada para pré-visualização
│   └── mascaras.css                # Estilos dos campos com máscara
├── lib/
│   └── supabase.js                 # Cliente Supabase configurado por variáveis locais
├── pages/
│   ├── Login.jsx                   # Página de login
│   ├── Home.jsx                    # Seleção do tipo da carteirinha
│   ├── FormCiptea.jsx              # Configuração do formulário CIPTEA
│   ├── FormGirassol.jsx            # Configuração do formulário Girassol
│   └── CarteirinhaGerada.jsx       # Protocolo e acompanhamento da solicitação
├── assets/                         # Imagens, banners e modelos das carteirinhas
├── App.jsx                         # Configuração de rotas
└── main.jsx                        # Ponto de entrada da aplicação
```

---

## Rotas da aplicação

| Rota | Página |
|---|---|
| `/` | Login |
| `/Home` | Seleção da carteirinha |
| `/FormCiptea` | Formulário CIPTEA |
| `/FormGirassol` | Formulário Girassol |
| `/carteirinhaGerada` | Protocolo e andamento da solicitação |

---

## Como rodar o projeto localmente

### Pré-requisitos

- [Node.js](https://nodejs.org/) instalado na máquina
- [Git](https://git-scm.com/) instalado

### Configuração local do Supabase

1. Copie `.env.example` para `.env.local`.
2. No painel do Supabase, obtenha a URL do projeto e a chave publicável.
3. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` em `.env.local`.

O arquivo `.env.local` é ignorado pelo Git. Use somente a chave publicável no frontend; nunca coloque chaves `secret` ou `service_role` em variáveis `VITE_`. Mantenha `VITE_SUPABASE_SUBMISSIONS_ENABLED=false` (ou deixe-a ausente) até aplicar a migração e publicar as funções; só então altere para `true` e reinicie o Vite.

O envio usa funções de borda e buckets privados. Para publicar a migração e as funções, instale e autentique a CLI do Supabase, vincule o projeto (`npx supabase link --project-ref <referência-do-projeto>`) e execute:

```bash
npx supabase db push
npx supabase functions deploy --use-api --import-map supabase/functions/deno.json
```

A chave `service_role` deve permanecer somente no ambiente seguro do Supabase; ela não é necessária no `.env.local`. No Supabase Auth, mantenha o provedor Email habilitado (o solicitante usa um alias interno, sem envio de e-mail) e o cadastro público desabilitado. O provedor Phone/SMS não é usado; a equipe envia o convite manualmente pelo WhatsApp. Só ative `VITE_SUPABASE_SUBMISSIONS_ENABLED=true` depois de validar a migração, as funções e uma conta da equipe.

### Passo a passo

```bash
# 1. Clone o repositório
git clone https://github.com/matheusdarochasilva48-ai/Evite_filas.git

# 2. Entre na pasta do projeto
cd nome-do-repositorio

# 3. Instale as dependências
npm install

# 4. Inicie o servidor de desenvolvimento
npm run dev
```

Acesse `http://localhost:3000` no navegador.

O servidor foi configurado para usar a porta `3000` no arquivo `vite.config.js`. Não abra `5173`, pois essa é a porta padrão de outro projeto Vite e não corresponde a esta configuração.

### Problemas ao abrir o navegador

- Confirme que o servidor continua em execução no terminal.
- Use `http://localhost:3000` ou `http://127.0.0.1:3000`.
- Se o PowerShell bloqueia `npm`, use `npm.cmd run dev`.
- Se a porta `3000` estiver ocupada, altere `server.port` em `vite.config.js` ou encerre o processo que utiliza essa porta.

---

## Status do projeto

| Funcionalidade | Status |
|---|---|
| Roteamento entre páginas | Concluído |
| Página de Login | Concluído |
| Página Home | Concluído |
| Formulário CIPTEA | Concluído |
| Formulário Girassol | Concluído |
| Aviso de elegibilidade da CIPTEA | Concluído no protótipo; análise do laudo será manual |
| Máscaras de input (IMask) | Concluído |
| Integração ViaCEP | Concluído |
| Integração IBGE | Concluído |
| Validação do formulário | Concluído |
| Geração de protocolo | Concluído |
| Confirmação temporária na sessão do navegador | Concluído; novos dados pessoais não são persistidos no `localStorage` |
| Seleção e validação obrigatória dos anexos | Concluído no protótipo |
| Portal e acompanhamento em tempo real | Implementado; migração e funções publicadas, aguardando configuração da equipe e validação |
| Atualização em tempo real da fila da equipe | Código implementado e migration aplicada; aguarda validação com conta da equipe |
| Envio de solicitações e anexos ao Supabase | Código pronto; desativado até validar o fluxo |
| Upload persistente de documentos | Código pronto com buckets privados; aguarda ativação do envio |
| Visualização autenticada dos anexos pela equipe | Publicada; aguarda validação com uma conta da equipe |
| Exclusão de solicitações incorretas e filtros por status | Publicada; aguarda validação com uma conta da equipe |
| WhatsApp do solicitante/responsável | Campo opcional para contato e validação do convite; não é login |
| Login de solicitante por CPF do titular e senha | Implementado no código; pendente publicar as funções e validar a migração |
| Convite de solicitante por código de uso único | Funções publicadas; depende da conta da equipe |
| Solicitação e análise de segunda via | Fluxo implementado e publicado; aguarda teste com dados fictícios |
| Envio de atualizacao sobre o andamento da carteirinha (WhatsApp/e-mail) | Pendente |
| Cliente Supabase e configuração local | Base criada; falta configurar as variáveis do projeto |
| Autenticação (Supabase) | Telas e funções implementadas; falta cadastrar a conta inicial da equipe |
| Banco de dados (Supabase) | Migração aplicada |
| Pré-visualização dinâmica da carteirinha | Concluída no protótipo; impressão oficial restrita à Secretaria |
| QR Code da carteirinha | Pendente; após aprovação, abrirá uma página pública de consulta com link revogável e tentativas para dificultar o salvamento casual |

---

## Desenvolvido por

**Matheus da Rocha Silva** — Estagiário de TI  
Secretaria Municipal de Direitos Humanos — Prefeitura de Japeri, RJ