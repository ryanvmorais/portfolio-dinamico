---
feature: Fundação do repositório (ambiente, portão, CI, segurança e documentação)
status: concluído
date: 2026-12-17
related:
  - 000-fundacao/requirements.md
  - 000-fundacao/design.md
origin: engenharia reversa
---

# Tarefas — Fundação do repositório

> Histórico de construção, reconstruído dos commits e PRs: tudo já estava feito
> quando esta spec foi escrita. As etapas seguem a ordem em que as peças entraram, e
> os resultados dos portões são os registrados em cada PR.

## Etapa 0 — Estado original (2026-04-25)

Bloqueada por: nenhuma.

- [x] `.gitignore` e `.env.example`: segredos, banco, mídia e cache fora do
  repositório, variáveis documentadas. — RF-15
- [x] `README.md`, `CONTRIBUTING.md` e `LICENSE` (MIT). — RF-11, RF-13
- [x] `requirements/` com três arquivos e `pytest.ini`, trocados na etapa 1.

## Etapa 1 — Ambiente, portão e primeiro CI (2026-09-11, PR #12)

Bloqueada por: Etapa 0.

- [x] `pyproject.toml` e `uv.lock` no lugar de `requirements/`: runtime, extra `prod`
  e grupo `dev`. — RF-01, ADR-01
- [x] `pyproject.toml`: configuração do ruff, do black, do mypy `strict` com
  `django-stubs`, do pytest e da cobertura. — RF-03, ADR-06
- [x] Suíte destravada (um erro de sintaxe no `pytest.ini` impedia qualquer teste de
  rodar) e tipos em todo o código. — RF-16
- [x] `.github/workflows/ci.yml`: jobs `qualidade` e `seguranca`, com
  `permissions: contents: read` e `concurrency`. — RF-04, RF-05, RNF-01
- [x] `.github/dependabot.yml`: `uv` e `github-actions`, semanais. — RF-09
- [x] `CLAUDE.md`, `docs/stack.md` e `specs/README.md`. — RF-13
- [x] Portão de qualidade: `uv run ruff check .`, `uv run black --check .`,
  `uv run mypy app_portfolio portfolio`, `uv run pytest`. — 13 passed; ruff, black e
  mypy verdes

## Etapa 2 — Cadeia de suprimentos (2026-09-12, PR #16)

Bloqueada por: Etapa 1.

- [x] `pyproject.toml`: `exclude-newer = "7 days"`, com o `uv.lock` resolvido de
  novo. — RF-02, ADR-02
- [x] `.github/dependabot.yml`: `cooldown` de 7 dias nos dois blocos. — RF-09, ADR-02
- [x] `.github/workflows/ci.yml`: Actions por SHA, com a versão no comentário. —
  RNF-01, ADR-09
- [x] Portão de qualidade. — 13 passed; ruff, black e mypy verdes; `pip-audit` sem
  vulnerabilidade conhecida

## Etapa 3 — Piso de Python, runner e agenda (2026-10-03 a 2026-10-05, PRs #23, #27, #28 e #30)

Bloqueada por: Etapa 1.

- [x] `.github/ISSUE_TEMPLATE/` (formulário e `config.yml` sem issue em branco) e
  `.github/pull_request_template.md`. — RF-11
- [x] `requires-python`, `.python-version`, ruff, black e mypy no 3.12; job
  `qualidade` em matriz, com 3.12 e 3.14. — RF-04, RNF-02, ADR-03
- [x] `.github/dependabot.yml`: domingo às 09:00, minor e patch agrupados por
  ecossistema. — RF-09
- [x] `.github/workflows/ci.yml`: runner `ubuntu-26.04`. — RNF-01, ADR-09
- [x] Portão de qualidade, no 3.12 e no 3.14. — 13 passed em cada um; ruff, black e
  mypy verdes

## Etapa 4 — Auditorias próprias e proteção da `main` (2026-10-23 a 2026-10-25, PRs #41, #48 e #49)

Bloqueada por: Etapas 2 e 3.

- [x] `.github/workflows/pip-audit.yml`: auditoria semanal do lock exportado. —
  RF-05, ADR-08
- [x] `.github/workflows/lighthouse.yml`, `.github/lighthouse/` e o comando
  `semear_dados_demo`. — RF-08, RNF-03, ADR-10
- [x] `.github/workflows/codeql.yml`: Python sem build. — RF-07, ADR-09, ADR-10
- [x] Ruleset `proteger-main` no GitHub, com os checks de qualidade. — RF-10, ADR-10
- [x] Portão de qualidade, no CI dos três PRs. — `Qualidade (Python 3.12)` e
  `Qualidade (Python 3.14)` verdes em todos

## Etapa 5 — Documentação para quem clona (2026-10-29 a 2026-11-17, PRs #52, #57, #63, #83, #88 e #95)

Bloqueada por: Etapa 4.

- [x] `README.en.md` e `app_portfolio/test_readme_en.py`. — RF-12, ADR-11
- [x] Conteúdo versionado impessoal e `app_portfolio/test_impessoalidade.py`. —
  RF-14, ADR-11
- [x] Workflows: `persist-credentials: false` em todo checkout. — RNF-01, ADR-09
- [x] `.github/workflows/ci.yml`: matriz de 3.12 a 3.15. — RF-04, RNF-02, ADR-03
- [x] `SECURITY.md`, com o atalho no seletor de issues, e `CODE_OF_CONDUCT.md`. —
  RF-11
- [x] `docs/referencia/`: os detalhes que saíram do `CLAUDE.md`, por assunto. — RF-13
- [x] Portão de qualidade, no PR da matriz. — 186 passed no 3.13 e no 3.15; ruff,
  black e mypy verdes

## Etapa 6 — Portão mais rígido (2026-11-28 a 2026-12-06, PRs #111, #119, #133 e #137)

Bloqueada por: Etapa 5.

- [x] `pyproject.toml` (`[tool.pytest]`): `strict = true` e
  `filterwarnings = ["error"]`; `app_portfolio/conftest.py` com o `STATIC_ROOT` numa
  pasta vazia. — RF-16, ADR-07
- [x] `.githooks/pre-commit` e `.gitattributes`; o hook visto barrando um arquivo mal
  formatado. — RF-03, ADR-04
- [x] `scripts/auditoria_severidade.py`, ligado no `ci.yml` e no `pip-audit.yml`, com
  `test_auditoria_severidade.py` e `test_workflows.py`; vistos falhando sem o `HIGH`
  no conjunto que reprova e sem o passo do filtro. — RF-05, RF-06, RF-16, RNF-03,
  ADR-08
- [x] `ruff format` no lugar do black, com o `.git-blame-ignore-revs`. — RF-03, ADR-05
- [x] Portão de qualidade: `uv run ruff check .`, `uv run ruff format --check .`,
  `uv run mypy app_portfolio portfolio`, `uv run pytest`. — 517 passed; ruff e mypy
  verdes

## Etapa 7 — Registro da fundação (2026-12-17)

Bloqueada por: Etapa 6.

- [x] `specs/000-fundacao/`, reconstruída dos arquivos, dos testes e do histórico, e a
  linha dela no índice do `specs/README.md`. — RF-13, RNF-04
- [x] Configuração do repositório conferida pela API, só leitura. — RF-10
- [x] Portão de qualidade, com todo RF, RNF e ADR citado existindo e ligado a uma
  tarefa. — 519 passed; ruff e mypy verdes
