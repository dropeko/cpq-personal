# CPQ-3.0

Site web para cálculo de propostas

# Getting started

1. Instalar NodeJS

2. Instalar MongoDB, criar uma conecção e um banco de dados

3. Instalar e executar backend:
    ``` bash
    cd backend
    npm install
    npm run dev
    ```
    - Configurar .env
        - MONGODB_URI
        - JWT_SECRET
    

4. Instalar e executar frontend:
    ``` bash
    cd frontend
    npm install
    npm start
    ```

# SharePoint Repository via Microsoft Graph

## O que foi implementado

- Backend Node/Express com autenticaÃ§Ã£o Microsoft (OAuth2 Authorization Code via MSAL).
- SessÃ£o persistida no backend (cookie HTTP-only + `connect-mongo`).
- Endpoints `/api/repos/*` para operaÃ§Ãµes de explorer:
  - listar, criar pasta, upload resumÃ­vel, mover, renomear, excluir, preview.
- Endpoint de webhook Graph: `POST /api/webhooks/graph` (com validaÃ§Ã£o de `validationToken`).
- Endpoint de webhook Ploomes: `POST /api/webhooks/ploomes` (cria negÃ³cio automaticamente no CPQ quando o deal nasce no Ploomes).
- Fallback de sincronizaÃ§Ã£o via delta polling (cron interno configurÃ¡vel por env).
- MongoDB com coleÃ§Ãµes:
  - `repositories` (mapeamento repo -> site/drive/root),
  - `fileMetadata` (tags, favorito, notas),
  - `repoSyncState` (deltaLink/sync state).
- Frontend Explorer em:
  - `frontend/public/repository-explorer.html`
- Card SharePoint por negócio na página `business` com abas:
  - `Entradas`
  - `Saidas`
  - `Pedido de compras`

## Setup rÃ¡pido

1. Copie `backend/.env.example` para `backend/.env` e preencha os valores.
2. Garanta no Entra ID:
   - `REDIRECT_URI` registrado (ex.: `http://localhost:3000/api/graph/auth/callback`)
   - Scopes delegated mÃ­nimos:
     - `Files.ReadWrite`
     - `Sites.Read.All` (ou `Sites.ReadWrite.All` se necessÃ¡rio)
3. Rode backend e frontend.
4. Abra `http://127.0.0.1:8080/public/repository-explorer.html`.
5. Clique em **Conectar Microsoft**.
6. Se nÃ£o houver repo no banco e `DRIVE_ID` estiver no `.env`, o backend cria automaticamente um repositÃ³rio padrÃ£o.

## VariÃ¡veis de ambiente (Graph/SharePoint)

- `TENANT_ID`, `CLIENT_ID`, `CLIENT_SECRET`, `REDIRECT_URI`
- `SHAREPOINT_SITE_ID` ou `SHAREPOINT_HOSTNAME` + `SHAREPOINT_SITE_PATH`
- `DRIVE_ID`
- `ROOT_FOLDER_ID` ou `ROOT_FOLDER_PATH`
- `BUSINESS_FILES_ROOT_FOLDER_NAME` (pasta raiz para arquivos por negócio)
- `SESSION_SECRET`
- `GRAPH_DELEGATED_SCOPES`
- `GRAPH_DELTA_POLLING_ENABLED`, `GRAPH_DELTA_POLL_INTERVAL_MINUTES`
- `MAX_UPLOAD_FILE_SIZE_BYTES`, `UPLOAD_CHUNK_SIZE_BYTES`
- `PLOOMES_BASE_URL`, `PLOOMES_USER_KEY`
- `PLOOMES_TARGET_PIPELINE_IDS` (um ou mais IDs, separados por virgula)
- `PLOOMES_TARGET_PIPELINE_ID`
- `PLOOMES_WEBHOOK_SECRET`
- `PLOOMES_WEBHOOK_OWNER_ID` ou `PLOOMES_WEBHOOK_OWNER_EMAIL`

## Endpoints novos (backend)

