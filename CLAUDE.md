# CLAUDE.md

Este arquivo fornece orientações ao Claude Code (claude.ai/code) ao trabalhar com o código neste repositório.

## Visão Geral do Projeto

Portfólio profissional pessoal do mantenedor do repositório, construído com Django 6.1.
Projeto educacional de app único (`app_portfolio`) que serve uma página única
(a home): perfil do desenvolvedor, projetos, habilidades técnicas,
estatísticas de destaque e um formulário de contato com camadas anti-spam.
Deploy: processo único (WSGI, gunicorn), SQLite em dev e em produção (num volume,
pelo `DIRETORIO_DADOS`); receita de build da plataforma no `railpack.json`
(spec 006).

> **Python 3.12 é o piso (`requires-python = ">=3.12"`):** é o mínimo do Django 6.1. O `.python-version` fixa o 3.12 no desenvolvimento, o CI testa do 3.12 ao 3.15 (matriz) e `ruff` (lint e formato) e `mypy` apontam para o 3.12: não use sintaxe exclusiva de versão mais nova (ex.: `except A, B:` sem parênteses, do 3.14).

## Comandos Comuns

```bash
# Sincronizar o ambiente (.venv) a partir do uv.lock: runtime + grupo dev (padrão)
uv sync

# Ambiente de produção: runtime + extra de prod (gunicorn), sem ferramentas de dev
uv sync --no-dev --extra prod

# Servidor de desenvolvimento (requer .env com SECRET_KEY)
uv run python manage.py runserver

# Migrações, superusuário e dados de demonstração (este só com DEBUG=True)
uv run python manage.py makemigrations
uv run python manage.py migrate
uv run python manage.py createsuperuser
uv run python manage.py semear_dados_demo

# Coletar arquivos estáticos (pré-deploy)
uv run python manage.py collectstatic --noinput

# Um teste específico; a suíte com cobertura
uv run pytest app_portfolio/tests.py::TestSegurancaContato::test_rate_limit_blocking -v
uv run pytest --cov=app_portfolio --cov-report=term-missing

# Auditoria de dependências (CVEs conhecidas): aqui falha com qualquer aviso; o CI só reprova
# severidade alta, crítica ou desconhecida
uv run pip-audit

# Postura de produção (SSL, HSTS, cookies, headers)
DEBUG=False uv run python manage.py check --deploy
```

Dependências: `uv add`, `uv add --dev`, `uv remove` e `uv lock --upgrade-package` (detalhes em
`docs/referencia/dependencias-e-cache.md`). O portão de qualidade está em "Qualidade e Automação".

## Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto. `SECRET_KEY` é a única variável
obrigatória (o servidor não sobe sem ela — `settings.py` levanta `ValueError`
com o caminho verificado). O arquivo `.env.example` (commitado no repositório)
serve de template documentado com todos os placeholders.

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `SECRET_KEY` | **obrigatória** | Chave secreta do Django |
| `DEBUG` | `False` | Defina como `True` só em desenvolvimento local |
| `ADMIN_URL` | `admin/` | Caminho do painel Admin — troque em produção para dificultar brute-force automatizado; barras sobrando são ignoradas e vazio vale `admin/` |
| `ALLOWED_HOSTS` | `*` (dev) | Lista de hosts permitidos em produção, separados por vírgula; vazio em produção rejeita todo host (falha fechada) |
| `EMAIL_USER` | — | Conta Gmail que envia (e recebe) as notificações do formulário de contato; vazio com `DEBUG=True` imprime o e-mail no terminal (backend de console) |
| `EMAIL_PASS` | — | **Senha de app** do Gmail (não a senha normal da conta) |
| `MODO_DEMONSTRACAO` | `False` | `True` numa demo pública: o formulário valida, mas não grava nem envia, e avisa o visitante (spec 005); título, description e cartão viram os da demo do template, e entra o `/.well-known/security.txt` (spec 007) |
| `URL_PUBLICA` | — | Endereço público, só esquema e domínio (ex.: `https://seu-dominio.com.br`): canonical, `og:url`, `sitemap.xml` e `Sitemap:` do `robots.txt`; vazio, nada disso. Valor inválido impede a subida (spec 007) |
| `DIRETORIO_DADOS` | raiz do repositório | Pasta de `db.sqlite3`, `media/` e `django_cache/`; num contêiner, o caminho do volume persistente (ex.: `/data`). Relativo parte da raiz (spec 006) |

## Arquitetura

### Estrutura do projeto

```
portfolio/        # Configuração do projeto Django (settings, urls raiz, wsgi/asgi)
app_portfolio/    # A única aplicação: models, views, forms, admin, utils, marca, descoberta e os testes ao lado
scripts/          # auditoria_severidade.py: o relatório do pip-audit só reprova em severidade alta, crítica ou desconhecida
templates/        # Templates na raiz do projeto (home, base e páginas de erro sobre o erro.html)
static/           # styles.css, fontes.css, fonts/, js/main.js, icons/ e img/
specs/            # Spec-driven development; índice em specs/README.md
docs/             # stack.md e referencia/ (os mergulhos por assunto)
.github/          # CI, pip-audit semanal, CodeQL, Lighthouse CI, Dependabot e templates
railpack.json     # Receita de build e start da Railway
uv.lock           # Lock gerado pelo uv (NUNCA editar à mão)
```

