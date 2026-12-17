# Specs — Spec-Driven Development

Esta pasta contém as **especificações** do projeto no padrão *spec-driven
development*. Specs são Markdown puro, versionado no Git — **agnósticas de
ferramenta**: servem para você, para o CI e para qualquer IA.

## Por que specs

Escrever o **quê/porquê** (requirements) e o **como** (design) antes de codar
evita retrabalho e deixa decisões rastreáveis. Para o código que já existe,
specs por **engenharia reversa** documentam o sistema de forma viva e servem
de referência para os próximos projetos.

## Estrutura

```text
specs/
  README.md                      # este arquivo (metodologia + índice)
  NNN-nome-da-feature/
    requirements.md              # o quê e por quê + critérios de aceite (Given/When/Then)
    design.md                    # arquitetura, modelo de dados, decisões (ADRs), trade-offs
    tasks.md                     # quebra executável, rastreada aos requisitos
```

### Convenções

- **Pasta por feature**, prefixada por número sequencial: `001-vitrine-portfolio`, `002-formulario-contato`…
- **Nome** em kebab-case, curto e estável.
- **Frontmatter** em cada documento:
  ```yaml
  ---
  feature: <título legível>
  status: rascunho | aprovado | em andamento | concluído
  date: AAAA-MM-DD
  related: [outras specs]      # opcional
  origin: concepção | engenharia reversa   # o detalhe da origem vai na prosa
  ---
  ```
- **Critérios de aceite** em **Given/When/Then** (BDD) — testáveis.
- **Decisões técnicas** no `design.md` como mini-ADRs: *Decisão · Alternativas ·
  Porquê · Trade-off*.
- **Rastreabilidade**: cada tarefa em `tasks.md` referencia o(s) requisito(s)
  que satisfaz (`— RF-05`).

## Workflow (4 fases com portões de aprovação)

```text
requirements.md  ──(aprovação)──▶  design.md  ──(aprovação)──▶  tasks.md  ──(aprovação)──▶  implementação
```

Não se avança de fase sem o "ok" humano — esse é o fluxo para **features
novas**. As specs 000 a 003 foram reconstruídas por **engenharia reversa** de
um projeto já funcionando (exceção ao fluxo normal), então já
nascem com `status: concluído` e `tasks.md` inteiramente `[x]`. A 004 nasceu de
uma auditoria de interface e foi escrita junto da correção, por decisão do
mantenedor de aplicar todas as correções de uma vez, sem as pausas de aprovação
entre as fases.

## Como usar

Os documentos são só Markdown: guiam qualquer dev ou IA, com ou sem ferramenta.
Cada fase termina num portão de aprovação antes de a próxima começar.

## Índice de specs

| # | Spec | Status | Descrição |
|---|---|---|---|
| 000 | [fundacao](000-fundacao/) | concluído | Esqueleto do repositório: ambiente e lock, portão de qualidade, CI, cadeia de suprimentos, proteção da `main`, comunidade e documentação |
| 001 | [vitrine-portfolio](001-vitrine-portfolio/) | concluído | Perfil, projetos, tecnologias, habilidades e estatísticas na home |
| 002 | [formulario-contato](002-formulario-contato/) | concluído | Honeypot, rate limit, sanitização XSS e notificação por e-mail |
| 003 | [configuracao-seguranca](003-configuracao-seguranca/) | concluído | Settings, CSP, admin ofuscado, hardening de produção e CI de segurança; adendo: CSP sem estilo inline |
| 004 | [correcoes-de-interface](004-correcoes-de-interface/) | concluído | Correções da auditoria de interface: hero no celular, formulário com retorno, menu, contraste, avisos, fontes locais, páginas de erro e imagens novas; adendo: menu do celular com redes e currículo |
| 005 | [modo-demonstracao](005-modo-demonstracao/) | concluído | Modo demonstração do formulário de contato (valida sem gravar nem enviar, com aviso e link para o código) e e-mail no terminal em desenvolvimento |
| 006 | [hospedagem](006-hospedagem/) | concluído | Demo na Railway: receita de build, HTTPS atrás do proxy, dados num volume, mídia servida em produção e erros no log |
| 007 | [descoberta](007-descoberta/) | concluído | Demo identificada como demonstração para buscadores e redes sociais: `URL_PUBLICA`, canonical, `og:*`, `twitter:card`, ícone de tela inicial, `robots.txt`, `sitemap.xml` e `security.txt` |
| 008 | [redesenho-da-home](008-redesenho-da-home/) | concluído | Home para quem avalia: hero com foto e disponibilidade, projetos logo depois, estudo de caso, habilidades provadas pelos projetos, rodapé lido do perfil e marca gerada das iniciais; adendos: hero com duas ações e foto maior no celular; telefone do perfil sem uso; vitrine completa e proporcional |

