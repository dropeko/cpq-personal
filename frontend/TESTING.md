# Guia de Testes Automatizados

Este documento descreve como rodar e escrever testes automatizados para o projeto smartCPQ. Utilizamos o [Jest](https://jestjs.io/) como framework de testes para garantir a qualidade e a estabilidade da lógica de negócio principal.

## Filosofia de Testes e Qualidade da Arquitetura

A arquitetura desta aplicação foi projetada com a testabilidade como um pilar fundamental, seguindo princípios de código limpo como a **Separação de Responsabilidades (SOLID)**.

1.  **Lógica de Negócio Isolada**: O "cérebro" da aplicação, o `core/calculator.js`, e o "coração" que gerencia os dados, o `state/mutations.js`, são compostos por **funções puras**.
    -   **O que é uma Função Pura?** É uma função que, para uma mesma entrada, sempre produz a mesma saída, sem causar "efeitos colaterais" (como modificar o DOM, fazer chamadas de API ou alterar variáveis globais).

2.  **Por que isso é importante?**
    -   **Testes Previsíveis e Confiáveis**: Como as funções são puras, podemos testá-las de forma isolada, fornecendo um estado de entrada e verificando se a saída é exatamente a esperada. Isso elimina a complexidade de simular interações com a interface ou outras partes do sistema.
    -   **Confiança nos Cálculos**: Ao cobrir 100% do `calculator.js` com testes, garantimos que a lógica financeira — a parte mais crítica do sistema — é precisa e livre de erros.
    -   **Manutenção Simplificada**: Qualquer alteração ou nova regra de negócio pode ser validada por um novo teste, garantindo que a mudança não quebrou nenhum cálculo existente (prevenção de regressão).

Essa abordagem nos permite desenvolver novas funcionalidades com mais velocidade e confiança, sabendo que a base do nosso sistema é sólida e verificada por uma suíte de testes automatizados.

## Por que Testamos?

Os testes automatizados, especialmente os testes unitários, são cruciais para:

- **Garantir a Correção:** Verificar se a lógica de negócio (mutações de estado, cálculos) funciona como esperado.
- **Prevenir Regressões:** Garantir que novas alterações não quebrem funcionalidades existentes.
- **Facilitar a Refatoração:** Permitir grandes melhorias na estrutura do código com a segurança de que o comportamento principal não foi alterado.

Nossa arquitetura, com a lógica de mutação isolada em `src/state/mutations.js`, é ideal para testes unitários, pois as funções são puras e fáceis de testar de forma isolada.

## Como Rodar os Testes

1.  **Instalar as Dependências:** Se esta é a primeira vez que você está configurando o projeto, abra o terminal na pasta raiz e rode:
    ```bash
    npm install
    ```

2.  **Executar os Testes:** Para rodar todos os testes uma vez, use o comando:
    ```bash
    npm test
    ```

    O Jest irá procurar todos os arquivos que terminam em `.test.js` na pasta `src/` e executá-los, mostrando um relatório no final.

### Modo Interativo (`--watch`)

O script de teste no `package.json` já está configurado para rodar em modo "watch". Isso significa que, após rodar `npm test`, o Jest continuará ativo, monitorando suas alterações. Ao salvar um arquivo de código ou de teste, ele re-executará os testes relevantes automaticamente, agilizando o desenvolvimento.

## Como Escrever Testes

Seguimos algumas convenções para manter os testes organizados:

- **Localização:** Um arquivo de teste para `arquivo.js` deve ser nomeado `arquivo.test.js` e colocado na mesma pasta.
- **Estrutura (Arrange-Act-Assert):** Cada teste deve seguir um padrão claro:
  1.  **Arrange (Organizar):** Prepare o cenário. Crie um estado inicial limpo.
  2.  **Act (Agir):** Execute a função que você quer testar.
  3.  **Assert (Verificar):** Verifique se o resultado da ação é o esperado usando `expect`.

### Exemplo (`mutations.test.js`)

```javascript
describe('State Mutations', () => {
  let state;

  beforeEach(() => {
    state = getInitialState(); // Arrange: Estado limpo antes de cada teste
  });

  it('should add a new column to the grid', () => {
    // Act
    mutations.addColumn(state);

    // Assert
    expect(state.grid.columns.length).toBe(1);
    expect(state.grid.nextColId).toBe(2);
  });
});
```