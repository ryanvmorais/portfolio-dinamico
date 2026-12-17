---
feature: Fundação do repositório (ambiente, portão, CI, segurança e documentação)
status: concluído
date: 2026-12-17
related:
  - 000-fundacao/requirements.md
  - 003-configuracao-seguranca
  - 006-hospedagem
origin: engenharia reversa
---

# Design — Fundação do repositório

## 1. Visão geral

O centro é um **portão único**, de quatro comandos (`ruff check`,
`ruff format --check`, `mypy`, `pytest`), que roda igual no hook de pre-commit e no
job de qualidade do CI, sempre por `uv run`, com as versões do `uv.lock`. Um check
verde no PR quer dizer o mesmo que um clone limpo passando.

Em volta dele ficam workflows independentes, cada um com uma pergunta: as
dependências travadas têm vulnerabilidade conhecida? O código tem um padrão
inseguro? A home continua leve e acessível? Só o portão bloqueia o merge; os outros
são sinais que quem revisa lê.

A cadeia de suprimentos é tratada do mesmo jeito em toda entrada: pacote, ferramenta
e Action esperam 7 dias depois de publicados, e cada um é fixado (o pacote pelo lock,
a Action pelo SHA).

## 2. Layout de arquivos

```text
.python-version               3.12, o piso, no desenvolvimento
pyproject.toml                dependências e configuração das ferramentas
uv.lock                       o grafo completo em versões exatas
.env.example                  as variáveis de ambiente, explicadas
.gitattributes                LF em todo texto
.git-blame-ignore-revs        commits só de formatação
.githooks/pre-commit          o portão, em modo de conferência
scripts/
  auditoria_severidade.py     filtro do relatório do pip-audit
.github/
  dependabot.yml              uv + github-actions
  lighthouse/                 limites por perfil e o resumo do run
  workflows/
    ci.yml                    qualidade (matriz) e seguranca
    pip-audit.yml             auditoria semanal do lock
    codeql.yml                análise do código Python
    lighthouse.yml            medição da home
  ISSUE_TEMPLATE/             formulário e config.yml
  pull_request_template.md
app_portfolio/
  conftest.py                 ajuste comum a toda a suíte
  test_auditoria_severidade.py, test_workflows.py,
  test_readme_en.py, test_impessoalidade.py,
  test_comentarios_templates.py,
  test_semear_dados_demo.py   os dados da medição e os limites do Lighthouse
docs/stack.md, docs/referencia/
specs/
README.md, README.en.md, CLAUDE.md, CONTRIBUTING.md,
SECURITY.md, CODE_OF_CONDUCT.md, LICENSE
```

## 3. Componentes

### `pyproject.toml` e `uv.lock`

Um arquivo só para o que é escrito à mão: dependências diretas de runtime em
`[project] dependencies`, o gunicorn no extra `prod` e as ferramentas no grupo
`dev`. `package = false`, porque o projeto é uma aplicação. O
`[tool.uv] exclude-newer = "7 days"` aplica a espera no lock (RF-01, RF-02, ADR-01,
ADR-02).

| Ferramenta | Configuração |
| --- | --- |
| ruff (lint) | `E`, `W`, `F`, `I`, `UP`, `D` e `D213`; alvo `py312`; docstring no estilo Google, sem exigir que ela exista |
| ruff (formato) | 88 colunas; migrations e Markdown ficam fora |
| mypy | `strict` com o plugin do `django-stubs`; migrations fora (ADR-06) |
| pytest | `strict`, `filterwarnings = ["error"]` e os 15 testes mais lentos no fim de cada rodada (ADR-07) |
| coverage | mede `app_portfolio` sob demanda, sem meta numérica |

### `.githooks/pre-commit` e `.gitattributes`

Script `sh` com `set -e` que anuncia e roda cada etapa. Só confere: quem corrige é a
pessoa, com `ruff check --fix` e `ruff format`. É ligado uma vez por clone. O
`.gitattributes` mantém o arquivo em LF, porque com CRLF o shebang vira `sh\r` e o
hook não roda (RF-03, ADR-04).

### `ci.yml`

Dois jobs independentes, em todo pull request e em todo push na `main`:

- **`qualidade`**, com a matriz de 3.12 a 3.15 e `fail-fast: false`: `uv sync
  --frozen` e as quatro etapas do portão (RF-04, ADR-03).
- **`seguranca`**: exporta o lock, roda o `pip-audit`, passa o relatório pelo filtro
  e roda o `manage.py check --deploy` com `DEBUG=False` (RF-05, RF-06, ADR-08).

### `pip-audit.yml` e o filtro de severidade

O workflow semanal repete a auditoria do job `seguranca` na segunda-feira, depois dos
PRs do Dependabot de domingo. Existe porque o CI só roda quando há mudança e o
Dependabot nem sempre abre PR de correção: uma vulnerabilidade publicada depois do
último PR passaria despercebida.