- `GET  /api/graph/auth/login`
- `GET  /api/graph/auth/callback`
- `GET  /api/graph/auth/me`
- `POST /api/graph/auth/logout`
- `GET  /api/repos`
- `POST /api/repos`
- `GET  /api/repos/:repoId`
- `GET  /api/repos/:repoId/items?parentId=<idOpcional>`
- `POST /api/repos/:repoId/folders`
- `POST /api/repos/:repoId/upload-session`
- `POST /api/repos/:repoId/upload-finalize`
- `POST /api/repos/:repoId/move`
- `PATCH /api/repos/:repoId/items/:itemId`
- `DELETE /api/repos/:repoId/items/:itemId`
- `POST /api/repos/:repoId/items/:itemId/preview`
- `POST /api/repos/:repoId/sync` (delta manual)
- `POST /api/webhooks/graph`
- `POST /api/webhooks/ploomes?token=<PLOOMES_WEBHOOK_SECRET>`
- `GET  /businesses/:id/sharepoint/files?tab=comercial-entradas|comercial-saidas|operacoes-entradas|operacoes-saidas`
- `POST /businesses/:id/sharepoint/upload-session`
- `POST /businesses/:id/sharepoint/upload-finalize`
- `POST /businesses/:id/sharepoint/items/:itemId/preview`
- `PATCH /businesses/:id/sharepoint/items/:itemId`
- `DELETE /businesses/:id/sharepoint/items/:itemId`

## Organização recomendada no SharePoint (por negócio)

Dentro do repositório configurado no `DRIVE_ID`:

- `BUSINESS_FILES_ROOT_FOLDER_NAME/`
  - `<businessId>/`
    - `Comercial/`
      - `Entradas/`
      - `Saidas/`
    - `Operacoes/`
      - `Entradas/`
      - `Saidas/`

## Sites.Selected (opcional)

Se optar por `Sites.Selected`, a permissÃ£o no app registration nÃ£o basta: Ã© necessÃ¡rio conceder acesso ao site explicitamente (grant por site) via Graph/PowerShell de administraÃ§Ã£o. Sem esse grant, as chamadas ao drive do site retornam `403`.

## SeguranÃ§a aplicada

- Tokens Microsoft nunca sÃ£o expostos ao frontend.
- SessÃ£o com cookie HTTP-only.
- ValidaÃ§Ã£o de nomes de arquivos/pastas (sem path traversal).
- Limite bÃ¡sico de taxa para rotas `/api` sensÃ­veis.
- Tratamento de erro do Graph com cÃ³digo e `requestId` quando disponÃ­vel.

# Running in Container

1. Instalar Podman

2. Instalar Podman-compose:
    ```bash
    pip install podman-compose
    ```

2. Inicializar machine do Podman:
    ```bash
    podman machine init
    podman machine start
    ```

3. Executar:
    ```bash
    podman-compose up --build
    ```

4. (Opcional) Utilizar extensão Container do VSCode:
    - Instalar extensão "Containers"
    - Ctrl + Shift + P e adicionar essa linha no arquivo setting.json:
        ``` 
        "containers.containerClient": "com.microsoft.visualstudio.containers.podman",
        ```

# Backend API Routes

Below is a summary of all backend API routes:

## User Routes
| Method | Path                  | Description                  |
|--------|-----------------------|------------------------------|
| POST   | users/signup          | Register a new user          |
| POST   | users/confirm-email   | Confirm user email           |
| POST   | users/forgot-password | Request password reset       |
| POST   | users/reset-password  | Reset password               |
| POST   | users/login           | Login user                   |
| GET    | users/info            | Get all users (auth)         |
| GET    | users/info/:id        | Get user by ID (auth)        |


## Business Routes
| Method | Path                | Description                  |
|--------|---------------------|------------------------------|
| GET    | businesses/         | Get all businesses (auth)    |
| GET    | businesses/:id      | Get business by ID (auth)    |
| POST   | businesses/         | Create a new business (auth) |
| DELETE | businesses/:id      | Delete business by ID (auth) |
| PUT    | businesses/:id      | Update business by ID (auth) |


## Document Routes
| Method | Path                           | Description                            |
|--------|--------------------------------|----------------------------------------|
| GET    | documents/                     | Get all documents (auth)               |
| GET    | documents/:id                  | Get document by ID (auth)              |
| POST   | documents/                     | Create a new document (auth)           |
| POST   | documents/:id                  | Create a new document version (auth)   |
| DELETE | documents/:id                  | Delete document by ID (auth)           |
| PUT    | documents/:id                  | Update document by ID (auth)           |
| PUT    | documents/version/:versionId   | Update document version by ID (auth)   |
| DELETE | documents/version/:versionId   | Delete document version by ID (auth)   |


## Data Routes
| Method | Path             | Description                  |
|--------|------------------|------------------------------|
| GET    | data/salaries    | Get all salaries (auth)      |
| GET    | data/other-costs | Get all other costs (auth)   |
| GET    | data/kits        | Get all kits (auth)          |


