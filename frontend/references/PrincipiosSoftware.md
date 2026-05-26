Princípios SOLID no Projeto smartCPQ v3

---

1. S - Single Responsibility Principle (Princípio da Responsabilidade Única)

"Uma classe ou módulo deve ter um, e somente um, motivo para mudar."

Este princípio foca em manter o código coeso, garantindo que cada parte do sistema tenha uma única e bem definida responsabilidade.

Exemplo Prático no Projeto:

A arquitetura do smartCPQ v3 divide claramente as responsabilidades em três camadas principais:

* core/calculator.js: Sua única responsabilidade é a lógica de negócio. Ele recebe o estado da aplicação e retorna todos os valores calculados (custos, totais, BDI, etc.). Ele não sabe como a UI é renderizada nem como o estado é armazenado. Seu único motivo para mudar é se uma regra de cálculo financeiro for alterada.
* state/mutations.js: Sua única responsabilidade é modificar o estado. Contém funções puras que recebem o estado atual e um payload, e aplicam as alterações. Ele não se preocupa com cálculos derivados ou com a notificação da UI. Seu único motivo para mudar é se a estrutura do estado ou a forma como ele é alterado precisar ser ajustada.
* views/**/*.js (Ex: FinalTotalsView.js): A única responsabilidade de cada View é apresentar uma parte do estado na UI e capturar as interações do usuário. Por exemplo, o FinalTotalsView.js apenas ouve as mudanças no estado e renderiza o card de "Resumo final do projeto". Ele não sabe como os totais são calculados. Seu único motivo para mudar é se o layout desse card precisar ser alterado.

Essa separação é a base da testabilidade e manutenibilidade do projeto.

---

2. O - Open/Closed Principle (Princípio Aberto/Fechado)

"Entidades de software (classes, módulos, funções) devem ser abertas para extensão, mas fechadas para modificação."

Isso significa que você deve ser capaz de adicionar novas funcionalidades sem alterar o código existente.

Exemplo Prático no Projeto:

O sistema de estado e mutações é um ótimo exemplo. Para adicionar uma nova funcionalidade que modifica o estado, não é necessário alterar o núcleo do serviço de estado (state/index.js) ou o sistema de notificação (state/subscriptions.js).

* Cenário: Imagine que precisamos adicionar uma nova ação: "Limpar apenas os custos de logística".
* Extensão (sem modificar o núcleo):
  1. Criamos uma nova função pura no arquivo state/mutations.js, como clearLogisticsCosts(state).
  2. Exportamos essa nova mutação.
  3. No state/index.js, adicionamos um novo método público, como clearLogistics(), que chama a nova mutação e, em seguida, forceRecalculate().
  4. Em uma View (ex: ActionsView.js), adicionamos um novo botão que chama state.clearLogistics().

O código central que gerencia o estado, os cálculos e as notificações permanece fechado para modificação, mas o sistema como um todo está aberto para a extensão com novas mutações e funcionalidades.

---

3. L - Liskov Substitution Principle (Princípio da Substituição de Liskov)

"Subtipos devem ser substituíveis por seus tipos base."

Embora mais comum em linguagens orientadas a objetos com herança clássica, o conceito pode ser aplicado em JavaScript pensando em "comportamentos esperados".

Exemplo Prático no Projeto:

Podemos pensar nos diferentes tipos de "itens de custo" que contribuem para o custo total. O calculator.js espera que cada fonte de custo (mão de obra, logística, outros custos) produza um resultado numérico (um subtotal).

* Tipo Base (Conceitual): Uma "Fonte de Custo" que, ao ser processada, retorna um valor total.
* Subtipos:
  * O cálculo de Mão de Obra.
  * O cálculo de Logística.
  * O cálculo de Outros Custos.

O calculator.js pode somar os resultados de calculateLaborTotal(), calculateLogisticsTotal() e calculateOtherCostsTotal() para obter o grandTotal. Se amanhã criarmos uma nova fonte de custo, como "Custos de Licenciamento de Software", desde que a função calculateLicenseCost() retorne um número, ela pode ser "substituída" ou adicionada aos cálculos existentes sem quebrar a lógica principal.

---

4. I - Interface Segregation Principle (Princípio da Segregação de Interface)

"Nenhum cliente deve ser forçado a depender de métodos que não usa."

Este princípio sugere que interfaces grandes e monolíticas devem ser divididas em interfaces menores e mais específicas, para que os clientes (outras classes/módulos) só precisem saber sobre os métodos que são relevantes para eles.

Exemplo Prático no Projeto:

A API pública do módulo state (state/index.js) funciona como uma "fachada" que expõe métodos específicos para cada tipo de interação, em vez de uma única função genérica updateState(action, payload).

* Uma View como HistogramControlsView.js precisa adicionar e remover colunas. Ela usa state.addColumn() e state.removeLastColumn().
* Uma View como BdiModalView.js só precisa atualizar os dados do BDI. Ela usa state.updateBdi(...).
* Uma célula da grade (HistogramView.js) só precisa atualizar seu próprio valor, usando state.updateCell(...).

Cada View depende apenas da parte da "interface" do módulo de estado que lhe interessa, sem precisar conhecer todas as outras mutações possíveis. Isso torna o acoplamento entre as Views e o Estado mais fraco e o código mais claro.

---

5. D - Dependency Inversion Principle (Princípio da Inversão de Dependência)

"Módulos de alto nível não devem depender de módulos de baixo nível. Ambos devem depender de abstrações. Abstrações não devem depender de detalhes. Detalhes devem depender de abstrações."

A ideia central é que as partes mais importantes do seu código (lógica de negócio) não devem depender diretamente de detalhes de implementação (como UI, banco de dados, APIs externas).

Exemplo Prático no Projeto:

Este é um dos princípios mais fortes na arquitetura do smartCPQ v3.

* Módulo de Alto Nível: As Views (ex: FinalTotalsView.js), que são a parte da aplicação mais próxima do usuário.
* Módulo de Baixo Nível: O core/calculator.js, que contém a lógica de negócio crítica.

A inversão ocorre porque a View não depende diretamente do Calculador. Em vez disso, ambos dependem de uma abstração: o objeto de estado.

1. A View (FinalTotalsView.js) se inscreve no módulo de estado (state.subscribe(...)) para receber atualizações. Ela não sabe quem ou o que calcula os totais. Ela apenas lê os valores do objeto de estado que recebe.
2. O Calculador (calculator.js) também não conhece nenhuma View. Ele simplesmente recebe o objeto de estado, executa seus cálculos e retorna um resultado.
3. O orquestrador (state/index.js) é quem faz a ponte: quando uma mutação ocorre, ele passa o estado para o calculador e, em seguida, notifica as Views com o estado atualizado.

Dessa forma, a lógica de negócio (calculator.js) poderia ser reutilizada em um ambiente completamente diferente (ex: um script de linha de comando ou um backend Node.js) sem qualquer alteração, pois ela não depende de detalhes de implementação da UI (DOM, Views).