> A engenharia reversa das specs 001 a 003 foi feita na modernização de
> 2026-09-11, que também incluiu uma auditoria de segurança completa e a migração
> de `pip` para `uv`. A da 000, o esqueleto que sustenta todas, é de 2026-12-17.

## Notas de manutenção (gotchas)

Configurações sutis em que uma alteração "inofensiva" pode reintroduzir um
problema já corrigido. Leia antes de mexer nos arquivos citados.

- **CSP e scripts/estilos inline** (spec [003](003-configuracao-seguranca/)):
  o `script-src` e o `style-src` do `CONTENT_SECURITY_POLICY` em `portfolio/settings.py` **não** têm
  `'unsafe-inline'` — removido de propósito porque nenhum template usa `<script>`,
  `<style>` nem atributo `style=`. Adicionar um deles em qualquer template quebra
  silenciosamente (o navegador só bloqueia no console, o servidor não acusa erro);
  o `app_portfolio/test_estilo_inline.py` acusa o estilo inline antes. Estilo vai
  numa classe do `styles.css` (como o honeypot, ADR-05 da spec 003); se precisar
  de script inline, use nonce em vez de reintroduzir `'unsafe-inline'`.
- **`disable_real_email` em `app_portfolio/tests.py`** (spec
  [002](002-formulario-contato/)): é `autouse=True` de propósito. Removê-la
  (ou criar um novo teste em outro módulo sem essa fixture) faz o teste tentar
  uma conexão SMTP real contra o Gmail configurado em `settings.py` — lento,
  dependente de rede, e capaz de enviar e-mail de verdade se o `.env` local
  tiver credenciais reais.
- **`mensagem` com `MaxLengthValidator(5000)`** (spec
  [002](002-formulario-contato/)): o limite é aplicado só via `full_clean()`
  do `ModelForm`. Criar um `MensagemContato` diretamente por código
  (`.objects.create(...)`, como em fixtures de teste) **não** aciona o
  validador — é esperado, não um bug a corrigir.
- **`styles.css` e `main.js` sem Prettier** (spec [004](004-correcoes-de-interface/)):
  os dois arquivos usam 4 espaços e aspas simples. Rodar o Prettier (ou deixar o
  editor formatar ao salvar) reescreve o arquivo inteiro e apaga o diff real da
  mudança. Edite só o trecho.
- **Menu do celular: o corte de 768 px vale nos dois lados** (spec
  [004](004-correcoes-de-interface/), ADR-02): `MENU_DE_CELULAR` no `main.js` e o
  `@media (max-width: 768px)` do painel em `styles.css` precisam do mesmo valor.
  Com valores diferentes, o painel fica `inert` num tamanho em que o CSS o mostra,
  ou o contrário. O foco volta ao hambúrguer **antes** de o painel virar `inert`
  (elemento focado que fica inerte perde o foco); o `test_interface.py` guarda a
  ordem.
- **`test_interface.py` lê o CSS e o JavaScript como texto** (spec
  [004](004-correcoes-de-interface/)): o bloco `prefers-reduced-motion` tem de ser
  o último do `styles.css` (vence o hover e as animações de cima) e as regras são
  achadas pelo texto exato do seletor. Ao reordenar ou renomear no CSS, ajuste o
  teste junto; o teste que falha diz qual regra sumiu.
- **Dado opcional nunca vai sem `{% if %}`** (spec [004](004-correcoes-de-interface/),
  RF-01 e RF-10): `{{ perfil.curriculo.url }}` levanta `ValueError` sem arquivo e
  derruba a home com erro 500; `{{ projeto.link_github }}` vazio vira `href="None"`.
  Campo com `blank=True` pede a guarda no template e um teste com o campo vazio.
- **Marca gerada das iniciais** (spec [008](008-redesenho-da-home/), ADR-09): o
  `app_portfolio/marca.py` desenha o ícone de tela inicial com a
  `static/fonts/inter-latin-variavel.woff2`; renomear ou trocar essa fonte quebra a
  rota `/apple-touch-icon.png`. O `?v=` com as iniciais no `<head>` é o que faz o
  navegador buscar o ícone novo quando o nome muda (o cache é de um dia), e os
  arquivos `favicon.webp` e `apple-touch-icon.png` de `static/icons/` seguem como
  reserva sem perfil: não os apague.
- **Hero sem altura de tela** (spec [008](008-redesenho-da-home/), ADR-10): o
  `.hero` não tem `min-height` de `100vh`/`100svh`; com ele, o topo de Projetos sai
  da primeira tela do desktop. A spec 004, RF-15, vale só para o painel do menu.
