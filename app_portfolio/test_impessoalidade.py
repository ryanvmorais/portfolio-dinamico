"""
Testes de impessoalidade: o que é versionado fala com quem clonou o repositório.

Tudo o que mora no repositório é escrito para quem o lê, e não para o mantenedor: o nome
dele não aparece em prosa, comentário ou nome de arquivo; o ``CLAUDE.md``, a pasta
``.claude/`` e as specs descrevem o projeto sem apontar para skills pessoais, que quem
clona não tem; e nenhum arquivo cita pasta da máquina do mantenedor, link de sessão do
Claude nem nota da memória do Claude, que só abrem para ele. Os testes varrem os
arquivos versionados e apontam o arquivo e a linha de cada violação.

Estratégia de isolamento: só a lista de arquivos do ``git ls-files`` e o texto deles são
lidos, nada é mockado. Os testes de varredura são pulados só sem a pasta ``.git``
(uma cópia exportada); dentro de um clone, o ``git`` que falha derruba o teste,
porque a lista vazia passaria sem ler nada. Os padrões são conferidos contra casos
escritos aqui: um padrão que nunca casa também acharia zero violações.
"""

import re
import subprocess
from pathlib import Path

import pytest

# ---------------------------------------------------------------------------
# Constantes
# ---------------------------------------------------------------------------

# A raiz do repositório, um nível acima da pasta do app.
_RAIZ = Path(__file__).resolve().parents[1]

# Arquivos em que o nome do mantenedor é legítimo: a licença (autoria) e este teste, que
# precisa citá-lo para procurá-lo.
_EXCECOES_NOME = frozenset({"LICENSE", "app_portfolio/test_impessoalidade.py"})

# O nome como palavra inteira, com maiúscula: as URLs do perfil (``ryanvmorais``) e o
# domínio de contato (``ryanmorais.com.br``) ficam de fora de propósito, por serem
# metadado público.
_NOME = re.compile(r"\bRyan\b")

# Skill pessoal citada como comando (``/idioma``, ``/spec``...). O lookbehind descarta
# caminhos como ``docs/stack.md``, onde a barra vem colada a outra palavra. As famílias
# ``auditoria-``, ``atualizar-`` e ``enxugar-`` vão por padrão, para cobrir as skills
# novas delas.
_SKILL_PESSOAL = re.compile(
    r"(?<![\w./-])/(idioma|spec|estilo-arquivos|fechar-sessao|revisar-dependabot"
    r"|nova-interface|stack|novo-projeto|preparar-release|qualidade-python|qualidade"
    r"|limpar-branches|retrospectiva|auditoria-[a-z]+|atualizar-[a-z]+"
    r"|enxugar-[a-z]+)\b"
)

# Onde a citação de skill pessoal confunde quem contribui: as instruções ao Claude e as
# specs, que descrevem o procedimento.
_PREFIXOS_SEM_SKILL = (".claude/", "specs/")

# O que só existe na máquina do mantenedor: a pasta de usuário dele (no Windows ou no
# Linux), a pasta de configuração do Claude, a pasta de documentos pessoais e as regras
# globais dele. ``C:\Users\voce`` e ``/home/app`` de exemplo não casam.
_CAMINHO_DA_MAQUINA = re.compile(
    r"CLAUDE\.md global|regra global|~[/\\]\.claude\b|[A-Za-z]:[/\\]+Users[/\\]+ryanv\b"
    r"|/home/ryan[a-z]*\b|orientacoes-pessoais",
    re.IGNORECASE,
)

# Link de Artifact do Claude: rastro de uma sessão, que só abre na conta do mantenedor.
# O ``claude.ai/code`` do cabeçalho do ``CLAUDE.md`` é o produto e não casa.
_LINK_DE_ARTIFACT = re.compile(r"claude\.ai/(code/)?artifacts?/", re.IGNORECASE)

# Nota da memória do Claude: wikilink com hífen ou o caminho ``memory/<nome>``. O
# ``[[package]]`` do ``uv.lock`` não tem hífen, e o ``in-memory/`` tem hífen antes da
# palavra: nenhum dos dois casa.
_LINK_DA_MEMORIA = re.compile(
    r"\[\[[a-z0-9]+(?:-[a-z0-9]+)+\]\]|(?<![\w/-])memory/[a-z0-9]+(?:-[a-z0-9]+)+"
)

# Este teste precisa citar os padrões para procurá-los.
_EXCECOES_MAQUINA = frozenset({"app_portfolio/test_impessoalidade.py"})


# ---------------------------------------------------------------------------
# Auxiliares
# ---------------------------------------------------------------------------


