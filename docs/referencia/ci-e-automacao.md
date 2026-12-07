# CI e automação: detalhes

Mapa: vai mexer em `.github/workflows/`, `.github/dependabot.yml` ou `.github/lighthouse/`? Leia antes.

## CI no GitHub Actions

`.github/workflows/ci.yml` roda em todo push na `main` e em todo `pull_request`, com dois jobs
independentes: **`qualidade`** (`ruff check` → `ruff format --check` →
`mypy app_portfolio portfolio` → `pytest`) e **`seguranca`** (`pip-audit` +
`manage.py check --deploy`, `DEBUG=False`). O relatório do `pip-audit` passa por
`scripts/auditoria_severidade.py`, que só reprova em severidade alta, crítica ou desconhecida.

O CodeQL (code scanning, grátis em repo público) roda no workflow próprio `codeql.yml`, em PR, na
`main` e uma vez por semana; não é check obrigatório. O Dependabot (`.github/dependabot.yml`, `uv` +
`github-actions`) cobre a varredura contínua de dependências.

## pre-commit versionado

`.githooks/pre-commit` roda a mesma sequência do job `qualidade` (`ruff check` →
`ruff format --check` → `mypy app_portfolio portfolio` → `pytest`), só verificando, e aborta o
commit na primeira falha.
Ative uma vez por clone com `git config core.hooksPath .githooks`. O `.gitattributes` mantém o hook
em LF mesmo com `core.autocrlf=true`: com CRLF, o shebang vira `sh\r` e o hook não roda.

## pip-audit semanal

O `pip-audit` roda toda segunda, às 09:00 de São Paulo (e à mão), sobre o `uv.lock`
(`.github/workflows/pip-audit.yml`), porque o CI só roda em push/PR e o Dependabot nem sempre abre PR. Run vermelho =
CVE de severidade alta, crítica ou desconhecida no lock (`scripts/auditoria_severidade.py`; baixa e moderada saem no log); a resposta é subir o pacote afetado (`uv lock --upgrade-package <pacote>`).

## Lighthouse CI

`.github/workflows/lighthouse.yml` audita a Home em mobile e desktop, em PR que mude a página e à
mão; **não é check obrigatório**. Não roda no push da `main`: o PR já mediu o mesmo código. Pelo mesmo
motivo, o deploy na Railway fica com o "Wait for CI" desligado: ele espera todos os checks do commit,
inclusive o Lighthouse, e uma medição instável pularia o deploy. Os checks obrigatórios do PR já
barram código quebrado antes do merge. Sobe com `manage.py semear_dados_demo` (só
`DEBUG=True`). Limites em `.github/lighthouse/*.json`; `@lhci/cli` fixado em `LHCI_VERSION`.
Detalhes em `docs/stack.md`; teste em `app_portfolio/test_semear_dados_demo.py`.
