# Sistema de Carteirinhas CIPTEA e Girassol

Sistema web para solicitação de carteirinhas de identificação para pessoas com Transtorno do Espectro Autista (CIPTEA) e pessoas com deficiências invisíveis (Girassol).

Desenvolvido para a **Secretaria Municipal de Direitos Humanos (SEMDIH)** da **Prefeitura de Japeri — RJ**.

---

## Sobre o projeto

O sistema permite que o cidadão:
- Preencha um formulário online com seus dados pessoais
- Envie foto 3x4 e laudo médico (PDF ou imagem)
- Solicite a emissão de sua carteirinha física
- Acompanhe o andamento da solicitação em tempo real através de uma linha do tempo de status
- Receba notificação referente a emissão da carteirinha via WhatsApp ou e-mail assim que estiver pronta para retirada na secretaria

A carteirinha contará com um QR code que, ao ser escaneado por profissionais de saúde, segurança ou atendimento, dará acesso ao laudo médico e informações relevantes da pessoa, facilitando um atendimento mais adequado às suas necessidades.

---

## Tecnologias utilizadas

| Tecnologia | Versão | Uso |
|---|---|---|
| React | 19 | Interface do usuário |
| Vite | 8 | Bundler e servidor de desenvolvimento |
| Chakra UI | v3 | Componentes e estilização |
| React Router DOM | v7 | Navegação entre páginas |
| IMask | — | Máscaras de input (CPF, telefone, CEP) |
| Supabase | — | Backend, autenticação e storage *(em integração)* |

---

## Estrutura de pastas

```
src/
├── components/
│   ├── FormularioBase.jsx   # Formulário reutilizável compartilhado entre CIPTEA e Girassol
│   └── FileUploadList.jsx   # Componente de upload de arquivos
├── pages/
│   ├── Login.jsx            # Página de login
│   ├── Home.jsx             # Página inicial com seleção do tipo da carteirinha
│   ├── FormCiptea.jsx       # Formulário da Carteirinha CIPTEA
│   └── FormGirassol.jsx     # Formulário da Carteirinha Girassol
├── assets/                  # Imagens e banners das carteirinhas
├── App.jsx                  # Configuração de rotas
└── main.jsx                 # Ponto de entrada da aplicação
```

---

## Rotas da aplicação

| Rota | Página |
|---|---|
| `/` | Login |
| `/home` | Home |
| `/ciptea` | Formulário CIPTEA |
| `/girassol` | Formulário Girassol |
| `/CarteirinhaGerada` | Acesso ao andamento da solicitação |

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

Acesse `http://localhost:5173` no navegador.

---

## Status do projeto

| Funcionalidade | Status |
|---|---|
| Roteamento entre páginas | Concluído |
| Página de Login | Concluído | Será estilizada |
| Página Home | Concluído | Será estilizada |
| Formulário CIPTEA | Concluído |  
| Formulário Girassol | Concluído |
| Máscaras de input (IMask) | Concluído |
| Integração ViaCEP | Em desenvolvimento |
| Integração IBGE | Em desenvolvimento |
| Linha do tempo de acompanhamento | Pendente |
| Envio da carteirinha (WhatsApp/e-mail) | Pendente |
| Autenticação (Supabase) | Pendente |
| Banco de dados (Supabase) | Pendente |
| Pré-visualização da carteirinha | Pendente |
| QR Code | Pendente |

---

## Desenvolvido por

**Matheus da Rocha Silva** — Estagiário de TI  
Secretaria Municipal de Direitos Humanos — Prefeitura de Japeri, RJ