## Ploomes (CRM) Routes
| Method | Path           | Description                  |
|--------|----------------|------------------------------|
| GET    | crm/Contacts   | Get CRM contacts (auth)      |
| GET    | crm/Deals      | Get CRM deals (auth)         |
| POST   | api/webhooks/ploomes | Auto-create business from new deal webhook |

# Project Organization

```
├── backend
│   ├── controllers        <- Lógica dos controladores das rotas
│   ├── data               <- Dados de referência e scripts de importação
│   ├── logs               <- Arquivos de log do backend
│   ├── middleware         <- Middlewares personalizados
│   ├── models             <- Modelos Mongoose
│   ├── routes             <- Definição das rotas da API
│   ├── services           <- Serviços auxiliares
│   ├── utils              <- Funções utilitárias para o backend
│   ├── uploads            <- Arquivos enviados pelo usuário (foto de perfil)
│   ├── helpers.js         <- Funções utilitárias para o backend
│   ├── index.js           <- Ponto de entrada do backend (Express)
│   ├── package-lock.json
│   ├── package.json       <- Configuração do backend
│   └── README.md
│
├── frontend
│   ├── public                 <- Arquivos estáticos do frontend (HTML, CSS, imagens, dados)
│   │   ├── assets             <- Imagens e ícones
│   │   │   └── icons          <- Ícones SVG/PNG usados na interface
│   │   ├── css                <- Arquivos de estilo CSS
│   │   ├── data               <- Dados de referência (.json, .html, .docx)
│   │   │   └── propostaPadraoFiles <- Arquivos auxiliares para propostas padrão
│   │   ├── shared             <- Componentes HTML reutilizáveis (sidebar, actionbar, etc)
│   │   ├── vendor             <- Bibliotecas de terceiros usadas no frontend
│   │   ├── business.html
│   │   ├── confirm_email.html
│   │   ├── cronogram.html
│   │   ├── dashboard.html
│   │   ├── forgot_password.html
│   │   ├── histogram.html
│   │   ├── inicio.html
│   │   ├── login.html
│   │   ├── reset_password.html
│   │   ├── signup.html
│   │   └── tecproposal.html
│   ├── references             <- Documentação e princípios de software
│   ├── src                    <- Núcleo da aplicação frontend (JS)
│   │   ├── services           <- Serviços de comunicação com backend e autenticação
│   │   ├── state              <- Gerenciamento de estado da aplicação
│   │   │   └── histogram      <- Estado e lógica específica de histogramas (calculator, mutations, schema, utils...)
│   │   ├── utils              <- Funções utilitárias (ex: dom.js, jsonExporter.js, jsonImporter.js...)
│   │   ├── views              <- Componentes de interface (JS)
│   │   │   ├── histogram      <- Views relacionadas a histogramas e modais
│   │   │   ├── login          <- Views para autenticação e recuperação de senha
│   │   │   ├── proposal       <- Views para propostas técnicas
│   │   │   └── shared         <- Componentes compartilhados (Sidebar, ActionBar, Modais)
│   │   ├── business.js
│   │   ├── dashboard.js
│   │   ├── histogram.js
│   │   ├── proposal.js
│   │   ├── router.js
│   │   └── README.md
│   ├── dev-server.js
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package-lock.json
│   ├── package.json           <- Configuração do frontend
│   ├── TESTING.md
│   └── TODO.md
│
├── .gitignore                 <- Arquivos ignorados pelo git
├── LICENSE
├── Dockerfile
├── docker-compose.yml         <- Arquivo de configuração do docker
├── package.json               <- Configuração do projeto Node.js (raiz)
└── README.md
```

## i18n base (PT/EN)

A base i18n foi adicionada no frontend com suporte a `pt-BR` e `en-US`.

### Runtime

- Modulo: `frontend/src/i18n/index.js`
- Dicionarios base: `frontend/src/i18n/locales/pt-BR.js` e `frontend/src/i18n/locales/en-US.js`
- Persistencia de idioma: `localStorage` (`smartcpq.locale`)
- Override rapido por URL: `?lang=en-US` ou `?lang=pt-BR`

### Extracao automatica de textos

No diretorio `frontend`, rode:

```bash
npm run i18n:extract
```

Arquivos gerados:

- `frontend/public/locales/pt-BR.auto.json`
- `frontend/public/locales/en-US.auto.json`
- `frontend/reports/i18n-candidates.json`

Obs.: o arquivo `en-US.auto.json` sai com valores vazios para traducao manual/revisao.
# AWS deployment

1) Set variables (PowerShell)
```powershell
$REGION="us-east-1"
$VPC_ID="vpc-3e339445"
$KEY_NAME="cpq3-pietro"
$INSTANCE_NAME="cpq-ec2"
```

