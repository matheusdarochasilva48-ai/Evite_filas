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
- Opção “Sem número (S/N)” no endereço, exibida na prévia da carteirinha e dispensada na validação do número
- Campo opcional de complemento/referência, como quadra e lote, também exibido na prévia
- Campo de tipo sanguíneo na etapa de identificação
- Campos controlados no formulário compartilhado
- Validação dos campos obrigatórios antes da geração da solicitação
- Geração de protocolo para a solicitação
- Armazenamento temporário da última solicitação no `localStorage`
- Linha do tempo visual da solicitação
- Exibição do protocolo e do nome na tela de acompanhamento
- Seleção obrigatória de laudo médico e foto 3x4 antes de gerar a solicitação
- Validação local dos anexos; nenhum arquivo é enviado ou persistido ainda
- Campo para especificar o vínculo do responsável exibido somente quando “Outro” é selecionado
- Pré-visualização dinâmica de frente e verso das carteirinhas, com dados do formulário e foto selecionada
- Foto reposicionável por arrasto e zoom por gesto de pinça, com controles de ajuste e centralização
- Prévia vertical na proporção física de 54 × 85,6 mm, marcada como não oficial e sem controles de impressão ou download
- CPF do responsável no verso, telefone centralizado abaixo do rótulo e espaço reservado para o QR do laudo ao lado da assinatura

O armazenamento atual é temporário e local ao navegador. Os dados ainda não são enviados para um banco de dados, e os arquivos anexados ainda não são armazenados no Supabase. A prévia exibida no navegador não é uma barreira contra captura de tela ou acesso técnico às imagens; a emissão oficial continua sendo responsabilidade da Secretaria.

## Próximas etapas: análise da equipe e emissão

A interface administrativa ainda não foi implementada. Ela será desenvolvida depois da integração de um backend seguro para persistir as solicitações, autenticar os membros da equipe e armazenar os laudos com acesso privado. Essa será a próxima etapa funcional do projeto, antes de habilitar a análise e a emissão reais.

Na área administrativa, a equipe deverá conseguir:

- Consultar a fila de solicitações e conferir os dados enviados pelo cidadão
- Abrir os documentos anexados de forma autenticada e validar o laudo
- Aprovar ou recusar o laudo, registrando a decisão e, quando necessário, o motivo
- Dar o aval final para a emissão da carteirinha; uma solicitação aprovada pela equipe poderá seguir para emissão oficial

Como etapa final do fluxo, após a aprovação da equipe, o cidadão ou responsável deverá ser solicitado a criar a senha que protegerá o laudo. Depois dessa definição, o sistema deverá gerar o QR Code e incluí-lo na arte oficial da carteirinha. A leitura do QR Code deverá solicitar a senha antes de exibir o laudo integral; o arquivo não poderá ficar acessível por um link público direto. A senha deverá ser armazenada de forma segura, nunca impressa na carteirinha ou incluída no QR Code, e o acesso deverá prever limitação de tentativas e meios seguros para trocar ou redefinir a senha.

---

## Estrutura de pastas

```
src/
├── components/
│   ├── FormularioBase.jsx          # Formulário reutilizável para CIPTEA e Girassol
│   ├── FileUploadList.jsx          # Lista visual de imagens selecionadas
│   ├── PreVizualizacaoCiptea.jsx   # Estrutura reservada para pré-visualização
│   └── mascaras.css                # Estilos dos campos com máscara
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
| Persistência temporária no navegador | Concluído |
| Seleção e validação obrigatória dos anexos | Concluído no protótipo |
| Linha do tempo de acompanhamento | Concluído visualmente; dados reais pendentes |
| Upload persistente de documentos | Pendente |
| Envio de atualizacao sobre o andamento da carteirinha (WhatsApp/e-mail) | Pendente |
| Autenticação (Supabase) | Pendente |
| Banco de dados (Supabase) | Pendente |
| Pré-visualização dinâmica da carteirinha | Concluída no protótipo; impressão oficial restrita à Secretaria |
| QR Code da carteirinha | Pendente; após aprovação e definição de senha pelo cidadão/responsável, dará acesso protegido ao laudo |

---

## Desenvolvido por

**Matheus da Rocha Silva** — Estagiário de TI  
Secretaria Municipal de Direitos Humanos — Prefeitura de Japeri, RJ