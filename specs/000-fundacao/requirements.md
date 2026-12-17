---
feature: Fundação do repositório (ambiente, portão, CI, segurança e documentação)
status: concluído
date: 2026-12-17
related: []
origin: engenharia reversa
---

# Requisitos — Fundação do repositório

> Reconstruído por engenharia reversa em 2026-12-17, a partir dos arquivos, dos
> testes e do histórico de PRs. Descreve o esqueleto como ele está nessa data; a
> ordem em que cada peça entrou está no `tasks.md`. O número 000 vem de a
> fundação ser anterior às specs de funcionalidade, que já estavam numeradas.

## 1. Contexto e problema

O projeto nasceu em 2026-04-25 como uma aplicação Django funcionando, mas sem o
esqueleto em volta dela: as dependências ficavam em três arquivos de
`requirements/` mantidos à mão, sem lock; não havia CI; e um erro de sintaxe no
`pytest.ini` impedia a suíte de rodar, sem que nada acusasse.

Para um projeto educacional, que existe para ser clonado, isso pesa duas vezes.
Quem clona precisa chegar ao mesmo ambiente de quem escreveu o código, e aprende
com o que o repositório faz, não só com o que o README recomenda.

A fundação foi montada em partes, a partir de 2026-09-11, enquanto as specs de
funcionalidade avançavam. Esta spec reúne num lugar só o que ela garante e por
quê.

## 2. Objetivos

- Dar a quem clona o mesmo ambiente do mantenedor, com um comando.
- Ter um portão de qualidade único, igual na máquina de quem contribui e no CI.
- Reduzir o risco da cadeia de suprimentos: dependências, Actions e ferramentas.
- Descobrir uma vulnerabilidade publicada depois do último PR.
- Proteger a `main` e oferecer um canal privado para relatar vulnerabilidade.
- Documentar o projeto para quem estuda, para quem contribui e para quem lê em
  inglês.

## 3. Não-objetivos

- **Funcionalidades do site:** vitrine, formulário, interface, demonstração,
  descoberta e redesenho são das specs 001, 002, 004, 005, 007 e 008.
- **Configuração de segurança do Django** (CSP, HSTS, cookies, Admin): spec 003.
- **Hospedagem, receita de build e dados no volume:** spec 006.
- **Releases e publicação de pacote:** o projeto é uma aplicação, e a `main` é a
  única versão suportada.

## 4. Personas

- **Quem estuda:** como estudante de Django, quero clonar e rodar o projeto sem
  decifrar a configuração, para gastar o tempo no código.
- **Quem contribui:** como contribuidor, quero saber antes do push se a mudança
  passa, para não descobrir no CI o que a minha máquina já podia dizer.
- **Quem mantém:** como mantenedor, quero ser avisado de dependência vulnerável e
  de peça desatualizada, para não depender de lembrar de olhar.
- **Quem encontra uma falha:** como pesquisador, quero um canal privado, para
  relatar sem expor quem usa o projeto.

## 5. Requisitos funcionais e critérios de aceite

### RF-01 — Reproduzir o ambiente a partir do lock

- **Given** um clone novo com o `uv` instalado
  **When** a pessoa roda `uv sync`
  **Then** o `.venv` nasce com o Python do `.python-version` (3.12) e as versões
  exatas do `uv.lock`: as dependências de runtime e o grupo `dev`.
- **Given** um ambiente de produção
  **When** roda `uv sync --no-dev --extra prod`
  **Then** entram só as dependências de runtime e o gunicorn.

### RF-02 — Segurar versão recém-publicada

- **Given** uma versão publicada há menos de 7 dias
  **When** alguém roda `uv lock`
  **Then** ela não entra no lock.
- **Given** uma correção que não pode esperar
  **When** ela entra por `exclude-newer-package`
  **Then** a exceção traz o motivo e a data de remoção num comentário do
  `pyproject.toml`.

### RF-03 — Rodar o portão antes de cada commit

- **Given** um clone com o hook ligado (`git config core.hooksPath .githooks`)
  **When** a pessoa faz um commit
  **Then** rodam, nesta ordem, `ruff check`, `ruff format --check`,
  `mypy app_portfolio portfolio` e `pytest`, e a primeira falha aborta o commit.