A árvore comentada, arquivo por arquivo (testes inclusive), está em
`docs/referencia/estrutura.md`.

### Modelos, imagens e formulário de contato

Os cinco grupos de modelos (`models.py`), a marca gerada das iniciais (`marca.py`), a conversão para WebP no `save()` (`utils.py`) e o fluxo
do POST do contato (`views.py`): `docs/referencia/arquitetura.md`: **leia antes de mexer em
`models.py`, `utils.py`, `marca.py` ou na view `home`**. Requisitos e ADRs: `specs/001-vitrine-portfolio/`,
`specs/002-formulario-contato/` e `specs/008-redesenho-da-home/`.

- ⚠️ `ImageField` novo: sobrescreva `save()`, chame `converter_para_webp()`, cheque `if novo_conteudo and novo_nome:` e grave com `save=False` (sem isso, recursão infinita); o original já gravado (`imagem_ja_gravada()`) sai do storage só depois do `super().save()`.
- ⚠️ Ordem do POST: honeypot → validação → modo demonstração → rate limit (`cache.add`, atômico pela trava do `CacheArquivoAtomico`) → sanitização → gravação → e-mail.
- ⚠️ Falha do `send_mail()` é logada e nunca propaga: a mensagem já está no banco.
- ⚠️ AJAX e HTML dizem a mesma frase: use as constantes `MENSAGEM_*` do `views.py`, nunca texto solto.
- ⚠️ Os testes do contato dependem da fixture autouse `disable_real_email` (mailer `default` do `MAILERS` em `locmem`); sem ela, `send_mail()` usa o SMTP real do `.env`.
- ⚠️ E-mail só pelo `MAILERS` (Django 6.1), nunca `EMAIL_*`: com o `MAILERS` definido, ler `settings.EMAIL_*` dá `AttributeError`; o endereço da conta é o `ENDERECO_CONTATO`.
- ⚠️ `Perfil` não é singleton: um segundo registro faz `Perfil.objects.first()` devolver um qualquer.

### Interface e acessibilidade (spec 004)

As regras de interface (hero, menu inerte do celular, contraste, avisos, movimento
reduzido, fontes, imagens e páginas de erro; origem na spec `004-correcoes-de-interface`)
estão em `docs/referencia/interface-e-acessibilidade.md`: **leia antes de mexer na interface**.

> ⚠️ **Não regredir (dado opcional):** `foto`, `curriculo`, `link_github` do
> projeto e as redes do `Perfil` são opcionais. `{{ perfil.curriculo.url }}` sem
> `{% if perfil.curriculo %}` levanta `ValueError` e a home inteira dá erro 500;
> `{{ projeto.link_github }}` sem guarda vira `href="None"`. Campo com
> `blank=True` pede a guarda no template e um teste com o campo vazio.

> ⚠️ **Não regredir (formatador):** `styles.css` e `main.js` usam 4 espaços e
> aspas simples. Rodar o Prettier no arquivo inteiro reescreve tudo e apaga o diff
> real; edite só o trecho. Ver `specs/README.md`, notas de manutenção.

### Configurações notáveis (em `portfolio/settings.py`)

Um único `settings.py` para dev e produção, ramificado por `if not DEBUG:`
(ADR-01 da spec 003). Middleware, segurança em produção (com o proxy), CSP,
estáticos, mídia (`servir_midia`), dados graváveis, banco, log e e-mail:
`docs/referencia/configuracoes.md`: **leia antes de mexer em `settings.py`**.

- ⚠️ CSP sem `'unsafe-inline'` em `script-src` nem `style-src`: `<script>`, `<style>` ou `style=` num template o navegador bloqueia em silêncio; estilo vai para o `styles.css` (o `test_estilo_inline.py` acusa).
- ⚠️ CSP só no dicionário `CONTENT_SECURITY_POLICY`: o django-csp 4 ignora os `CSP_*` antigos, e o cabeçalho some.
- ⚠️ Rate limit no `CacheArquivoAtomico` (`app_portfolio/cache.py`), nunca `LocMemCache` nem o `FileBasedCache` puro, cujo `add()` não é atômico (`docs/referencia/dependencias-e-cache.md`).
- ⚠️ `STORAGES["staticfiles"]`, nunca `STATICFILES_STORAGE`: o Django 6.1 o ignora.
- ⚠️ `SECURE_PROXY_SSL_HEADER` supõe um proxy na frente: com o Django direto na internet, remova a linha (o cliente forjaria o `X-Forwarded-Proto`).

## Convenções