def _arquivos_versionados() -> list[str]:
    """
    Lista os arquivos versionados pelo git.

    Returns:
        list[str]: Os caminhos relativos à raiz, com barras ``/``.

    Raises:
        subprocess.CalledProcessError: Se o ``git ls-files`` falhar.
    """
    saida = subprocess.run(
        ["git", "ls-files", "-z"],
        cwd=_RAIZ,
        capture_output=True,
        check=True,
    ).stdout
    return [c for c in saida.decode("utf-8").split("\0") if c]


def _linhas(caminho: str) -> list[str]:
    """
    Lê as linhas de texto de um arquivo versionado.

    Args:
        caminho (str): O caminho relativo à raiz.

    Returns:
        list[str]: As linhas do arquivo; vazia se ele for binário (imagem, fonte) ou
            tiver sido apagado e ainda não removido do índice.
    """
    try:
        return (_RAIZ / caminho).read_text(encoding="utf-8").splitlines()
    except (OSError, UnicodeDecodeError):
        return []


def _violacoes(
    caminhos: list[str], padrao: re.Pattern[str], excecoes: frozenset[str]
) -> list[str]:
    """
    Procura um padrão nas linhas de uma lista de arquivos.

    Args:
        caminhos (list[str]): Os arquivos a varrer.
        padrao (re.Pattern[str]): O que não pode aparecer.
        excecoes (frozenset[str]): Arquivos que o padrão pode citar.

    Returns:
        list[str]: Uma entrada ``arquivo:linha: trecho`` por ocorrência.
    """
    achadas: list[str] = []
    for caminho in caminhos:
        if caminho in excecoes:
            continue
        for numero, linha in enumerate(_linhas(caminho), start=1):
            if padrao.search(linha):
                achadas.append(f"{caminho}:{numero}: {linha.strip()[:100]}")
    return achadas


# ---------------------------------------------------------------------------
# Testes
# ---------------------------------------------------------------------------


@pytest.fixture(scope="module")
def versionados() -> list[str]:
    """Os arquivos do git; pula o teste só numa cópia sem a pasta ``.git``."""
    if not (_RAIZ / ".git").exists():
        pytest.skip("a raiz não é um clone git (sem a pasta .git)")
    arquivos = _arquivos_versionados()
    assert arquivos, "o git ls-files não listou nenhum arquivo"
    return arquivos


# Cada caso é escrito aqui, na ordem e na grafia do padrão: importar a lista do padrão
# tiraria a palavra do padrão e do teste juntos.
@pytest.mark.parametrize(
    ("linha", "casa"),
    [
        ("Feito por Ryan Morais.", True),
        ("Revisado pelo Ryan.", True),
        ("https://github.com/ryanvmorais/portfolio-dinamico", False),
        ("contato@ryanmorais.com.br", False),
        ("Ryanzinho", False),
    ],
)
def test_padrao_do_nome(linha: str, casa: bool) -> None:
    """O nome casa como palavra inteira; o perfil e o domínio ficam de fora."""
    assert bool(_NOME.search(linha)) is casa


@pytest.mark.parametrize(
    "comando",
    [
        "/idioma",
        "/spec",
        "/estilo-arquivos",
        "/fechar-sessao",
        "/atualizar-docs",
        "/atualizar-dependencias",
        "/revisar-dependabot",
        "/nova-interface",
        "/stack",
        "/novo-projeto",
        "/preparar-release",
        "/atualizar-ferramentas",
        "/qualidade",
        "/qualidade-python",
        "/limpar-branches",
        "/enxugar-memoria",
        "/enxugar-skill",
        "/retrospectiva",
        "/auditoria-testes",
        "/auditoria-impessoalidade",
        "/atualizar-qualquer-coisa",
    ],
)
def test_padrao_acusa_cada_skill_pessoal(comando: str) -> None:
    """Cada skill da lista é acusada quando citada como comando no meio de uma frase."""
    assert _SKILL_PESSOAL.search(f"Rode {comando} antes do commit.")


@pytest.mark.parametrize(
    "linha",
    [
        "O mapa fica em docs/stack.md.",
        "As specs ficam em /specs/.",
        "Veja https://exemplo.com/spec para o formato.",
        "Rode /auditoria antes.",
        "Rode /atualizar antes.",
        "Rode /qualidades antes.",
    ],
)
def test_padrao_deixa_passar_o_que_nao_e_comando(linha: str) -> None:
    """Caminho com a barra colada, palavra mais longa e família sem o tema não casam."""
    assert not _SKILL_PESSOAL.search(linha)