O `pip-audit` não informa a severidade. O `scripts/auditoria_severidade.py` lê o JSON
dele e a busca no OSV, pelo registro GHSA de cada aviso (um PYSEC ou CVE é seguido
pelos aliases). Sai com 0 (nada a fazer agora), 1 (alta, crítica ou desconhecida) ou
2 (relatório ausente ou fora do formato) (RF-05, RF-06, ADR-08).

### `codeql.yml`

Análise de Python com `build-mode: none`, em pull request para a `main`, push na
`main` e aos domingos. Um push novo cancela só a análise do mesmo PR; na `main` e no
agendamento todo run vai até o fim, para nenhum resultado se perder (RF-07, ADR-09).

### `lighthouse.yml` e `.github/lighthouse/`

Sobe o projeto com `migrate` e `semear_dados_demo`, porque um banco vazio daria uma
home sem perfil, projetos nem habilidades, e mede a raiz do site em dois perfis
(`mobile.json` e `desktop.json`). O `resumo.py` escreve a tabela no resumo do run, e
o relatório fica como artefato por 14 dias. A versão do `@lhci/cli` é fixada em
`LHCI_VERSION`, à mão, porque o Dependabot não enxerga um `npx` (RF-08, ADR-10).

### `dependabot.yml`

Dois blocos, `uv` e `github-actions`: domingo às 09:00 de São Paulo, `cooldown` de 7
dias, minor e patch num PR só por ecossistema, limite de 5 PRs abertos e prefixo de
commit na convenção. O agrupamento evita vários PRs sobre o mesmo lock, que entram em
conflito quando são mergeados em sequência (RF-09, ADR-02).

### Configuração do repositório no GitHub

Fica fora dos arquivos: o ruleset `proteger-main` (pull request com squash, histórico
linear, sem push forçado nem exclusão, quatro checks obrigatórios), o relato privado
de vulnerabilidade, os alertas e as correções do Dependabot, o secret scanning com
push protection, a exigência de SHA nas Actions e o token do Actions só de leitura
(RF-10).

### Comunidade e documentação

`SECURITY.md` com versões suportadas, relato privado, prazos e escopo; código de
conduta (Contributor Covenant 3.0), com a denúncia pelo mesmo canal privado;
`CONTRIBUTING.md`; formulário único de issue e template de PR (RF-11).

O README existe em português e em inglês (RF-12, ADR-11). O `docs/stack.md` explica
cada tecnologia; o `CLAUDE.md` guarda os comandos e o que não pode regredir, e aponta
para `docs/referencia/` nos detalhes (RF-13).

## 4. Modelo de dados

Nenhum. O único formato próprio é o relatório JSON do `pip-audit`
(`auditoria.json`), que existe só durante o run.

## 5. Interfaces

- **Checks obrigatórios:** `Qualidade (Python 3.12)`, `Qualidade (Python 3.13)`,
  `Qualidade (Python 3.14)` e `Qualidade (Python 3.15)`. São contrato com o ruleset:
  mudar o `name:` do job ou a matriz do `ci.yml` pede a mudança do ruleset no mesmo
  passo, ou todo PR fica esperando um check que não existe.
- **Checks que só informam:** `seguranca`, `Analyze (python)` e os dois do
  Lighthouse.
- **Filtro de severidade:** `auditoria_severidade.py <relatorio.json>`, com saída 0,
  1 ou 2.
- **Comandos de quem contribui:** `uv sync`,
  `git config core.hooksPath .githooks` e os quatro do portão, no README e no
  `CLAUDE.md`.
- **Variáveis de ambiente:** as do `.env.example`; o significado de cada uma é das
  specs 003, 005, 006 e 007.

## 6. Decisões técnicas (ADRs)

### ADR-01 — `uv` com lock no lugar de `pip` e `requirements/`

- **Decisão:** dependências no `pyproject.toml`, grafo travado no `uv.lock`, e tudo
  roda por `uv run`.
- **Alternativas:** continuar com `pip` e os três arquivos de `requirements/`, como
  o projeto nasceu.
- **Porquê:** os três arquivos eram mantidos à mão e não travavam as transitivas:
  duas pessoas instalando no mesmo dia podiam acabar com grafos diferentes. O lock
  trava tudo, e é ele que a auditoria lê.
- **Trade-off:** quem clona precisa instalar o `uv`, uma ferramenta a mais para quem
  só conhece o `pip`.

### ADR-02 — Sete dias de espera para versão nova

- **Decisão:** versão publicada há menos de 7 dias não entra pelo lock
  (`exclude-newer`), pela ferramenta que o CI baixa (`uvx --exclude-newer`) nem pelo
  Dependabot (`cooldown`).
