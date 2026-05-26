# Manual de Utilizacao - smartCPQ (versao amigavel)

## Bem-vindo
Este manual foi escrito para ajudar voce a usar o smartCPQ no dia a dia de forma simples. A ideia e que voce consiga entrar no sistema, criar negocios, montar propostas, versionar documentos e fechar entregas sem depender de suporte tecnico. Ao longo do texto, voce vai encontrar o caminho recomendado para cada etapa de trabalho, com foco no que aparece na tela e no que cada acao muda no sistema.

Se voce precisar de um nivel mais tecnico, com inventario completo de controles, IDs e componentes de interface, use o anexo: [MANUAL_CONTROLES_REFERENCIA.md](c:/Users/peterson.neves/Documents/CPQ-3.0/MANUAL_CONTROLES_REFERENCIA.md).

## Como o smartCPQ esta organizado
No smartCPQ, tudo gira em torno de um negocio. Dentro de cada negocio, voce cria documentos (como Histograma, Cronograma, QQP simplificada e Proposta tecnica). Cada documento pode ter varias versoes, e uma delas pode ser marcada como consolidada para representar a versao oficial.

Em termos praticos, o fluxo mais comum e: entrar no sistema, criar um negocio, criar um documento, preencher os dados, gerar preco quando aplicavel, salvar, criar novas versoes conforme revisoes e consolidar a versao aprovada.

## Acesso ao sistema
Quando voce nao esta autenticado, o sistema leva automaticamente para a tela de login. Se a sessao expirar, o comportamento e o mesmo: voce precisa entrar novamente. Na tela de login, informe email e senha e clique em Entrar. Caso nao tenha conta, use Cadastre-se. Se ja tiver conta, mas esqueceu a senha, use o link de recuperacao.

No cadastro, preencha seus dados e finalize. Dependendo da configuracao, pode ser necessario confirmar o email antes do primeiro acesso completo. Para isso, use a tela de confirmacao e informe o codigo recebido.

## Navegacao principal
A barra lateral e o seu painel de navegacao. E por ela que voce acessa Dashboard, lista de negocios, Operacoes, Licoes aprendidas, Repositorio online e, quando permitido, a area Admin. O botao Sair encerra a sessao. O menu tambem pode ser recolhido para dar mais espaco na tela.

Outro ponto importante: o que aparece na barra lateral depende das permissoes do seu perfil. Se alguma pagina nao estiver visivel para voce, normalmente significa que ela nao foi liberada para o seu usuario ou time.

## Criando um novo negocio
O botao Criar novo negocio abre um assistente simples. Nele, voce informa cliente, titulo, data e descricao. Em ambientes com CRM integrado, o sistema tenta trazer clientes e deals para facilitar o preenchimento. Existe tambem a opcao de criacao sem CRM, mas ela deve ser usada apenas em cenarios excepcionais.

Quando o negocio e criado, voce e levado direto para a tela dele. Esse redirecionamento e um bom sinal de que a operacao foi concluida com sucesso.

## Entendendo a tela do negocio
A tela do negocio concentra praticamente tudo o que voce precisa para gerenciar proposta e fechamento. Na parte superior, voce ve dados como nome, cliente, data, briefing e indicadores de status. Tambem existem atalhos para editar o negocio, registrar interacoes e abrir recursos de apoio.

No centro da tela, fica a lista de propostas do negocio. E nela que voce cria novos documentos, filtra por periodo, ajusta escopo de visualizacao e acompanha quantas propostas estao vinculadas. Essa lista tambem mostra dados importantes como versoes, total, consolidacao e participacao no total do negocio.

## Criando documentos dentro do negocio
Quando voce clica em Nova proposta, abre um wizard de dois passos. Primeiro, voce escolhe o tipo de documento. Depois, define titulo e descricao inicial. Ao concluir, o sistema cria o documento e abre a tela correspondente automaticamente.

Os tipos mais comuns sao:
- Histograma, para composicao detalhada de custos e precificacao.
- Cronograma, para planejamento de tarefas e recursos com visao temporal.
- QQP simplificada, para precificacao rapida em tabela.
- Proposta tecnica, para documento narrativo e comercial.

## Barra de acoes (padrao dos documentos)
Nos documentos, voce sempre encontra uma barra de acoes com comportamento parecido. Ela permite salvar, salvar como, duplicar, criar nova versao, trocar versao, importar e exportar. Em telas de calculo, tambem aparece a acao de gerar preco. Em telas que usam base salarial, ha o botao de editar salarios. E em todas as propostas, voce pode abrir o bloco de notas para registrar interacoes.

Em uso real, o ciclo mais seguro e: editar, gerar preco (quando necessario), salvar, revisar e so depois exportar.

## Histograma na pratica
No Histograma, o trabalho normalmente comeca pela configuracao: data inicial, preenchimento de datas, modo de turno e colunas adicionais. Em seguida, voce preenche as funcoes e quantidades na grade. Depois disso, usa Gerar preco para atualizar os resultados.

A parte de resultados traz visoes separadas de mao de obra, logistica, outros custos e resumo final. A partir dela, voce consegue ajustar BDI, revisar margem, detalhar encargos trabalhistas e controlar o impacto de cada bloco no total final.

Tambem existem modais especificos para logistica por funcao e consulta de apoio, o que ajuda bastante em orcamentos com deslocamento, hospedagem e variacoes por local.