@pytest.mark.parametrize(
    "linha",
    [
        "Veja a CLAUDE.md global.",
        "Segue a regra global de testes.",
        "Em ~/.claude/skills/spec.",
        "Em ~\\.claude\\settings.json.",
        "Em C:\\Users\\ryanv\\Documents.",
        "Em c:/Users/ryanv/Documents.",
        "Em /home/ryan/projetos.",
        "Em /home/ryanv/projetos.",
        "Em orientacoes-pessoais/portfolio-dinamico.",
    ],
)
def test_padrao_acusa_caminho_da_maquina(linha: str) -> None:
    """Cada caminho que só existe na máquina do mantenedor é acusado."""
    assert _CAMINHO_DA_MAQUINA.search(linha)


@pytest.mark.parametrize(
    "linha",
    [
        "Em C:\\Users\\voce\\projeto.",
        "Em /home/app/projeto.",
        "Em ~/claude/notas.",
        "Orientações pessoais ficam fora do repositório.",
        "A regra de testes vale para todos.",
    ],
)
def test_padrao_deixa_passar_caminho_de_exemplo(linha: str) -> None:
    """Pasta de usuário de exemplo e palavras parecidas não casam."""
    assert not _CAMINHO_DA_MAQUINA.search(linha)


@pytest.mark.parametrize(
    ("linha", "casa"),
    [
        ("https://claude.ai/artifact/abc123", True),
        ("https://claude.ai/code/artifacts/abc123", True),
        ("Claude Code (claude.ai/code) lê este arquivo.", False),
        ("Um Artifact mostra a página.", False),
    ],
)
def test_padrao_do_link_de_artifact(linha: str, casa: bool) -> None:
    """Só o link de Artifact casa; o produto e a palavra solta ficam de fora."""
    assert bool(_LINK_DE_ARTIFACT.search(linha)) is casa


@pytest.mark.parametrize(
    ("linha", "casa"),
    [
        ("veja [[portfolio-decisoes]]", True),
        ("em memory/lacunas-conhecidas.md", True),
        ("o bloco [[package]] do uv.lock", False),
        ("um cache in-memory/rapido-demais", False),
        ("memory/notas", False),
    ],
)
def test_padrao_do_link_da_memoria(linha: str, casa: bool) -> None:
    """O wikilink e o caminho da nota casam; o bloco do TOML e o ``in-memory/``, não."""
    assert bool(_LINK_DA_MEMORIA.search(linha)) is casa


def test_nome_do_mantenedor_fora_dos_arquivos(versionados: list[str]) -> None:
    """Nenhum arquivo versionado cita o nome do mantenedor, salvo a licença."""
    achadas = _violacoes(versionados, _NOME, _EXCECOES_NOME)
    assert not achadas, "Nome do mantenedor em arquivo versionado:\n" + "\n".join(
        achadas
    )


def test_claude_md_e_specs_sem_skill_pessoal(versionados: list[str]) -> None:
    """O ``CLAUDE.md``, a pasta ``.claude/`` e as specs não apontam para skills pessoais."""
    alvos = [
        c for c in versionados if c == "CLAUDE.md" or c.startswith(_PREFIXOS_SEM_SKILL)
    ]
    # Controle positivo: sem as specs na lista, o teste passaria sem ler nenhuma.
    assert "CLAUDE.md" in alvos and any(c.startswith("specs/") for c in alvos)
    achadas = _violacoes(alvos, _SKILL_PESSOAL, frozenset())
    assert not achadas, "Skill pessoal citada para quem clonou:\n" + "\n".join(achadas)


def test_sem_caminho_da_maquina(versionados: list[str]) -> None:
    """Nenhum arquivo versionado cita pasta que só existe na máquina do mantenedor."""
    achadas = _violacoes(versionados, _CAMINHO_DA_MAQUINA, _EXCECOES_MAQUINA)
    assert not achadas, "Caminho da máquina do mantenedor:\n" + "\n".join(achadas)


def test_sem_link_de_artifact(versionados: list[str]) -> None:
    """Nenhum arquivo versionado traz link de Artifact, que só abre na conta dele."""
    achadas = _violacoes(versionados, _LINK_DE_ARTIFACT, _EXCECOES_MAQUINA)
    assert not achadas, "Link de Artifact do Claude:\n" + "\n".join(achadas)


def test_sem_link_da_memoria(versionados: list[str]) -> None:
    """Nenhum arquivo versionado aponta para a memória, que quem clonou não tem."""
    achadas = _violacoes(versionados, _LINK_DA_MEMORIA, _EXCECOES_MAQUINA)
    assert not achadas, "Link para a memória do Claude:\n" + "\n".join(achadas)