2) Get latest Amazon Linux 2023 ARM64 AMI (for t4g)
```powershell
$AMI_ID = aws ssm get-parameter `
  --region $REGION `
  --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 `
  --query "Parameter.Value" --output text
$AMI_ID
```

3) Pick a default subnet in that VPC
```powershell
$SUBNET_ID = aws ec2 describe-subnets `
  --region $REGION `
  --filters Name=vpc-id,Values=$VPC_ID Name=map-public-ip-on-launch,Values=true `
  --query "Subnets[0].SubnetId" --output text
$SUBNET_ID
```

4) Create security group
```powershell
$SG_ID = aws ec2 create-security-group `
  --region $REGION `
  --group-name cpq-ec2-sg `
  --description "CPQ EC2 SG" `
  --vpc-id $VPC_ID `
  --query "GroupId" --output text
$SG_ID
```

5) Add inbound rules
SSH only from your IP
HTTP from anywhere
```powershell
$MY_IP = (Invoke-RestMethod "https://checkip.amazonaws.com").Trim()

aws ec2 authorize-security-group-ingress --region $REGION --group-id $SG_ID --protocol tcp --port 22 --cidr "$MY_IP/32"
aws ec2 authorize-security-group-ingress --region $REGION --group-id $SG_ID --protocol tcp --port 8080 --cidr "0.0.0.0/0"
aws ec2 authorize-security-group-ingress --region $REGION --group-id $SG_ID --protocol tcp --port 8080 --cidr "0.0.0.0/0"
```

6) Launch EC2 t4g.small with 20GB gp3 disk
```powershell
$INSTANCE_ID2 = aws ec2 run-instances `
  --region $REGION `
  --image-id $AMI_ID `
  --instance-type t4g.small `
  --key-name $NEW_KEY `
  --security-group-ids $SG_ID `
  --subnet-id $SUBNET_ID `
  --block-device-mappings "DeviceName=/dev/xvda,Ebs={VolumeSize=20,VolumeType=gp3,DeleteOnTermination=true}" `
  --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=cpq-ec2-2}]" `
  --query "Instances[0].InstanceId" --output text
```
7) Wait until running + get public IP
```powershell
aws ec2 wait instance-running --region $REGION --instance-ids $INSTANCE_ID

$PUBLIC_IP = aws ec2 describe-instances `
  --region $REGION `
  --instance-ids $INSTANCE_ID `
  --query "Reservations[0].Instances[0].PublicIpAddress" `
  --output text
$PUBLIC_IP
```

8) SSH into instance
```powershell
ssh -i "$env:USERPROFILE\.ssh\cpq3-pietro" ec2-user@$PUBLIC_IP
```
(Adjust pem path if needed.)

9) Install Docker + Compose plugin (inside EC2)
Reconnect SSH (group change applies after reconnect).
```powershell
sudo dnf install -y git docker
sudo systemctl enable --now docker
sudo usermod -aG docker ec2-user
mkdir -p ~/.docker/cli-plugins
curl -SL https://github.com/docker/compose/releases/download/v2.27.0/docker-compose-linux-aarch64 -o ~/.docker/cli-plugins/docker-compose
chmod +x ~/.docker/cli-plugins/docker-compose

ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub
git clone git@github.com:ISQBrasil/CPQ-3.0.git ~/CPQ-3.0
cd ~/CPQ-3.0
```

10) Configure ambient variables in .env file
```powershell
scp -i "$env:USERPROFILE\.ssh\cpq3-pietro" `
  "backend\.env" `
  ec2-user@98.81.108.239:~/CPQ-3.0/backend/.env
```

11) Run containers
```powershell
sudo usermod -aG docker ec2-user
newgrp docker

docker compose up -d --build --remove-orphans
docker compose ps
docker compose logs -f
```

12) Send mongodb from local server to EC2
```powershell
ssh -T srv-aplicacoes-pietro "bash -lc 'docker exec cpq-mongo mongodump --db cpqdb --archive --gzip > /tmp/cpqdb.archive'"
scp srv-aplicacoes-pietro:/tmp/cpqdb.archive .\cpqdb.archive
scp .\cpqdb.archive cpq-ec2:/tmp/cpqdb.archive
ssh -T cpq-ec2 "cat /tmp/cpqdb.archive | docker exec -i cpq-mongo mongorestore --archive --gzip --drop --nsInclude='cpqdb.*' --verbose"
```

12) Access app
http://cpq.isqbrasil.com.br:8080/public/login.html