- **Alternativas:** aceitar a versão mais nova do dia, como era até 2026-09-12.
- **Porquê:** uma versão maliciosa ou quebrada costuma ser descoberta e retirada nos
  primeiros dias. A espera deixa esse tempo passar antes de ela chegar aqui.
- **Trade-off:** correção de segurança também espera. Por isso existem a exceção por
  pacote, com motivo e data de remoção, e a auditoria que fica vermelha quando a
  severidade justifica usá-la (ADR-08).

### ADR-03 — Piso no mínimo do framework, e a faixa inteira testada

- **Decisão:** piso no Python 3.12, desenvolvimento no piso e CI em todas as versões
  que o Django 6.1 suporta, de 3.12 a 3.15.
- **Alternativas:** (a) só a versão mais nova, como era até 2026-10-05; (b) só as
  duas pontas, 3.12 e 3.14, como foi até 2026-11-16.
- **Porquê:** o piso alto impedia a instalação onde só havia Python mais antigo. Um
  piso sem teste é só uma promessa, e com as duas pontas a versão do meio ficava sem
  cobertura. O ruff e o mypy apontam para o piso, para o próprio lint barrar sintaxe
  que ele não tem.
- **Trade-off:** quatro runs do portão por PR, e nada de sintaxe exclusiva de versão
  mais nova.

### ADR-04 — Hook versionado, igual ao CI e só de conferência

- **Decisão:** um script `sh` em `.githooks/`, ligado por `core.hooksPath`, com a
  sequência do job `qualidade`, sem alterar arquivos.
- **Alternativas:** só documentar os comandos no README, como era até 2026-12-02.
- **Porquê:** o README prometia um portão antes de cada commit, e nada o aplicava. O
  hook usa as mesmas versões do lock que o CI. Corrigir sozinho mudaria o que a
  pessoa revisou antes de commitar.
- **Trade-off:** precisa ser ligado uma vez por clone, e o commit espera a suíte
  inteira. A barreira que vale para todos é o CI.

### ADR-05 — `ruff format` no lugar do black

- **Decisão:** o ruff faz o lint e a formatação; o black saiu em 2026-12-06.
- **Alternativas:** manter o black formatando e o ruff só no lint.
- **Porquê:** a largura, o alvo e as exclusões deixam de se repetir em duas tabelas,
  o grupo `dev` perde três pacotes e a conferência fica mais rápida.
- **Trade-off:** um commit só de formatação no histórico, que o
  `.git-blame-ignore-revs` tira do `git blame`. O Markdown fica fora, porque os
  blocos de código das specs são esboços de leitura.

### ADR-06 — mypy em modo estrito, com exceções nomeadas

- **Decisão:** `strict` em todo o projeto, com três folgas: sem exigir os parâmetros
  dos tipos genéricos, sem conferir as migrations e com regras mais leves em cinco
  módulos de teste, listados pelo nome.
- **Alternativas:** (a) o modo padrão do mypy; (b) o estrito sem exceção.
- **Porquê:** os genéricos do Django dão trabalho e acrescentam pouco em código de
  aplicação, as migrations são geradas, e tipar as fixtures do `pytest-django`
  exigiria importar tipos internos do pytest. Com a lista por nome, um módulo de
  teste novo já nasce no modo estrito.
- **Trade-off:** nos cinco módulos, um erro de tipo só aparece quando o teste roda.

### ADR-07 — Aviso vira falha na suíte

- **Decisão:** `filterwarnings = ["error"]`, sem nenhuma exceção hoje.
- **Alternativas:** deixar os avisos no fim da saída do pytest.
- **Porquê:** uma depreciação do Django ou um arquivo aberto sem fechar aparece no PR
  que o causou, e não na atualização que o transforma em erro.
- **Trade-off:** uma dependência que passa a avisar derruba a suíte sem mudança de
  código. O único aviso que não vinha do projeto, o do WhiteNoise sem a pasta de
  estáticos, é evitado no `conftest.py`, que aponta o `STATIC_ROOT` para uma pasta
  vazia.

### ADR-08 — Auditar o lock exportado e filtrar por severidade

- **Decisão:** `uv export` do lock inteiro, `pip-audit` por `uvx` sobre esse arquivo,
  sem resolver de novo, e um filtro próprio que só reprova severidade alta, crítica
  ou desconhecida.
- **Alternativas:** (a) `uv run pip-audit` sobre o ambiente instalado, que o CI usou
  até 2026-12-05; (b) reprovar com qualquer aviso.
- **Porquê:** sem `--no-deps`, o `pip-audit` resolveria as versões outra vez e
  auditaria um conjunto que não é o do lock. Reprovar com qualquer aviso deixava o CI
  vermelho até a correção cumprir os 7 dias do ADR-02; só a severidade alta ou
  crítica justifica furar essa espera. A desconhecida reprova porque o script não
  presume que é leve.