- **Given** um arquivo fora da formatação
  **When** o hook roda
  **Then** ele acusa o arquivo e não o altera.
- **Given** um clone no Windows com `core.autocrlf=true`
  **When** o Git grava o hook no disco
  **Then** ele fica em LF e roda.

### RF-04 — Rodar o mesmo portão no CI, em todo Python suportado

- **Given** um pull request ou um push na `main`
  **When** o workflow `CI` roda
  **Then** o job de qualidade executa a sequência do RF-03 no Python 3.12, 3.13,
  3.14 e 3.15, cada versão num check próprio, e a falha de uma não interrompe as
  outras.
- **Given** um push novo no mesmo pull request
  **When** o run anterior ainda está em andamento
  **Then** ele é cancelado.

### RF-05 — Auditar as dependências travadas

- **Given** um pull request ou um push na `main`
  **When** o job `seguranca` roda
  **Then** o `uv.lock` inteiro (runtime, extras e grupo `dev`) é conferido pelo
  `pip-audit`, e o `manage.py check --deploy` confere a postura de produção
  (spec 003, RF-08).
- **Given** nenhuma mudança no repositório
  **When** chega segunda-feira, 09:00 em São Paulo, ou alguém dispara à mão
  **Then** o workflow `pip-audit semanal` faz a mesma auditoria do lock.

### RF-06 — Reprovar só a severidade que justifica agir na hora

- **Given** um relatório com avisos de severidade baixa ou moderada
  **When** `scripts/auditoria_severidade.py` o lê
  **Then** os avisos saem no log e o passo termina com sucesso.
- **Given** ao menos um aviso de severidade alta, crítica ou desconhecida
  **When** o script o lê
  **Then** o passo falha.
- **Given** a consulta de severidade que falha, ou um relatório ausente ou fora do
  formato
  **When** o script roda
  **Then** o passo falha: sem o dado, nada é presumido leve.

### RF-07 — Analisar o código com o CodeQL

- **Given** um pull request para a `main`, um push na `main` ou a execução semanal
  **When** o workflow `CodeQL` roda
  **Then** o código Python é analisado sem build, e os achados vão para a aba de
  segurança do repositório.

### RF-08 — Medir a home com o Lighthouse

- **Given** um pull request que muda template, estático, view, model, o comando de
  dados, o `uv.lock` ou a configuração da medição
  **When** o workflow do Lighthouse roda
  **Then** a home, com os dados de demonstração, é medida três vezes no celular e
  três no desktop, e vale a mediana.
- **Given** acessibilidade, boas práticas ou SEO abaixo de 95, deslocamento de
  layout acima de 0,1, peso acima do limite do perfil, ou uma falha de contraste,
  de imagem sem dimensão, de alvo de toque pequeno ou de erro no console
  **When** a medição termina
  **Then** o workflow falha. A nota de desempenho abaixo do limite só avisa.

### RF-09 — Manter dependências e Actions em dia

- **Given** o Dependabot ligado
  **When** chega domingo, 09:00 em São Paulo
  **Then** ele abre, para o `uv` e para o `github-actions`, um pull request com os
  minor e patch agrupados, e cada major vai num pull request próprio, sem versão
  publicada há menos de 7 dias.

### RF-10 — Proteger a `main` e ligar os serviços de segurança

- **Given** o repositório no GitHub
  **When** uma mudança vai para a `main`
  **Then** ela entra por pull request, em squash, com histórico linear e com os
  checks `Qualidade (Python 3.12)`, `(Python 3.13)`, `(Python 3.14)` e
  `(Python 3.15)` verdes; push forçado e exclusão da branch são recusados.
- **Given** o mesmo repositório
  **When** se confere a configuração
  **Then** estão ligados o relato privado de vulnerabilidade, os alertas e as
  correções do Dependabot, o secret scanning com push protection e a exigência de
  Actions por SHA completo, e o token do Actions é só de leitura e não aprova pull
  request.

### RF-11 — Oferecer os arquivos de comunidade

- **Given** quem encontrou uma vulnerabilidade
  **When** abre o `SECURITY.md` ou o seletor de issues
  **Then** encontra o relato privado pelos avisos do GitHub, com o prazo de
  confirmação, a divulgação coordenada e o escopo.
