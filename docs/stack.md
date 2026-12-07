# A stack, e os porquês

Cada tecnologia que sustenta este projeto, o que ela faz, por que foi
escolhida em vez da alternativa, e os conceitos que valem a pena estudar
primeiro se ela for nova para você.

Este documento não é exaustivo — o grafo completo de versões fica travado no
`uv.lock`, e as decisões específicas de cada feature vivem nos blocos
`### ADR-N` de `specs/*/design.md`. Esta página é o mapa: a forma do projeto e
o raciocínio por trás de cada peça.

O projeto é um único app Django servindo uma página (a home), com o banco de
dados alimentado pelo Django Admin:

```
Django Admin (escrita)  ──►  SQLite (db.sqlite3)  ──►  view home()  ──►  home.html
                                                              │
                                                    formulário de contato
                                                              │
                                                        SMTP (Gmail)
```

---

## Linguagem e packaging

### Python 3.12+

O runtime de todo o back-end. O piso é o 3.12, o mínimo que o Django 6.1
aceita. O CI roda o projeto do 3.12 ao 3.15 (a versão estável mais
atual), e o `ruff` e o `mypy` apontam para o 3.12, para o próprio lint
barrar sintaxe que o piso não tem.

**Por que esta:** o piso acompanha o mínimo do framework e é testado de verdade
no CI. Um piso mais baixo não instalaria o Django.

**Estudar:** sintaxe moderna de type hints (`X | None`, `list[str]`), f-strings,
o modelo de objetos do Django (models, querysets, managers).

### uv

Gerenciador de pacotes e ambientes virtuais Python (da Astral, criadora do
Ruff). Substitui `pip` + `venv` manual. `uv sync` instala o grafo travado do
`uv.lock`; `uv run` executa dentro do ambiente; `uv lock` resolve as versões.

**Por que esta, e não `pip` + `requirements.txt`:** o projeto usava `pip` com
três arquivos (`requirements/base.txt`, `local.txt`, `production.txt`)
mantidos à mão, sem lockfile real — duas pessoas rodando `pip install`
podiam acabar com grafos de dependência diferentes. O `uv.lock` trava
**tudo** (diretas e transitivas) em versões exatas, e `uv` é uma ordem de
magnitude mais rápido para instalar.

**Estudar:** `uv sync` / `uv sync --extra prod`, `uv run <comando>`, `uv add`
/ `uv lock`, a diferença entre `[project.dependencies]` (runtime),
`[project.optional-dependencies]` (extras, aqui só `prod`) e
`[dependency-groups]` (ferramentas de dev), e a quarentena
`[tool.uv] exclude-newer = "7 days"`, que faz o lock resolver só versões
publicadas há 7 dias ou mais (defesa contra pacote malicioso recém-publicado),
com o `exclude-newer-package` para a exceção pontual (ver
`docs/referencia/dependencias-e-cache.md`).

