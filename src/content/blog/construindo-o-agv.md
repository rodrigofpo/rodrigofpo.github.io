---
title: "Construindo o AGV: do problema real à arquitetura de plugins com desenvolvimento assistido por IA"
description: "Como uma instalação desatualizada no Fedora 44 levou à criação de um gerenciador extensível para as diferentes formas de distribuição do Google Antigravity no Linux — e o que esse processo ensinou sobre engenharia com apoio de IA."
publishedAt: 2026-09-07
tags: [ Código, Engenharia, IA ]
---

**Resumo:** uma instalação desatualizada do Google Antigravity no Fedora 44 levou à criação do AGV, um gerenciador com
arquitetura de plugins para IDE, CLI e SDK no Linux. O artigo conta como escopo, reuso e arquitetura foram decididos — e
como três ferramentas de IA diferentes ajudaram na execução sem assumir a condução do projeto.

Uma pergunta tem orientado meus estudos e projetos recentes:

> **Qual problema isso resolve?**

Ela parece simples, mas muda a forma de desenvolver. Em vez de começar por uma tecnologia, um padrão ou uma arquitetura,
começo por onde doi mais. Foi assim que surgiu o **AGV (AntiGravity Version)**.

O projeto não nasceu para preencher o GitHub. Nasceu quando tentei instalar a Antigravity IDE no Fedora 44 usando RPM e
DNF, esperando obter um pacote integrado ao sistema, com atualização e remoção pelo gerenciador da distribuição. A
instalação funcionou, mas retornou a versão **1.23.2**, enquanto versões mais recentes já apareciam por outros canais.

Essa diferença levou a uma investigação, depois a uma automação e, por fim, a uma arquitetura de plugins capaz de lidar
com IDE, CLI e SDK sem colocar todas as particularidades no núcleo do programa.

```mermaid
flowchart LR
    A["<b>1. Problema</b><br/>Fedora 44 + RPM/DNF<br/>instalando versão 1.23.2"] --> B["<b>2. Investigação</b><br/>Observação local e<br/>relatos da comunidade"]
    B --> C["<b>3. packaged-gravity</b><br/>Reuso de empacotador<br/>para RPM e DEB"]
    C --> D["<b>4. AGV</b><br/>Orquestração de<br/>IDE, CLI e SDK"]
```

## O primeiro alerta: “funcionou” não significa “está correto”

O comando de instalação terminou sem erro. O pacote estava instalado. Em uma verificação superficial, o trabalho estaria
concluído.

Mas a versão obtida era a 1.23.2. Antes de assumir que eu havia configurado algo errado, procurei evidências fora da
minha máquina. Encontrei usuários descrevendo o mesmo comportamento no Fedora Discussion, em um guia do LinuxCapable e
em uma discussão no Google AI Developers Forum.

Esses materiais apontavam para o mesmo cenário observado: os canais RPM/APT consultados permaneciam na 1.23.2, enquanto
versões mais recentes eram disponibilizadas por outros meios, como os arquivos `.tar.gz`.

É importante marcar o limite dessa conclusão: **não encontrei uma declaração oficial do Google dizendo que os
repositórios RPM ou APT foram abandonados**. Portanto, trato o problema como uma observação do estado daqueles canais,
apoiada por relatos da comunidade, e não como uma decisão oficialmente anunciada pela empresa.

Esse cuidado também faz parte da engenharia. Há uma diferença que vale manter explícita: **o que observei somado ao que
outros usuários relataram ainda não é o mesmo que uma declaração oficial.**

## Repacotar em vez de reinventar

Se a versão mais recente estava disponível como tarball, uma solução seria repetir manualmente o processo a cada
atualização: baixar, extrair em um diretório, ajustar permissões, criar atalhos e substituir a instalação anterior.

O problema que eu queria resolver, porém, era justamente evitar uma instalação solta e difícil de manter. Eu queria um
pacote integrado ao sistema.