- **Given** quem quer perguntar, relatar um erro ou sugerir
  **When** abre uma issue
  **Then** encontra o formulário "Dúvida, erro ou sugestão", sem issue em branco.
- **Given** quem quer contribuir
  **When** abre o repositório
  **Then** encontra o `CONTRIBUTING.md`, o código de conduta, a licença MIT e o
  template de pull request.

### RF-12 — Manter o README nos dois idiomas

- **Given** o `README.md`, em português, e o `README.en.md`
  **When** a suíte os compara
  **Then** eles têm os títulos na mesma ordem, a mesma tabela de tecnologias, os
  mesmos selos e blocos de código, e cada um aponta para o outro no topo.
- **Given** uma seção nova só no `README.md`
  **When** a suíte roda
  **Then** ela falha.

### RF-13 — Explicar a stack e orientar quem edita

- **Given** quem chega ao código
  **When** procura o porquê de uma ferramenta ou a regra de uma parte do projeto
  **Then** encontra o `docs/stack.md` (o que cada peça faz, por que foi escolhida,
  o que estudar e o que ficou de fora), o `CLAUDE.md` (comandos, arquitetura e o
  que não pode regredir) e os detalhes por assunto em `docs/referencia/`.
- **Given** uma funcionalidade nova
  **When** ela é proposta
  **Then** segue o fluxo de `specs/README.md`: requisitos, design e tarefas antes
  do código.

### RF-14 — Escrever para quem clona

- **Given** qualquer arquivo versionado
  **When** a suíte o varre
  **Then** ela falha, com o arquivo e a linha, se ele citar o nome do mantenedor
  fora da licença, uma pasta da máquina dele ou um link que só ele abre.

### RF-15 — Configurar por ambiente, sem segredo no repositório

- **Given** um clone novo
  **When** a pessoa copia o `.env.example` para `.env`
  **Then** encontra cada variável explicada, e só a `SECRET_KEY` é obrigatória
  (spec 003, RF-01).
- **Given** um `.env` preenchido, o banco local, a mídia enviada ou o cache
  **When** a pessoa roda `git status`
  **Then** nenhum deles aparece para commit.

### RF-16 — Manter uma suíte que guarde a fundação

- **Given** a suíte de testes
  **When** qualquer código emite um aviso (depreciação, arquivo aberto sem fechar)
  **Then** o teste falha.
- **Given** os testes da fundação
  **When** eles rodam
  **Then** cobrem o filtro de severidade sem usar a rede, a passagem dos dois
  workflows de auditoria por esse filtro, a paridade dos READMEs, a
  impessoalidade, os comentários dos templates e os limites do Lighthouse.

## 6. Requisitos não-funcionais

### RNF-01 — Cadeia de suprimentos dos workflows

Todo `uses:` é fixado por SHA completo, com a versão num comentário. O
`permissions:` do topo de cada workflow é só de leitura, e só a análise do CodeQL
ganha escrita, para publicar os achados. Todo job tem `timeout-minutes:` e roda em
`ubuntu-26.04`, todo workflow tem `concurrency:`, e todo checkout usa
`persist-credentials: false`. Nenhum workflow usa segredo do repositório: a
`SECRET_KEY` do CI é um valor descartável.

### RNF-02 — Piso de Python

O `requires-python`, o `.python-version`, o `target-version` do ruff e o
`python_version` do mypy apontam para o 3.12, o mínimo do Django 6.1. A matriz do
CI vai do piso à versão estável mais nova que o framework suporta.

### RNF-03 — Scripts de CI sem dependência

`scripts/auditoria_severidade.py` e `.github/lighthouse/resumo.py` usam só a
biblioteca-padrão do Python e não entram no lock.

### RNF-04 — Idioma

Código, commits, specs e documentação em português, com as exceções listadas no
`CLAUDE.md`; o README também em inglês.

## 7. Perguntas em aberto

Nenhuma: a spec documenta o que já está construído.

## 8. Decisões resolvidas

1. **O número é 000** (2026-12-17). As specs 001 a 008 já eram citadas em código,
   documentação e histórico; renumerá-las quebraria essas referências.
2. **O que outra spec já decide fica nela** (2026-12-17). A 003 (segurança da
   configuração) e a 006 (hospedagem) são citadas aqui, não repetidas.
