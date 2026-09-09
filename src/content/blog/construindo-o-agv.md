---
title: "Construindo o AGV: do problema de atualização à arquitetura de plugins com apoio de IA"
description: "Como uma instalação desatualizada no Fedora 44 levou à criação de um gerenciador extensível para diferentes formas de distribuição do Google Antigravity no Linux — e o que esse processo ensinou sobre engenharia com apoio de IA."
publishedAt: 2026-09-07
tags: [ Código, Engenharia, IA ]
---

**Resumo:** uma instalação desatualizada do Google Antigravity no Fedora 44 levou à criação do AGV, um gerenciador com
arquitetura de plugins para Antigravity IDE, CLI e SDK no Linux. O artigo mostra como o problema foi investigado, por
que parte da solução foi reutilizada, como o escopo e a arquitetura foram definidos e de que forma diferentes
ferramentas de IA participaram da implementação sem assumir as decisões do projeto.

Uma pergunta tem orientado meus estudos e projetos recentes:

> **Qual problema isso resolve?**

Ela parece simples, mas muda a forma de desenvolver. Em vez de começar por uma tecnologia, um padrão ou uma arquitetura,
começo pela necessidade concreta.

Foi assim que surgiu o **AGV (AntiGravity Version)**.

O projeto nasceu quando tentei instalar a Antigravity IDE no Fedora 44 usando RPM e DNF. Minha expectativa era obter uma
instalação integrada ao sistema, com atualização e remoção controladas pelo gerenciador de pacotes da distribuição.

A instalação funcionou, mas entregou a versão **1.23.2**, enquanto versões mais recentes já estavam disponíveis por
outros canais.

Essa diferença levou primeiro a uma investigação, depois a uma automação e, por fim, a uma arquitetura de plugins capaz
de lidar com IDE, CLI e SDK sem concentrar todas as particularidades no núcleo do programa.

```mermaid
flowchart LR
    A["<b>1. Problema</b><br/>Fedora 44 + RPM/DNF<br/>instalando versão 1.23.2"] --> B["<b>2. Investigação</b><br/>Observação local e<br/>relatos da comunidade"]
    B --> C["<b>3. packaged-gravity</b><br/>Reuso de empacotador<br/>para RPM e DEB"]
    C --> D["<b>4. AGV</b><br/>Orquestração de<br/>IDE, CLI e SDK"]
```

## O primeiro alerta: “funcionou” não significa “está correto”

O comando de instalação terminou sem erro. O pacote estava instalado. Em uma verificação superficial, o trabalho poderia
ser considerado concluído.

O problema era que a versão obtida continuava sendo a 1.23.2.

Antes de assumir que havia algo errado na minha configuração, procurei outras evidências. Encontrei usuários relatando
comportamento semelhante no Fedora Discussion, em um guia do LinuxCapable e em uma discussão no Google AI Developers
Forum.

Esses materiais eram compatíveis com o cenário que eu havia observado: os canais de distribuição baseados em RPM ou APT
permaneciam em uma versão anterior, enquanto versões mais recentes podiam ser obtidas por outros meios, como arquivos
`.tar.gz`.

Há um limite importante nessa conclusão: **não encontrei uma declaração oficial do Google afirmando que os repositórios
RPM ou APT haviam sido abandonados**.

Por isso, trato o problema como uma observação sobre o estado daqueles canais naquele momento, apoiada por relatos da
comunidade. Não como uma decisão oficialmente anunciada pela empresa.

Essa distinção faz parte da engenharia. Evidência local somada a relatos independentes pode sustentar uma hipótese
operacional, mas não transforma essa hipótese em posicionamento oficial de um fornecedor.

## Repacotar em vez de reinventar

Se a versão mais recente estava disponível como tarball, uma solução possível seria repetir manualmente o processo a
cada atualização: baixar o arquivo, extrair seu conteúdo, ajustar permissões, criar integrações com o desktop e
substituir a instalação anterior.

Esse caminho, porém, contrariava parte do problema que eu queria resolver.

Eu não queria apenas executar uma versão mais recente. Queria continuar usando um pacote integrado ao sistema,
gerenciado pelas ferramentas da própria distribuição.