**Docs:** [docs.astral.sh/uv](https://docs.astral.sh/uv/)

---

## Framework e núcleo da aplicação

### Django 6.1

O framework web: ORM, sistema de templates, Admin automático, roteamento,
middlewares de segurança (CSRF, clickjacking, HSTS). É o núcleo em torno do
qual todo o resto do projeto gira.

**Por que este:** o Admin gerado automaticamente a partir dos models é o que
permite editar todo o conteúdo do portfólio (perfil, projetos, habilidades)
sem escrever nenhuma tela de CRUD — decisivo para um projeto solo. Frameworks
mais leves (Flask, FastAPI) exigiriam construir isso à mão.

**Estudar:** o ciclo `Model → View → Template`, `ModelForm` (usado no
formulário de contato), o sistema de `middleware` (ordem importa — ver
`portfolio/settings.py`), `select_related`/`prefetch_related` (otimização de
queries usada na view `home`).

**Docs:** [docs.djangoproject.com](https://docs.djangoproject.com/) ·
[Django Girls Tutorial](https://tutorial.djangogirls.org/) (introdução)

### Pillow

Biblioteca de processamento de imagem. Usada em `app_portfolio/utils.py`
(`converter_para_webp`) para converter toda imagem enviada via Admin
(foto de perfil, imagem de projeto) para o formato WebP antes de salvar.

**Por que esta:** é a biblioteca de imagem padrão de fato do ecossistema
Python — o próprio `ImageField` do Django já depende dela para validar
uploads.

**Estudar:** `Image.open`/`Image.save`, o parâmetro `quality` na exportação
WebP, a diferença entre os modos de cor `RGB`/`RGBA`/`P` (por que o código
converte para `RGBA` só quando há transparência).

**Docs:** [pillow.readthedocs.io](https://pillow.readthedocs.io/)

### whitenoise

Serve os arquivos estáticos (CSS, JS, ícones) diretamente pelo processo
Django, com compressão (gzip) no `collectstatic` — sem precisar de um
Nginx ou CDN dedicado.

**Por que este:** o deploy é um único processo WSGI; adicionar
um servidor de estáticos separado seria complexidade desnecessária nessa
escala.

**Estudar:** `CompressedStaticFilesStorage` (declarado em `STORAGES`, não no
antigo `STATICFILES_STORAGE`) e a diferença para a
`CompressedManifestStaticFilesStorage`, que também põe o hash no nome do arquivo;
o comando `collectstatic`
(obrigatório antes do deploy), a posição do `WhiteNoiseMiddleware` logo após
o `SecurityMiddleware` em `MIDDLEWARE`.

**Docs:** [whitenoise.readthedocs.io](https://whitenoise.readthedocs.io/)

### bleach

Sanitizador de HTML. Usado em `app_portfolio/views.py` para remover qualquer
tag HTML do campo `mensagem` do formulário de contato antes de salvar no
banco — a principal defesa contra XSS armazenado do projeto.

**Por que este:** é uma biblioteca madura e específica para sanitização
(diferente de tentar escrever regex própria, que quase sempre tem brechas).

**Estudar:** `bleach.clean(texto, tags=[], strip=True)` (a chamada exata
usada aqui — lista vazia de tags permitidas remove todo HTML).

**Docs:** [bleach.readthedocs.io](https://bleach.readthedocs.io/)

### django-csp

Adiciona o header `Content-Security-Policy` a toda resposta, configurável pelo
dicionário `CONTENT_SECURITY_POLICY` em `settings.py` (a versão 4 ignora os
antigos `CSP_*`). É a camada que limita de onde o navegador pode
carregar/executar script, estilo e imagem.

**Por que este:** é a integração padrão de CSP para Django; escrever o header
manualmente em um middleware próprio duplicaria uma solução já testada.

**Estudar:** as diretivas `default-src`/`script-src`/`style-src`/`font-src`, por
que `'unsafe-inline'` enfraquece a defesa contra XSS (tirado do `script-src` na
auditoria de segurança de 2026-09 e do `style-src` no adendo de 2026-11 — ver
`specs/003-configuracao-seguranca/`).
Desde a spec 004 as fontes vêm do próprio site, então `style-src` e `font-src`
não citam mais o Google.

**Docs:** [django-csp.readthedocs.io](https://django-csp.readthedocs.io/)

### python-dotenv

Carrega variáveis de um arquivo `.env` (nunca versionado) para
`os.environ`, usado em `settings.py` para `SECRET_KEY`, `DEBUG`, credenciais
de e-mail, etc.

**Por que este:** é a forma padrão de manter segredos fora do código sem
depender de um serviço de secrets externo — proporcional a um projeto solo.

**Estudar:** `load_dotenv(dotenv_path=...)`, o padrão "12-factor app"
(configuração via ambiente, não hardcoded).

**Docs:** [github.com/theskumar/python-dotenv](https://github.com/theskumar/python-dotenv)

---

## Qualidade e automação (grupo dev)

### ruff

Linter, organizador de imports e formatador de código (substitui `flake8`,
`isort` e `black` num binário só, ordens de magnitude mais rápido, escrito
em Rust). O lint é o primeiro passo do portão de qualidade; o formato, o
segundo (`ruff format --check`).

**Por que este, e não flake8/isort/black separados:** um binário e uma
configuração no `pyproject.toml`, menos dependências de dev, e hook e CI mais
rápidos. O `ruff` reimplementa dezenas de plugins do `flake8` nativamente, e o
`ruff format` segue o estilo do `black` (aspas, quebra de linha e espaçamento);
aqui, só a largura vem configurada.

**Estudar:** `uv run ruff check .` / `--fix`, os grupos de regra
(`E`/`W` pycodestyle, `F` pyflakes, `I` isort, `UP` pyupgrade, `D` pydocstyle,
que confere a forma das docstrings; docstring ausente ainda não barra) configurados
em `[tool.ruff.lint]`, e `uv run ruff format .` para formatar. O formato lê a
largura e as exclusões de `[tool.ruff]`; em `[tool.ruff.format]`, o Markdown
fica de fora, porque o formatador reescreveria os blocos de código das specs,
que são esboços de leitura e não código que roda.

**Docs:** [docs.astral.sh/ruff](https://docs.astral.sh/ruff/) e
[docs.astral.sh/ruff/formatter](https://docs.astral.sh/ruff/formatter/)

### mypy + django-stubs

Verificador de tipos estático. `django-stubs` ensina ao `mypy` os tipos do
Django (querysets, campos de model, `HttpRequest`) que a biblioteca em si não
anota.

**Por que este:** sem `django-stubs`, o `mypy` não entende o ORM do Django
(ex.: que `Model.objects.filter()` devolve um `QuerySet[Model]`) e gera ruído
demais para ser útil num projeto Django.

**Estudar:** `uv run mypy app_portfolio portfolio`, a diferença entre
`disallow_untyped_defs` e `disallow_incomplete_defs` (por que a suíte de
testes relaxa os dois — fixtures do `pytest-django` injetadas por parâmetro
não têm tipo prático de anotar).

**Docs:** [mypy.readthedocs.io](https://mypy.readthedocs.io/) ·
[github.com/typeddjango/django-stubs](https://github.com/typeddjango/django-stubs)

### pytest + pytest-django + pytest-cov

Framework de testes. `pytest-django` integra o `pytest` ao ciclo de vida do
Django (banco de teste, fixtures `client`/`settings`/`django_db`);
`pytest-cov` mede cobertura.

**Por que este, e não `unittest`/`TestCase` puro do Django:** fixtures
(`@pytest.fixture`) compõem melhor que herança de classe para os cenários
deste projeto (troca do mailer `default` do `MAILERS`, `MEDIA_ROOT` temporário,
`SECURE_SSL_REDIRECT` desligado — todos via fixtures autouse em `tests.py`).

**Estudar:** `@pytest.fixture(autouse=True)`, `@pytest.mark.django_db`,
`django_assert_max_num_queries` (usado para travar o teto de queries da
home).

**Docs:** [pytest-django.readthedocs.io](https://pytest-django.readthedocs.io/)

### pip-audit

Varre o grafo de dependências resolvido em busca de CVEs conhecidas
(banco de dados PyPA). Roda tanto manualmente (auditoria de segurança) quanto
no job `seguranca` do CI e, toda segunda-feira, num workflow próprio
(`pip-audit.yml`) que exporta o `uv.lock` e o audita (o CI só roda em PR, e o
Dependabot nem sempre abre PR de correção). O relatório passa por
`scripts/auditoria_severidade.py`, que só reprova em severidade alta, crítica ou
desconhecida (busca a severidade no OSV); baixa e moderada saem no log.

**Por que este:** é a ferramenta oficial do Python Packaging Authority para
esse fim — sem depender de um serviço SaaS de terceiros.

**Docs:** [pypi.org/project/pip-audit](https://pypi.org/project/pip-audit/)

### Lighthouse CI

Mede a Home no Chrome (mobile e desktop, 3 medições, mediana) e falha o
workflow `lighthouse.yml` se acessibilidade, boas práticas, SEO, contraste, alvo
de toque, erro de console, CLS ou peso regredirem. Sobe o site com os dados de
`manage.py semear_dados_demo` (um banco vazio daria uma Home sem projetos). Não é
check obrigatório: o Lighthouse varia em runner compartilhado.

**Por que este:** é o mesmo motor do PageSpeed Insights, mas rodando a cada PR,
então uma regressão aparece antes do merge e não depois do deploy.

**Estudar:** os limites em `.github/lighthouse/*.json` (`assertions`), a diferença
entre uma nota geral e uma asserção própria (`color-contrast`, `unsized-images`).

**Docs:** [github.com/GoogleChrome/lighthouse-ci](https://github.com/GoogleChrome/lighthouse-ci)

### ipython

Console Python interativo mais rico que o `python` padrão (autocomplete,
highlight de sintaxe, histórico persistente). Conveniência de
desenvolvimento via `uv run python manage.py shell` (o Django detecta e usa
o IPython se disponível).

**Docs:** [ipython.readthedocs.io](https://ipython.readthedocs.io/)

---

## Hospedagem

### gunicorn

Servidor WSGI de produção: recebe o HTTP da plataforma e repassa cada pedido ao
Django em processos separados (workers). Só é instalado com o extra `prod`
(`uv sync --no-dev --extra prod`).

**Por que este:** é o servidor WSGI mais usado com Django, sem configuração
própria além do `--bind`; o `runserver` não serve para produção.

**Estudar:** o modelo de workers (`--workers` ou a variável `WEB_CONCURRENCY`) e
por que eles exigem um cache compartilhado entre processos (o cache em arquivo do
rate limit, `CacheArquivoAtomico`); `--bind 0.0.0.0:${PORT}`; a diferença entre WSGI e ASGI.

**Docs:** [docs.gunicorn.org](https://docs.gunicorn.org/)

### Railway

Plataforma que hospeda a demo: constrói e publica o projeto a cada push na
`main`, monta um volume persistente para os dados graváveis e põe um proxy com
TLS na frente do gunicorn.

**Por que esta:** deploy por push, cobrança por uso, domínio próprio sem trocar de
plano e o Python da versão do `.python-version` (spec 006).

**Estudar:** volumes (só o caminho montado sobrevive ao deploy, por isso o
`DIRETORIO_DADOS`); o proxy que termina o TLS e manda o `X-Forwarded-Proto`
(`SECURE_PROXY_SSL_HEADER`); por que o `REMOTE_ADDR` vira o IP do proxy.

**Docs:** [docs.railway.com](https://docs.railway.com/)

### Railpack

O construtor padrão da Railway: detecta o Python pelo `.python-version` e o uv pelo
`uv.lock`, e monta a imagem. O `railpack.json` da raiz fixa o build
(`uv sync --locked --no-dev --extra prod` e `collectstatic`) e o start (`migrate`
e o gunicorn na porta `PORT`).

**Por que este:** a receita fica no repositório, com esquema validável, sem um
Dockerfile para manter (imagem base, instalação do uv, cache de camadas); em
outra plataforma, os mesmos comandos vão para o formato dela (spec 006, ADR-01).

**Estudar:** os steps do provider Python (o `commands` de um step substitui os do
provider, e `"..."` os estende); por que o `migrate` roda no start, e não no build
(o volume só existe no start, ADR-02); `--locked` contra `--frozen` no `uv sync`.

**Docs:** [railpack.com](https://railpack.com/)

---

## Peças menores

| Peça | Papel |
|---|---|
| `asgiref`, `sqlparse`, `tzdata` | Dependências transitivas do próprio Django, não importadas diretamente |
| `webencodings` | Dependência transitiva do `bleach` |
| Inter e JetBrains Mono (`static/fonts/`) | Fontes do texto e do código, hospedadas no projeto em arquivo variável (latin, `font-display: swap`) em vez do Google Fonts: sem requisição de terceiros (LGPD) e sem CSS externo bloqueando a primeira pintura (spec 004, ADR-05). Licença OFL ao lado dos arquivos |
| axe-core (só nas auditorias) | Verificador de acessibilidade rodado em navegador real numa auditoria de interface; não é dependência do projeto, e as regras que ele achou viraram testes em `app_portfolio/test_interface.py` |

---

## O que deliberadamente não está na stack

- **PostgreSQL** — SQLite é suficiente para um projeto de um único
  usuário/administrador, em desenvolvimento e na demo, com o arquivo num volume
  (spec 006); quem trocar o banco instala o driver (`psycopg`) junto da mudança
  no `DATABASES`.
- **Dockerfile e armazenamento de objetos (S3, R2)** — o `railpack.json` fixa o
  build sem imagem própria, e a mídia enviada pelo Admin fica no mesmo volume do
  banco (spec 006, ADR-01 e ADR-06).
- **Redis / cache distribuído** — o rate limit usa o `CacheArquivoAtomico` (subclasse do
  `FileBasedCache` com `add()` atômico), compartilhado entre workers sem infraestrutura extra;
  o `LocMemCache` foi descartado por ser por processo.
- **django-two-factor-auth / django-axes (2FA e brute-force no Admin)** —
  decisão explícita de escala não trazer aqui: um único administrador, risco aceito (ver
  `specs/003-configuracao-seguranca/design.md`, ADR-04).
- **DRF (Django REST Framework) ou qualquer API** — o projeto não expõe
  endpoints JSON além das respostas AJAX do próprio formulário de contato
  (`JsonResponse` direto na view, sem serializer).
- **Celery / fila assíncrona** — o envio de e-mail é síncrono, dentro do
  ciclo de request; o volume de mensagens de contato de um portfólio pessoal
  não justifica a complexidade operacional de um worker separado.
- **Node.js / bundler de front-end** — `static/js/main.js` é JavaScript
  vanilla servido diretamente pelo `whitenoise`; não há build step de
  front-end.
- **Google Fonts** — saiu na spec 004: as fontes ficam em `static/fonts/`.
- **Prettier no `styles.css` e no `main.js`** — os dois arquivos mantêm 4
  espaços e aspas simples; um formatador automático reescreveria o arquivo inteiro
  a cada edição (ver `specs/README.md`, notas de manutenção).