## Cronograma na pratica
No Cronograma, voce monta tarefas e colaboradores e define parametros como horas por dia. Depois de preencher a base, gera preco para atualizar os resultados financeiros.

Um diferencial dessa tela e o Gantt visual. Ele permite ajustar inicio, regra de duracao, zoom e tipo de cabecalho, facilitando apresentacao e validacao com equipe e cliente. Ao final, e comum exportar o cronograma em formatos de apoio.

## QQP simplificada na pratica
A QQP simplificada e ideal para cenarios de precificacao mais rapida. Voce preenche os itens da tabela, informa custos diretos e indiretos, aplica BDI e acompanha automaticamente preco final e margem.

Mesmo sendo mais enxuta, a recomendacao continua a mesma: salvar com frequencia e criar nova versao quando houver revisao importante.

## Proposta tecnica na pratica
Na Proposta tecnica, o foco sai da planilha e vai para narrativa. Voce preenche identificacao, equipe, escopo, metodologia, responsabilidades, prazos e valor, enquanto acompanha o preview do documento em tempo real.

Quando o texto estiver validado, voce pode exportar em DOCX preenchido ou PDF. Esse fluxo e muito usado para entregas formais ao cliente.

## Versoes e consolidacao
Versionar bem e o que protege historico e evita retrabalho. Sempre que houver mudanca relevante, crie nova versao antes de editar. Use nomes claros para cada versao, com contexto da revisao.

A consolidacao indica qual versao e oficial. Esse status pode ser ajustado no proprio documento e refletido na visao do negocio. Em resumo: versao consolidada e a referencia para leitura de fechamento.

## Controle do total do negocio
Na lista de propostas do negocio, voce encontra a opcao que define se uma proposta entra ou nao no total consolidado. Esse ajuste e essencial quando existem documentos de estudo, simulacoes ou cenarios alternativos que nao devem entrar no valor final.

Sempre que fizer esse ajuste, revise o card de total do negocio para confirmar que a soma ficou coerente com o escopo comercial valido.

## Matriz de contas controle
A matriz de contas controle, acessada dentro do negocio, ajuda a distribuir valores por mes. O fluxo mais comum e definir mes de inicio, duracao e usar preenchimento automatico. Quando necessario, habilite edicao manual para ajustes finos. Depois, salve e exporte para compartilhamento.

Esse recurso costuma ser usado por quem precisa transformar total de proposta em visao de planejamento financeiro mensal.

## Registros de interacao e licoes aprendidas
Tanto no negocio quanto nos documentos, o bloco de notas serve para registrar decisoes, combinados e contexto de revisoes. E possivel incluir texto, anexar imagem e usar transcricao por audio. O sistema tambem permite marcar registros como licao aprendida.

A pagina de Licoes aprendidas consolida esse conhecimento e permite buscar, filtrar e editar classificacao (categoria, subcategoria e justificativa). Na pratica, isso cria memoria organizacional e reduz repeticao de erro.

## Operacoes e projetos operacionais
A area de Operacoes traz um kanban por etapa do projeto, com busca e indicadores. Voce pode criar projeto diretamente por ali ou a partir de um negocio (duplicacao para operacoes).

Na tela do projeto operacional, existe um formulario detalhado para dados de execucao, responsaveis e referencias. Tambem ha uma area propria de interacoes e um card de SharePoint para organizar arquivos por abas.

## Repositorio online
O Repositorio online funciona como um explorador de arquivos conectado ao SharePoint. Voce pode navegar por pastas, buscar arquivos, criar pasta, renomear, excluir, enviar por drag-and-drop, abrir preview e sincronizar alteracoes.

Quando o repositorio ainda nao estiver configurado, a propria pagina oferece um formulario de setup inicial.

## Area administrativa
A area Admin e voltada para quem gerencia usuarios, permissoes e catalogos de referencia. Nela, voce consegue criar usuario, ajustar time, permissao de visualizacao, permissao de edicao e acesso por pagina.

Tambem e possivel redefinir senha de usuarios e manter catalogos como salarios, outros custos e kits. Como esses dados impactam calculo, qualquer alteracao deve ser feita com validacao e rastreabilidade.

## Boas praticas recomendadas
Trabalhe sempre com nomes claros para negocio e versao, salve com frequencia e consolide apenas o que foi efetivamente aprovado. Antes de exportar material final, confira se os documentos corretos estao contabilizando no total do negocio. E nunca deixe decisoes importantes fora do bloco de notas.

## Problemas comuns e solucao rapida
Se algo nao carregar, comece atualizando a pagina e confirmando se a sessao esta ativa. Se receber erro de permissao, valide com o admin se seu perfil tem acesso liberado. Se houver divergencia de valores, recalcule o documento, revise consolidacao e verifique o que esta contabilizando no total.

Em cenarios de problema com preview de arquivo, use a opcao de abrir em nova aba. Quando houver suspeita de sessao expirada, faca login novamente.

## Encerramento
Este manual foi pensado para ser usado no trabalho real, em rotina. Se voce seguir a sequencia de negocio -> documento -> versao -> consolidacao -> exportacao, a operacao tende a ficar previsivel e segura. Para auditoria tecnica de tela por tela, mantenha o anexo de controles como referencia complementar.