- **Idioma do código**: português — projeto pessoal/educacional. Vale para nomes
  de classes, funções, variáveis, commits, branches, docstrings e comentários
  técnicos. Ficam como estão: keywords da linguagem, nomes impostos pelo Django
  (`save`, `clean`, `get_queryset`…) e pelo pytest (`test_`), termos técnicos
  universais (API, HTTP, URL, JSON, HTML, CSS…) e as seções PEP 257 das
  docstrings (`Args:`, `Returns:`, `Raises:`). Texto que o visitante vê segue o
  idioma do site (português).
- **Estilo dos arquivos Python**: docstring de módulo, de classe e de função
  pública (seções `Args:`, `Returns:`, `Raises:` com o tipo repetido em cada
  entrada), assinaturas totalmente anotadas (`X | None`, `-> None` explícito) e
  comentários que explicam o *porquê*, não o *o quê*. Os commits seguem
  Conventional Commits.
- **Comentários nos templates**: comentário do Django, `{# #}` numa linha e
  `{% comment %}…{% endcomment %}` em várias (marcador de seção inclusive). `<!-- -->`
  vai para o HTML de cada visitante e o Django executa as tags dentro dele; `{# #}`
  quebrado em linhas aparece como texto. O `app_portfolio/test_comentarios_templates.py`
  guarda a regra.

## Qualidade e Automação (`pyproject.toml`)

A configuração de `ruff` (lint e formato), `pytest`, `coverage` e `mypy` (strict, com
`django-stubs`) fica no `pyproject.toml`; os detalhes e onde ficam os testes estão em
`docs/referencia/estrutura.md`.

**Fluxo de qualidade (rodar a partir da raiz, antes de commitar):**
```bash
uv run ruff check --fix .                  # 1. lint + ordena imports (ALTERA arquivos)
uv run ruff format .                       # 2. formata (ALTERA arquivos)
uv run mypy app_portfolio portfolio        # 3. checa tipos (NÃO altera, só reporta)
uv run pytest                              # 4. roda os testes
```

O `.githooks/pre-commit` roda essa sequência só verificando e aborta o commit na primeira falha;
ative uma vez por clone com `git config core.hooksPath .githooks` e nunca pule com `--no-verify`.

- ⚠️ O pytest roda com `strict = true` e `filterwarnings = ["error"]` (tabela `[tool.pytest]`): todo aviso vira falha, inclusive o `ResourceWarning` de arquivo ou imagem aberta sem `with`. Exceção só pontual, com o motivo comentado no `pyproject.toml`.
- ⚠️ Teste de padrão (regex, vocabulário, leitor de HTML) que pede zero ocorrências leva casos que o padrão acusa e quase-acertos no próprio arquivo: um padrão que nunca casa também acha zero.

> ⚠️ **Não regredir (README bilíngue):** `README.md` (português) e `README.en.md`
> mudam no mesmo PR, com as mesmas seções na mesma ordem; o `test_readme_en.py`
> quebra se os títulos, a tabela de tecnologias, os selos, os blocos de código ou
> os links de troca divergirem. O que o produto mostra (o site é em português) não
> se traduz.

**CI e automação:** o `ci.yml` (jobs `qualidade` e `seguranca`) roda em todo push na `main` e em
todo PR; pip-audit semanal, CodeQL, Lighthouse CI e Dependabot completam. Gatilhos e detalhes em
`docs/referencia/ci-e-automacao.md`: **leia antes de mexer em `.github/`**.

## Spec-Driven Development (em `specs/`)

A pasta `specs/` documenta cada feature em três arquivos versionados —
`requirements.md` (o quê/porquê + critérios de aceite em **Given/When/Then**),
`design.md` (arquitetura + ADRs) e `tasks.md` (quebra rastreável `tarefa →
requisito`). A metodologia, o status e o índice completo estão em
`specs/README.md`.

**Issue, PR ou spec, conforme o tamanho da mudança:**

- **Simples** (escopo evidente pelo diff, sem decisão a discutir: texto, docs, dependência, CI,
  correção pontual): direto num PR.
- **Complexa** (pede contexto, tem mais de uma solução, muda comportamento visível ou cabe em mais
  de um PR): uma issue antes, e o PR a fecha com `Closes #N`.
- **Grande** (funcionalidade nova, arquitetura, contrato público, migração): uma spec em `specs/`
  (requirements → design → tasks, cada fase aprovada antes da seguinte), acompanhada por uma issue.

Na dúvida, o nível de cima.

## Gestão de Dependências (uv)

O projeto é gerenciado pelo **uv**; a "parte humana" fica no `pyproject.toml` (diretas de
runtime, grupo `dev`, extra `prod`, `package = false`) e o `uv.lock` trava o grafo completo, com a
quarentena de 7 dias (`exclude-newer`). Direto, transitivo, exceções e prazos:
`docs/referencia/dependencias-e-cache.md`.

> ⚠️ **Não regredir:** o `uv.lock` nunca é editado à mão, e o `pyproject.toml` e o `uv.lock`
> vão sempre no mesmo commit.