- **Trade-off:** um script próprio para manter e uma consulta ao OSV por aviso; com o
  OSV fora do ar, um aviso leve também reprova.

### ADR-09 — Workflows sob controle do repositório

- **Decisão:** Actions por SHA completo, runner `ubuntu-26.04` pelo nome, token sem
  ficar no disco e CodeQL como workflow próprio.
- **Alternativas:** (a) Actions por tag e `ubuntu-latest`, como nasceu o CI; (b) o
  "default setup" do CodeQL.
- **Porquê:** uma tag pode ser movida depois de publicada, o SHA não. O
  `ubuntu-latest` muda de imagem aos poucos, e durante a troca o CI alternaria entre
  duas versões sem mudança de código. O token gravado no disco ficaria ao alcance de
  todo passo seguinte. O default setup roda num rótulo que o repositório não escolhe,
  e os runs dele não podem ser reexecutados.
- **Trade-off:** o SHA é ilegível sem o comentário de versão, que o Dependabot
  atualiza junto, e a troca da imagem do runner é uma mudança feita à mão.

### ADR-10 — Só o portão bloqueia o merge

- **Decisão:** os quatro checks de qualidade são obrigatórios; `seguranca`, CodeQL e
  Lighthouse só informam.
- **Alternativas:** tornar todos obrigatórios.
- **Porquê:** uma vulnerabilidade publicada depois de o PR abrir não pode travar o PR
  que a corrige, um achado novo do CodeQL não deve travar um PR de outro assunto, e uma
  medição de desempenho varia de um run para o outro: um check instável que bloqueia
  o merge ensina a ignorá-lo. Pelo mesmo motivo o Lighthouse não roda no push da
  `main`, onde uma medição ruim pularia um deploy que esperasse todos os checks.
- **Trade-off:** um PR pode entrar com um desses três vermelho; quem revisa precisa
  olhar.

### ADR-11 — Regras de texto guardadas por teste

- **Decisão:** a paridade dos READMEs, a impessoalidade e a forma dos comentários
  dos templates são conferidas pela suíte, e não só descritas no `CLAUDE.md`.
- **Alternativas:** deixar a conferência para a revisão.
- **Porquê:** são regras que se quebram sem sintoma. Uma seção nova que não chega ao
  `README.en.md` deixa o leitor estrangeiro com um projeto mais antigo, e nada falha.
- **Trade-off:** os testes comparam a estrutura, não o sentido: uma tradução errada
  passa. Como leem texto por padrão, cada um traz casos que o padrão acusa e casos
  que ele deixa passar, porque um padrão que nunca casa também acharia zero erros.

## 7. Impacto no código existente

A fundação entrou num projeto que já funcionava. O `requirements/` e o `pytest.ini`
deram lugar ao `pyproject.toml`, e o código ganhou tipos e docstrings para passar no
portão. A troca do black reformatou dois arquivos.

## 8. Estratégia de testes

**Pontos de encaixe**

| Onde o teste observa | O que pega | O que deixa passar |
| --- | --- | --- |
| A saída e o log do `auditoria_severidade.py`, com o OSV trocado por um falso | severidade mal classificada, falha de consulta tratada como leve, relatório inválido aceito | mudança no formato real do OSV |
| O texto do `ci.yml` e do `pip-audit.yml` | auditoria que deixa de passar pelo filtro | erro que só aparece com o workflow rodando |
| O texto dos dois READMEs | título, selo, tabela, bloco ou link que diverge | tradução imprecisa |
| Os arquivos do `git ls-files` | nome, caminho ou link pessoal versionado | texto pessoal sem nenhum desses padrões |
| Os templates, lidos como texto | comentário que iria para o HTML do visitante | — |
| Os dois arquivos de limites do Lighthouse | perfis com páginas ou checagens diferentes, auditoria rebaixada a aviso | limite numérico frouxo |

Cada padrão de texto tem, no próprio arquivo, casos que ele acusa e quase-acertos que
ele aceita. A varredura do repositório falha se o `git` falhar, porque uma lista vazia
passaria sem ler nada.

A configuração do repositório no GitHub (RF-10) é conferida pela API, só leitura.

## Notas de implementação

- **Suíte:** de 6 testes, que não rodavam, para 13 em 2026-09-11 e 519 em
  2026-12-17, em menos de 15 s; a maior parte deles é das specs de funcionalidade.
- **Configuração do GitHub, conferida em 2026-12-17:** ruleset `proteger-main` ativo,
  criado em 2026-10-25 e hoje com os quatro checks; relato privado, alertas e correções do
  Dependabot, secret scanning, push protection e exigência de SHA ligados; token do
  Actions só de leitura e sem aprovar pull request.
