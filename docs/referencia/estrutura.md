# Estrutura do projeto

Mapa: procura onde fica um arquivo ou o que ele faz? Esta é a árvore comentada do repositório. O
[CLAUDE.md](../../CLAUDE.md) guarda só as pastas e o que ler antes de mexer em cada parte.

## A árvore

```
portfolio/           # Configuração do projeto Django (settings, urls raiz, wsgi/asgi)
app_portfolio/        # A única aplicação
  apps.py              # AppConfig da aplicação
  models.py           # Todos os modelos de dados
  views.py             # home (GET da vitrine, habilidades agrupadas por nível + POST do contato) e servir_midia (/media/ com e sem DEBUG)
  forms.py             # MensagemContatoForm (ModelForm)
  admin.py             # Admin customizado para cada modelo
  utils.py             # converter_para_webp() — conversor universal de imagem
  middleware.py        # PermissionsPolicyMiddleware: cabeçalho Permissions-Policy (o Django não tem configuração para ele)
  cache.py             # CacheArquivoAtomico: FileBasedCache com add() atômico (trava de arquivo), usado pelo rate limit
  urls.py              # URLs da aplicação: a home, robots.txt, sitemap.xml, .well-known/security.txt, favicon.svg e apple-touch-icon.png
  marca.py             # Marca gerada das iniciais do Perfil: monograma, favicon SVG e ícone de tela inicial PNG (spec 008)
  descoberta.py        # Metadados do <head> (montar_metadados) e as views de robots.txt, sitemap.xml e security.txt (spec 007)
  tests.py             # Suíte de testes (pytest): modelos, view e segurança do contato, ver "Onde ficam os testes" abaixo
  test_conversao_webp.py # A conversão para WebP fecha o arquivo da imagem já gravada
  test_interface.py    # Testes das correções da auditoria de interface (spec 004): HTML, view, páginas de erro, CSS e JS lidos como texto
  test_semear_dados_demo.py # Testes do comando de demonstração e do Lighthouse CI
  test_descoberta.py   # URL_PUBLICA, metadados do <head>, imagens do cartão e os arquivos de descoberta, inclusive o prazo do Expires
  test_redesenho.py    # Redesenho da home (spec 008): hero, ordem, cartão, chips, rodapé, marca e a migração de ida e volta
  test_readme_en.py    # Compara o README.en.md com o README.md (títulos, tabela, selos, blocos, links)
  test_comentarios_templates.py # Guarda a regra dos comentários dos templates ({# #}, nunca <!-- -->)
  test_estilo_inline.py # Barra style= e <style> nos templates (a CSP não aceita estilo inline) e confere o honeypot escondido pela classe
  test_impessoalidade.py # Falha com o nome do mantenedor em arquivo versionado, skill pessoal no CLAUDE.md, em .claude/ ou nas specs, caminho da máquina dele ou link de sessão do Claude
  test_auditoria_severidade.py # O filtro de scripts/auditoria_severidade.py, com o OSV trocado por um falso
  test_workflows.py    # Os dois workflows que auditam o lock passam o relatório pelo filtro de severidade
  conftest.py          # Fixtures de toda a suíte: STATIC_ROOT numa pasta vazia (com avisos virando falha, o WhiteNoise derrubaria cada pedido)
  management/commands/semear_dados_demo.py # Dados fictícios (Lighthouse CI e dev)
  migrations/
scripts/              # auditoria_severidade.py: reprova o pip-audit só em severidade alta, crítica ou desconhecida (só biblioteca-padrão)
templates/            # Templates HTML na raiz do projeto (não dentro de app_portfolio)
  base.html
  home.html            # Única página: Hero, Sobre, Projetos, Habilidades, Contato
  erro.html            # Base independente das páginas de erro (não herda o base.html)
  400.html             # Pedido inválido, ex.: Host fora do ALLOWED_HOSTS (estende erro.html)
  403.html             # Ação não permitida (estende erro.html)
  403_csrf.html        # Falha de CSRF: o Django procura este nome, não o 403.html (estende erro.html)
  404.html             # Página não encontrada (estende erro.html)
  500.html             # Erro do servidor, sem banco e sem contexto (estende erro.html)
static/
  css/styles.css       # Folha única (4 espaços, aspas simples): tokens, seções, avisos, erro, toque, movimento reduzido
  css/fontes.css       # @font-face de Inter e JetBrains Mono (hospedadas em static/fonts/)
  fonts/               # woff2 variáveis (latin) + licenças OFL
  js/main.js           # JavaScript vanilla (menu mobile com inert, filtros, avisos, formulário AJAX)
  icons/                # SVGs de UI, social/ só com GitHub e LinkedIn; default_perfil/default_projeto.webp, favicon.webp e apple-touch-icon.png (reservas sem perfil)
  img/portfolio-django-divulgacao.jpg # Cartão da demo nas redes sociais e social preview do repositório (1280×640; o envio ao GitHub é manual, em Settings)
manage.py              # Comandos do Django (runserver, migrate, semear_dados_demo)
railpack.json          # Receita de build e start da Railway (uv sync --locked, collectstatic; migrate && gunicorn)
pyproject.toml         # Gerenciado com uv. [project]=runtime, [dependency-groups].dev, [project.optional-dependencies].prod + config das ferramentas (ruff, mypy, pytest)
uv.lock                # Lock único gerado por `uv lock` — todo o grafo pinado (NUNCA editar à mão)
.python-version        # Fixa o Python 3.12 (o piso) no desenvolvimento
.venv/                 # Ambiente virtual gerenciado pelo uv (gitignored; criado por `uv sync`)
.env.example           # Template documentado de variáveis de ambiente (commitado no repo)
django_cache/          # Cache em arquivo do rate limit (gitignored)
media/                 # Uploads do Admin (gitignored)
assets/                # Imagens dos READMEs: a capa, o ícone do título e a animação do filtro de habilidades, com a tela parada (pt e en)
README.en.md           # README em inglês (repo público é bilíngue): mesmas seções do README.md, na mesma ordem
CONTRIBUTING.md        # Guia de contribuição
SECURITY.md            # Política de segurança: relato privado pelos avisos do GitHub, prazos e escopo
CODE_OF_CONDUCT.md     # Contributor Covenant 3.0 (original em inglês); denúncia pelo relato privado do GitHub
LICENSE                # MIT
.gitignore             # Fora do Git: .env, banco, mídia, caches e saídas de ferramenta
.gitattributes         # LF em todo arquivo de texto; sem isso, o hook de pre-commit não roda no Windows
.git-blame-ignore-revs # Commits só de formatação, que o `git blame` pula
.githooks/pre-commit   # O portão de qualidade antes de cada commit, só verificando
.github/                # Serviços do GitHub (commitado)
  workflows/ci.yml       # CI: job "qualidade" (ruff check/ruff format/mypy/pytest) + job "seguranca" (pip-audit + check --deploy); em push na main e em PR
  workflows/pip-audit.yml # pip-audit semanal sobre o uv.lock (segunda 09:00 de São Paulo e à mão)
  workflows/codeql.yml   # CodeQL (code scanning) de Python: PR, main e semanal
  workflows/lighthouse.yml # Lighthouse CI
  lighthouse/            # Limites por perfil (mobile.json e desktop.json) e resumo.py, que escreve a tabela no resumo do run
  dependabot.yml         # PRs de atualização de dependências aos domingos, agrupados por ecossistema (uv + github-actions)
  ISSUE_TEMPLATE/        # Formulário de dúvida, erro ou sugestão (+ config.yml sem issue em branco e com o atalho para o aviso privado de segurança)
  pull_request_template.md  # Corpo padrão do PR: o quê/por quê e "Closes #N"
specs/                  # Especificações (spec-driven development); ver specs/README.md
  README.md              # Metodologia, convenções e índice das specs
  NNN-feature/            # requirements.md + design.md + tasks.md por feature
docs/
  stack.md                # Mapa de cada tecnologia da stack: o que faz, por que foi escolhida, o que estudar
  referencia/             # Detalhes que não cabem aqui (arquitetura, configurações, quarentena do uv, cache, CI, interface)
```

## Onde ficam os testes

Os testes ficam em arquivos ao lado do código, não numa pasta `tests/` (uma
única view e um punhado de models não justificam a divisão por módulo); o que
cada arquivo cobre está na árvore acima. O `test_interface.py`
tem fixtures de isolamento próprias e um override no mypy.

## Configuração das ferramentas

Toda a configuração das ferramentas de qualidade é centralizada no
`pyproject.toml` (PEP 518): `ruff` (lint, isort e formato), `pytest`,
`coverage` e `mypy` (modo strict, com `django-stubs`). A suíte de testes
relaxa `disallow_untyped_defs`/`disallow_incomplete_defs` porque usa fixtures
do `pytest-django` (`client`, `settings`) injetadas por parâmetro, sem tipo
prático a anotar sem importar internals do pytest.