Durante a investigação encontrei o [`packaged-gravity`](https://github.com/vittico/packaged-gravity), um projeto open
source criado para transformar os tarballs do Antigravity em pacotes nativos. Ele já implementava a parte mais
específica do empacotamento e conseguia produzir, entre outros formatos, **RPM e DEB**.

Essa descoberta mudou a direção do projeto.

Em vez de reimplementar a lógica de empacotamento, o AGV poderia orquestrar um componente que já resolvia esse problema:

```mermaid
flowchart TD
    S1["Obter a versão disponível"] --> S2["Executar o packaged-gravity"]
    S2 --> S3["Gerar RPM ou DEB"]
    S3 --> S4["Instalar pelo gerenciador do sistema"]
```

Não escrever tudo do zero foi uma decisão de engenharia.

O valor do AGV estaria em coordenar instalação, atualização, consulta de estado e remoção. Duplicar um empacotador que
já atendia à necessidade aumentaria o código sob minha responsabilidade sem acrescentar uma capacidade importante ao
projeto.

## De Fedora para RPM e DEB

O problema inicial apareceu no Fedora 44, mas o `packaged-gravity` também conseguia gerar pacotes DEB. Isso permitiu
ampliar o suporte para duas famílias de empacotamento sem criar projetos independentes.

**RPM** e **DEB** são formatos de pacotes usados por diferentes distribuições Linux. Fedora e outras distribuições
relacionadas trabalham com RPM; Debian, Ubuntu e derivados utilizam DEB.

A ideia não era fingir que os dois ambientes eram iguais. O AGV deveria escolher a estratégia adequada e manter as
diferenças específicas nos componentes responsáveis por cada fluxo.

Durante essa evolução apareceram diferenças concretas, inclusive na forma como dependências declaradas por pacotes DEB
precisavam ser tratadas.

A arquitetura não deveria esconder essas diferenças. Deveria impedir que elas se espalhassem pelo restante do código.

Foi também nesse momento que delimitei uma parte importante do escopo.

Gerenciadores como o SDKMAN permitem manter várias versões de uma ferramenta lado a lado. Tecnicamente, o AGV também
poderia evoluir nessa direção. Mas eu não tinha uma necessidade concreta que justificasse esse comportamento.

Para uma IDE cujo objetivo principal era permanecer atualizada, suportar múltiplas versões exigiria controlar estado
adicional, seleção de versão, caminhos de instalação e regras de ativação.

Decidi, portanto, **não suportar múltiplas versões simultâneas**.

Essa negativa foi tão relevante quanto as funcionalidades implementadas. Ela evitou introduzir complexidade antes de
existir um problema que a justificasse.

## O problema deixou de ser apenas a IDE

Durante o desenvolvimento, ficou claro que o Antigravity chegava ao Linux por mecanismos de distribuição diferentes.

| Produto | Forma de distribuição                   | Estratégia no AGV                             |
|---------|-----------------------------------------|-----------------------------------------------|
| IDE     | aplicação distribuída como tarball      | repacotar como RPM/DEB com `packaged-gravity` |
| CLI     | binário com fluxo próprio de instalação | encapsular o processo específico da CLI       |
| SDK     | pacote Python distribuído via PyPI      | encapsular o fluxo do ambiente Python         |

A princípio, seria possível tratar essas diferenças com condicionais.

O problema apareceria conforme novos produtos e operações fossem adicionados. O núcleo passaria a conhecer detalhes de
instalação, atualização e remoção de componentes que não compartilham o mesmo ciclo de distribuição.

O código ainda poderia funcionar, mas cada nova variação aumentaria o acoplamento entre o core e os produtos
gerenciados.

```mermaid
flowchart TD
    subgraph Core["Core AGV"]
        direction TB
        C1["Interpreta produto + ação"]
        C2["Descobre plugin e despacha comando"]
        C1 --> C2
    end

    Contract["Contrato comum<br/><code>install · update · status · uninstall</code>"]

    subgraph Plugins["Plugins de produto"]
        P1["<b>Plugin IDE</b><br/>tarball → RPM/DEB<br/><i>extra: remove-legacy</i>"]
        P2["<b>Plugin CLI</b><br/>fluxo próprio de instalação"]
        P3["<b>Plugin SDK</b><br/>ambiente Python / PyPI"]
    end

    Core --> Contract
    Contract --> P1
    Contract --> P2
    Contract --> P3
```

## Plugins como resposta, não como ponto de partida

A arquitetura de plugins surgiu para responder a uma pergunta concreta:

> Como adicionar ou alterar um produto sem reescrever o núcleo do gerenciador?

O core do AGV ficou responsável pelas tarefas compartilhadas: interpretar o comando solicitado, localizar o plugin
correspondente e encaminhar a operação.

Cada plugin concentra as regras do produto que conhece.

O contrato comum expõe quatro operações principais:

```mermaid
flowchart TB
    OP1["install"]
    OP2["update"]
    OP3["status"]
    OP4["uninstall"]
```

Isso permite que IDE, CLI e SDK apresentem uma interface consistente para quem usa o AGV, mesmo que internamente
executem processos diferentes.

```mermaid
flowchart LR
    subgraph Produtos["Produtos"]
        IDE["<b>IDE</b><br/>tarball"]
        CLI["<b>CLI</b><br/>binário"]
        SDK["<b>SDK</b><br/>pacote Python"]
    end

    subgraph Estrategias["Estratégias distintas"]
        E1["<b>Empacotamento</b><br/>packaged-gravity"]
        E2["<b>Instalação da CLI</b><br/>fluxo próprio"]
        E3["<b>Ambiente Python</b><br/>distribuição PyPI"]
    end

    subgraph Contrato["Contrato AGV"]
        direction TB
        OP1["install"]
        OP2["update"]
        OP3["status"]
        OP4["uninstall"]
    end

    IDE --> E1 --> Contrato
    CLI --> E2 --> Contrato
    SDK --> E3 --> Contrato
```

O contrato comum não impede operações específicas. A IDE, por exemplo, expõe `remove-legacy`: `agv remove-legacy ide`. Essa operação remove a instalação anterior e sua configuração de repositório. Como se trata de uma necessidade
específica da IDE, a ação permanece no respectivo plugin.

Não faria sentido promovê-la a uma capacidade universal apenas para manter uma simetria artificial entre os produtos.

A diferença é importante porque uma interface comum não exige que todos os componentes sejam idênticos. Ela define
somente o comportamento que realmente é compartilhado.

Com essa separação, adicionar um produto tende a significar:

```mermaid
flowchart LR
    P1["Novo produto"] --> P2["Novo plugin"]
```

em vez de:

```mermaid
flowchart LR
    P3["Novo produto"] -.-> P4["Novas ramificações espalhadas pelo núcleo"]
```

Os plugins, portanto, não entraram no projeto porque uma “arquitetura de plugins” parecia interessante.

Eles apareceram quando produtos com ciclos de distribuição diferentes passaram a precisar de uma experiência comum sem
transferir suas particularidades para o core.

## Planejamento em etapas

Quando o escopo deixou de ser um único script, dividi o trabalho em etapas verificáveis.

A sequência passou pela estrutura inicial, pelo núcleo compartilhado, pelo ponto de entrada da aplicação, pelos plugins
individuais, pela documentação e pelos testes de integração.

Cada etapa precisava responder a três perguntas:

1. Qual problema específico esta etapa resolve?
2. Como saberei que ela está concluída?
3. Que decisão ela deixa explícita para as próximas etapas?

No plugin do SDK, por exemplo, o objetivo era instalar o pacote Python do Antigravity sem depender de um ambiente
virtual previamente ativo.

A etapa poderia ser considerada concluída quando: `agv install sdk` funcionasse em uma máquina limpa e: `agv status sdk`
refletisse corretamente a versão instalada.

Ao mesmo tempo, uma decisão de escopo precisava permanecer explícita: o AGV não passaria a gerenciar isolamento de
ambientes Python.

Se o usuário precisasse de um `virtualenv`, esse ambiente continuaria sendo responsabilidade dele.

Esse tipo de recorte reduziu a chance de misturar decisões arquiteturais, implementação e correções em um único salto.
Também deixou mais claro onde ferramentas de IA poderiam ajudar sem assumir a condução do projeto.

## Como Claude, Codex e Gemini entraram no desenvolvimento

Usei três ferramentas em momentos e papéis diferentes:

- **Claude, no plano gratuito:** pesquisa, discussão do problema, planejamento, decomposição do trabalho e elaboração de
  instruções de implementação;
- **Codex, durante o período de teste:** execução das etapas previamente planejadas;
- **Gemini 3.7 Flash, via Antigravity no IntelliJ IDEA:** ajustes localizados na função responsável pela verificação de
  versão.

```mermaid
flowchart TD
    R["<b>Rodrigo</b><br/>Problema · Decisões · Responsabilidade"]

    subgraph IA["Apoio de ferramentas de IA"]
        C["<b>Claude</b><br/>Pesquisa, planejamento e decomposição"]
        CD["<b>Codex</b><br/>Execução das etapas de código"]
        G["<b>Gemini 3.7 Flash</b><br/>Ajustes pontuais"]
    end

    R -->|" delega tarefas "| C
    R -->|" delega tarefas "| CD
    R -->|" delega tarefas "| G
    C -.->|" revisão e validação "| R
    CD -.->|" revisão e validação "| R
    G -.->|" revisão e validação "| R
```

Essa divisão não transfere autoria nem responsabilidade para as ferramentas.

Fui responsável por identificar o problema, conduzir a investigação, definir o escopo, tomar as decisões arquiteturais,
revisar o código produzido, testar o comportamento e decidir o que seria publicado.

A IA participou do processo. Ela não definiu qual problema deveria ser resolvido.

## “Funcionou” continua não sendo suficiente

Agentes de código conseguem modificar muitos arquivos e produzir uma quantidade relevante de implementação em pouco
tempo.

Essa velocidade reduz o custo de experimentar, mas também aumenta a quantidade de código e decisões que precisam ser
compreendidos e revisados.

Um resultado executável ainda pode conter:

- tratamento de erros insuficiente;
- acoplamento desnecessário;
- abstrações sem demanda real;
- efeitos colaterais não percebidos;
- casos-limite sem cobertura;
- uma solução tecnicamente válida para o problema errado.

Por isso, depois de perguntar “funcionou?”, a próxima pergunta precisa ser:

> **Está correto para o problema que decidimos resolver?**

No AGV, isso significou verificar o comportamento em cada etapa, revisar escolhas arquiteturais e limitar o escopo
quando determinada ideia acrescentava complexidade sem resolver uma necessidade presente.

A decisão de não gerenciar múltiplas versões é um exemplo.

A introdução dos plugins é outro.

Em um caso, a complexidade foi recusada porque não havia problema que a justificasse. No outro, ela foi aceita porque
passou a isolar diferenças reais entre produtos.

## O risco de overengineering assistido por IA

Ferramentas de IA tornam barato gerar interfaces, factories, adapters, camadas e arquivos.

Mas reduzir o custo de produzir uma abstração não aumenta automaticamente sua utilidade.

Esse é um risco particular do desenvolvimento assistido: aceitar complexidade porque ela se parece com engenharia.

Uma arquitetura pode ser tecnicamente sofisticada, bem diagramada e ainda assim tornar o sistema mais difícil de
compreender e manter.

A pergunta que procurei manter durante o projeto foi a mesma que iniciou o trabalho:

> **Qual problema isso resolve agora?**

Se a resposta não for clara, a abstração provavelmente ainda não se justifica.

Esse julgamento continua sendo responsabilidade do desenvolvedor, assim como a responsabilidade pelo código publicado,
mesmo quando partes dele foram geradas ou modificadas com apoio de IA.

## Publicação também faz parte da solução

O AGV foi planejado não apenas para funcionar localmente, mas também para ser distribuído de maneira verificável.

O repositório contém o projeto e sua documentação. As versões publicadas são acompanhadas pelo artefato de release e por
um **checksum SHA-256**.

Um checksum é um valor calculado a partir do conteúdo de um arquivo. Se o arquivo mudar, o valor calculado também tende
a mudar.

Isso permite verificar se o arquivo recebido corresponde ao artefato para o qual aquele checksum foi publicado.

O SHA-256, por si só, não prova que o software é seguro nem que seu conteúdo está correto. Também não substitui
mecanismos de assinatura ou uma cadeia de distribuição confiável.

Ele oferece uma propriedade mais específica: **verificação de integridade do artefato em relação ao valor esperado**.

Para uma ferramenta cuja função envolve instalar e atualizar outros componentes, essa rastreabilidade faz parte do
próprio problema de distribuição.

O código está disponível em [github.com/rodrigofpo/agv](https://github.com/rodrigofpo/agv).

## O que o AGV representa

O resultado visível é um gerenciador para IDE, CLI e SDK, com operações de instalação, atualização, consulta de status e
remoção.

O aprendizado principal, porém, está no processo que levou até essa solução:

```mermaid
flowchart TD
    S1["Problema real"] --> S2["Observação e investigação"]
    S2 --> S3["Reuso de uma solução existente"]
    S3 --> S4["Delimitação de escopo"]
    S4 --> S5["Abstração motivada por diferenças reais"]
    S5 --> S6["Implementação, revisão e validação"]
    S6 --> S7["Release verificável"]
```

O desenvolvimento assistido por IA não eliminou a engenharia desse fluxo.

Ao contrário: quanto mais barata e rápida ficou a produção de código, mais importante se tornou decidir o que deveria
ser produzido, por quê, com quais limites e como seu comportamento seria validado.

O AGV nasceu de uma instalação que terminava sem erro, mas não entregava a versão que eu esperava.

A partir daí, cada evolução voltou à mesma pergunta:

> **Qual problema isso resolve?**

Para este projeto, essa pergunta foi mais importante do que qualquer ferramenta usada para implementá-lo.

## Referências

- [Fedora Discussion — When are the rpm packages updated?](https://discussion.fedoraproject.org/t/when-are-the-rpm-packages-updated/191842)
- [LinuxCapable — How to Install Google Antigravity on Debian Linux](https://linuxcapable.com/how-to-install-google-antigravity-on-debian-linux/)
- [Google AI Developers Forum — Antigravity 2.x no Fedora Linux (sem RPM oficial)](https://discuss.ai.google.dev/t/antigravity-2-x-no-fedora-linux-sem-rpm-oficial/167608)
- [`packaged-gravity` no GitHub](https://github.com/vittico/packaged-gravity)
- [AGV no GitHub](https://github.com/rodrigofpo/agv)