Durante a investigação encontrei o [`packaged-gravity`](https://github.com/vittico/packaged-gravity), projeto open
source criado para transformar os tarballs do Antigravity em pacotes nativos. Ele já resolvia a parte mais delicada do
empacotamento e produzia, entre outros formatos, **RPM e DEB**.

Essa descoberta mudou a direção do projeto. Em vez de reimplementar toda a lógica de empacotamento, o AGV poderia
orquestrar um componente existente:

```mermaid
flowchart TD
    S1["Baixar a versão disponível"] --> S2["Executar o packaged-gravity"]
    S2 --> S3["Gerar RPM ou DEB"]
    S3 --> S4["Instalar pelo gerenciador do sistema"]
```

Não escrever tudo do zero foi uma decisão de engenharia. O valor do AGV estaria em coordenar o ciclo de instalação e
atualização, não em duplicar um empacotador que já atendia ao problema.

## De Fedora para RPM e DEB

O caso inicial era Fedora 44, mas o `packaged-gravity` também gerava DEB. Isso permitiu generalizar a solução para
famílias de distribuições sem criar dois projetos independentes.

O mesmo fluxo poderia escolher a estratégia adequada para sistemas baseados em RPM/DNF ou DEB/APT. Durante essa
evolução, apareceram diferenças concretas entre os formatos, como a forma de resolver dependências declaradas pelo
pacote DEB. O importante não era esconder essas diferenças, e sim mantê-las no lugar certo.

Foi também nesse momento que delimitei o escopo. Gerenciadores como o SDKMAN permitem manter várias versões lado a lado,
mas esse modelo não resolvia uma necessidade real do AGV. Para uma IDE que deve permanecer atualizada, suportar
múltiplas versões acrescentaria estado, seleção de versão e caminhos alternativos sem benefício proporcional.

Decidi, portanto, **não suportar múltiplas versões simultâneas**. Essa negativa foi tão importante quanto qualquer
funcionalidade adicionada: evitou complexidade que o problema não exigia.

## O problema deixou de ser apenas a IDE

O Antigravity chegava ao Linux por três formas com mecanismos de distribuição diferentes:

| Produto | Forma de distribuição             | Estratégia no AGV                                |
|---------|-----------------------------------|--------------------------------------------------|
| IDE     | tarball de aplicação Electron     | repacotar como RPM/DEB com `packaged-gravity`    |
| CLI     | binário Go com instalador próprio | encapsular o fluxo específico da CLI             |
| SDK     | pacote Python via PyPI            | encapsular o fluxo específico do ambiente Python |

Tratar tudo com uma sequência crescente de condicionais faria o núcleo conhecer detalhes de cada produto, cada ação e
cada forma de distribuição. O código poderia até funcionar, mas ficaria mais difícil de estender, testar e compreender.

```mermaid
flowchart TD
    subgraph Core["Core AGV"]
        direction TB
        C1["Interpreta produto + ação"]
        C2["Descobre plugin e despacha comando"]
        C1 --> C2
    end

    Contract["Contrato Comum<br/><code>install · update · status · uninstall</code>"]

    subgraph Plugins["Plugins de Produto"]
        P1["<b>Plugin IDE</b><br/>tarball → RPM/DEB<br/><i>extra: remove-legacy</i>"]
        P2["<b>Plugin CLI</b><br/>instalador nativo Go"]
        P3["<b>Plugin SDK</b><br/>ambiente Python / PyPI"]
    end

    Core --> Contract
    Contract --> P1
    Contract --> P2
    Contract --> P3
```

## Plugins como resposta, não como ponto de partida

A arquitetura de plugins surgiu para resolver uma pergunta concreta:

> Como adicionar ou alterar um produto sem reescrever o núcleo do gerenciador?

O core do AGV ficou responsável por tarefas comuns: interpretar o comando, localizar o plugin e encaminhar a operação.
Cada plugin passou a concentrar as regras do produto que conhece.

O contrato compartilhado tem quatro operações:

```mermaid
flowchart TB
    OP1["install"]
    OP2["update"]
    OP3["status"]
    OP4["uninstall"]
```

Assim, IDE, CLI e SDK expõem a mesma interface para quem usa o AGV, embora executem estratégias de distribuição
distintas internamente.

```mermaid
flowchart LR
    subgraph Produtos["Produtos"]
        IDE["<b>IDE</b><br/>tarball Electron"]
        CLI["<b>CLI</b><br/>binário Go"]
        SDK["<b>SDK</b><br/>pacote Python"]
    end

    subgraph Estrategias["Estratégias Distintas"]
        E1["<b>Empacotamento</b><br/>packaged-gravity"]
        E2["<b>Instalador CLI</b><br/>fluxo próprio"]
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

O contrato não impede operações específicas. A IDE, por exemplo, expõe `remove-legacy` (`agv remove-legacy ide`), usada
para remover a instalação e a configuração de repositório anteriores. Essa ação pertence ao plugin da IDE; ela não
precisa contaminar o core nem ser fingida como uma capacidade universal.

Essa separação torna a extensão mais previsível:

```mermaid
flowchart LR
    P1["Novo produto"] --> P2["Novo plugin"]
```

em vez de:

```mermaid
flowchart LR
    P3["Novo produto"] -.-> P4["Novas ramificações espalhadas pelo núcleo"]
```

Plugins, portanto, não entraram no projeto porque “arquitetura de plugins” soa sofisticada. Entraram quando produtos com
ciclos diferentes precisaram oferecer uma experiência comum.

## Planejamento em etapas

Quando o escopo deixou de ser um único script, dividi o trabalho em etapas verificáveis. A sequência incluiu a estrutura
inicial, o núcleo compartilhado, o ponto de entrada, os plugins individuais, a documentação e os testes de integração.

Cada etapa precisava responder a três perguntas:

1. Qual problema específico esta etapa resolve?
2. Como saberei que ela está concluída?
3. Que decisão ela deixa explícita para a próxima etapa?

No plugin do SDK, por exemplo, a resposta era direta: o problema era instalar o pacote Python do Antigravity sem
depender de um virtualenv já ativo; a etapa estaria concluída quando `agv install sdk` funcionasse em uma máquina limpa
e `agv status sdk` refletisse corretamente a versão instalada; e a decisão que ela deixava explícita para a etapa
seguinte era não gerenciar isolamento de ambiente — quem precisasse de um virtualenv teria que criá-lo por conta
própria.

Esse recorte reduziu a chance de misturar arquitetura, implementação e correções em um único salto. Também tornou mais
claro onde diferentes ferramentas de IA poderiam ajudar sem assumir a condução do projeto.

## Como Claude, Codex e Gemini entraram no desenvolvimento

Usei três ferramentas em papéis diferentes:

- **Claude, no plano gratuito:** pesquisa, discussão do problema, planejamento, decomposição em etapas e elaboração das
  instruções de implementação;
- **Codex, durante o período de teste:** execução das etapas planejadas;
- **Gemini 3.7 Flash, via Antigravity no IntelliJ IDEA:** pequenos ajustes localizados na função de verificação de
  versão.

```mermaid
flowchart TD
    R["<b>Rodrigo (Humano)</b><br/>Problema · Decisões · Responsabilidade"]

    subgraph IA["Apoio de Ferramentas de IA"]
        C["<b>Claude (Free)</b><br/>Pesquisa, planejamento e etapas"]
        CD["<b>Codex</b><br/>Execução das etapas de código"]
        G["<b>Gemini 3.7 Flash</b><br/>Ajustes pontuais de versão"]
    end

    R -->|" delega tarefas "| C
    R -->|" delega tarefas "| CD
    R -->|" delega tarefas "| G
    C -.->|" revisão & validação "| R
    CD -.->|" revisão & validação "| R
    G -.->|" revisão & validação "| R
```

Essa divisão não transfere autoria ou responsabilidade para as ferramentas. Eu, **Rodrigo**, fui responsável por
identificar o problema, conduzir a investigação, decidir o escopo e a arquitetura, revisar o que foi produzido, testar e
validar o comportamento e publicar o resultado.

A IA fez parte do processo; não foi a dona do problema.

## “Funcionou” continua não sendo suficiente

Agentes conseguem modificar muitos arquivos e produzir uma quantidade relevante de código em pouco tempo. Isso aumenta a
velocidade, mas também aumenta a quantidade de decisões que o desenvolvedor precisa compreender.

Um resultado executável ainda pode conter:

- tratamento de erros insuficiente;
- acoplamento desnecessário;
- abstrações sem demanda real;
- efeitos colaterais não percebidos;
- casos-limite sem cobertura;
- uma solução tecnicamente válida para o problema errado.

Por isso, a pergunta depois de “funcionou?” precisa ser: **“está correto para o problema que decidimos resolver?”**

No AGV, isso significou conferir o comportamento em cada etapa, revisar as escolhas e limitar o escopo quando uma ideia
sofisticada não trazia benefício concreto. A decisão de não gerenciar múltiplas versões é um exemplo. A introdução dos
plugins é outro: uma complexidade foi recusada por não resolver o problema; outra foi aceita quando passou a isolar
variações reais.

## O risco de overengineering assistido por IA

IA torna barato gerar interfaces, factories, adapters, camadas e arquivos. Mas tornar uma construção barata não a torna
necessária.

Esse é um risco particular do desenvolvimento assistido: aceitar complexidade porque ela parece engenharia. Uma
arquitetura elaborada pode impressionar no diagrama e ainda piorar o sistema.

A defesa que procurei manter foi voltar à pergunta que iniciou o projeto:

> **Qual problema isso resolve agora?**

Se a resposta não for clara, a abstração provavelmente ainda não se justifica. A responsabilidade de fazer esse
julgamento continua sendo do desenvolvedor, assim como a responsabilidade pelo código publicado, mesmo quando partes
dele foram geradas ou alteradas com apoio de IA.

## Publicação também faz parte da solução

O AGV foi planejado não apenas para rodar localmente, mas para poder ser distribuído e verificado. O repositório inclui
o projeto e sua documentação, e as versões publicadas são acompanhadas por arquivo de release e **checksum SHA-256**.

O checksum não prova que um software é correto, mas permite verificar se o arquivo baixado corresponde ao artefato
publicado. Para uma ferramenta que instala e atualiza outros componentes, essa preocupação com rastreabilidade faz parte
do próprio problema.

O código está disponível em [github.com/rodrigofpo/agv](https://github.com/rodrigofpo/agv).

## O que o AGV representa

O resultado visível é um gerenciador para IDE, CLI e SDK, com operações de instalação, atualização, consulta de status e
remoção. Mas o principal aprendizado está no caminho:

```mermaid
flowchart TD
    S1["Problema real"] --> S2["Observação e investigação"]
    S2 --> S3["Reuso de uma solução existente"]
    S3 --> S4["Delimitação de escopo"]
    S4 --> S5["Abstração motivada por diferenças reais"]
    S5 --> S6["Implementação, revisão e validação"]
    S6 --> S7["Release verificável"]
```

Desenvolvimento assistido por IA não eliminou a engenharia desse fluxo. Pelo contrário: quanto mais rápida ficou a
produção, mais importante se tornou decidir o que produzir, por quê, com quais limites e como validar.

O AGV nasceu de um pacote que instalava sem erro, mas não entregava a versão esperada. A partir daí, cada evolução
voltou à mesma pergunta:

> **Qual problema isso resolve?**

Essa pergunta foi mais importante para o projeto do que qualquer ferramenta usada para implementá-lo.

## Referências

- [Fedora Discussion — When are the rpm packages updated?](https://discussion.fedoraproject.org/t/when-are-the-rpm-packages-updated/191842)
- [LinuxCapable — How to Install Google Antigravity on Debian Linux](https://linuxcapable.com/how-to-install-google-antigravity-on-debian-linux/)
- [Google AI Developers Forum — Antigravity 2.x no Fedora Linux (sem RPM oficial)](https://discuss.ai.google.dev/t/antigravity-2-x-no-fedora-linux-sem-rpm-oficial/167608)
- [`packaged-gravity` no GitHub](https://github.com/vittico/packaged-gravity)
- [AGV no GitHub](https://github.com/rodrigofpo/agv)
