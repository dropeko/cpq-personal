# Backend API Endpoints Specification

## User

Essas ficarão na página de autenticação, coloque no frontend checagens do tipo: "Necessários preencher o campo de Email e senha" e "Senhas não coincidem"

### Sign Up
POST /users/signup  
Body: { firstName, lastName, email, password }  
Response: { message, token }  
Registers a new user.

### Login
POST /users/login  
Body: { email, password }  
Response: { user fields..., token }  
Authenticates user and returns JWT token.

Para o botão de compartilhamento de proposta, você pode usar esse endpoint para buscar os nomes dos usuários para exibir em uma lista de seleção.
### Get All User Info
GET /users/info
Response: Array of { firstName, lastName, email, profilePicture, role, createdAt, updatedAt }  
Returns a list of all user information except password.

### Get User Info by ID
GET /user/info/:id
Response: { firstName, lastName, email, profilePicture, role, createdAt, updatedAt }  
Returns detailed information about a specific user.


## Histograms (Protected: Requires Auth Token)

A side bar chamará isso para poder exibir o nome das propostas ao lado
### Get All Histograms
GET /histogram/
Header: Authorization: Bearer <token>
Response: Array of Histograms metadata and version IDs
Returns all Histograms accessible by the user.

A side bar chamará isso para poder abrir uma proposta
### Get Single Histogram
GET /histogram/:id
Header: Authorization: Bearer <token>
Response: Histogram object with populated versions
Returns a specific histogram by ID, including all its version objects.

Criar botões em locais de sua escolha para criação de cotação
### Create Histogram
POST /histogram/
Header: Authorization: Bearer <token>
Body: Histogram fields
Response: Created histogram object
Creates a new histogram and its initial version.

### Create Histogram Version
POST /histogram/:id
Header: Authorization: Bearer <token>
Body: HistogramVersion fields
Response: { versionId }
Creates a new version for an existing histogram.

### Update Histogram
PUT /histogram/:id
Header: Authorization: Bearer <token>
Body: Histogram fields, optionally histogramVersions (array of updates)
Response: Updated histogram object
Updates histogram metadata and/or its associated versions.

### Delete Histogram
DELETE /histogram/:id
Header: Authorization: Bearer <token>
Response: { message }
Deletes a histogram and all its associated versions.

Botão de deletar dentro da cotação
### Delete Histogram
DELETE /histogram/:id
Header: Authorization: Bearer <token>  
Response: { message }  
Deletes a histogram.

## Data
Para selecionar salários, outros custos e kits ao preencher a cotação, o frontend chamará esses endpoints para popular os dropdowns.

### Get Salaries
GET /data/salaries
Header: Authorization: Bearer <token>  
Response: Array of salaries

### Get Other Costs
GET /data/other-costs
Header: Authorization: Bearer <token>  
Response: Array of other costs

### Get Kits
GET /data/kits
Header: Authorization: Bearer <token>  
Response: Array of kits

---

**Notes:**
- All protected endpoints require a valid JWT token in the Authorization header.
- Error responses are in the format { error: string }.
- For histogram endpoints, access is restricted to histograms owned or shared with the authenticated user.