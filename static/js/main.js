// ---------------------------------------------------------------------------
// Portfólio: JavaScript da home
// JavaScript puro, sem framework e sem build. Roda no fim do <body>; o
// ponto de entrada fica no fim do arquivo, depois de todas as funções.
// ---------------------------------------------------------------------------

// @ts-check

(function () {
    'use strict';

    // -----------------------------------------------------------------------
    // CONSTANTES E ELEMENTOS
    // -----------------------------------------------------------------------

    // Mesmo ponto de corte do CSS: abaixo dele o menu vira um painel lateral
    // (@media (max-width: 768px) em styles.css).
    const MENU_DE_CELULAR = window.matchMedia('(max-width: 768px)');

    // "Reduzir movimento" do sistema (spec 004, RF-08). O CSS cobre as
    // animações; aqui só a rolagem feita por JavaScript.
    const MENOS_MOVIMENTO = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Tempo que o aviso de sucesso fica na tela, em ms. O de erro fica até
    // ser fechado: some sozinho em 5 s e o visitante perderia o que corrigir.
    const TEMPO_DO_AVISO = 6000;

    const header = document.getElementById('header');
    const navMenu = document.getElementById('nav-menu');
    const navToggle = document.getElementById('nav-toggle');
    const navLinks = document.querySelectorAll('.nav__link');
    const backToTop = document.getElementById('back-to-top');
    const contactForm = document.getElementById('contact-form');
    const filterBtns = document.querySelectorAll('.filter-btn');
    const projectCards = document.querySelectorAll('.project-card');
    const projectsStatus = document.getElementById('projects-status');
    // Chips de habilidade com projeto (os sem projeto são <span>) e a linha de
    // estado do filtro por chip, com o "Limpar filtro" (spec 008, RF-13).
    const chips = document.querySelectorAll('button.chip');
    const linhaDeEstado = document.getElementById('projects-estado');
    const sections = document.querySelectorAll('section[id]');

    // Conteúdo que fica inerte enquanto o menu do celular está aberto, para o
    // Tab não sair do painel para a página que está atrás dele.
    const conteudoDeFundo = [
        document.getElementById('main-content'),
        document.querySelector('.footer'),
        backToTop,
    ].filter(Boolean);


    // -----------------------------------------------------------------------
    // ROLAGEM
    // O CSS já desliga o scroll-behavior suave com "reduzir movimento"; esta
    // função faz o mesmo para o window.scrollTo, que ignora o CSS quando
    // recebe o valor 'smooth' (RF-08).
    // -----------------------------------------------------------------------
    function comportamentoDeRolagem() {
        return MENOS_MOVIMENTO.matches ? 'auto' : 'smooth';
    }


    // -----------------------------------------------------------------------
    // MENU DO CELULAR
    // O painel fica fora da tela por transform, o que não o tira do Tab nem
    // do leitor de tela. Por isso ele é inerte enquanto fechado (RF-04);
    // no desktop o menu é a barra de sempre e nunca recebe inert. O mesmo
    // botão abre e fecha: o ícone segue o aria-expanded pelo CSS, e o nome
    // muda aqui (adendo, ADR-12).
    // -----------------------------------------------------------------------
    function menuEstaAberto() {
        return navMenu.classList.contains('show');
    }

    function sincronizarMenu() {
        const bloqueado = MENU_DE_CELULAR.matches && !menuEstaAberto();
        navMenu.inert = bloqueado;
    }

    function abrirMenu() {
        if (!navMenu) {
            return;
        }
        // O inert sai antes do foco: elemento inerte não aceita foco.
        navMenu.inert = false;
        navMenu.classList.add('show');
        navToggle.setAttribute('aria-expanded', 'true');
        navToggle.setAttribute('aria-label', 'Fechar menu');
        document.body.style.overflow = 'hidden';
        conteudoDeFundo.forEach((elemento) => {
            elemento.inert = true;
        });
        navLinks[0].focus({ preventScroll: true });
    }

    /**
     * Fecha o painel do celular.
     *
     * @param {{devolverFoco?: boolean}} [opcoes] - devolverFoco leva o foco de
     *   volta ao botão do menu (Esc e o X do botão). Clique em link ou fora
     *   do painel (no véu, inclusive) não devolve: a página navega ou o visitante foi para outro lugar.
     */
    function fecharMenu({ devolverFoco = false } = {}) {
        if (!navMenu) {
            return;
        }
        navMenu.classList.remove('show');
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.setAttribute('aria-label', 'Abrir menu');
        document.body.style.overflow = '';
        conteudoDeFundo.forEach((elemento) => {
            elemento.inert = false;
        });
        // O foco volta ao botão ANTES de o painel virar inert: um elemento
        // focado que fica inerte perde o foco para o <body>.
        if (devolverFoco) {
            navToggle.focus();
        }
        sincronizarMenu();
    }

    function iniciarMenu() {
        sincronizarMenu();
        MENU_DE_CELULAR.addEventListener('change', () => {
            // Ao passar para o desktop com o painel aberto, fecha sem mexer no foco.
            if (!MENU_DE_CELULAR.matches && menuEstaAberto()) {
                fecharMenu();
            }
            sincronizarMenu();
        });

        if (navToggle) {
            navToggle.addEventListener('click', () => {
                if (menuEstaAberto()) {
                    fecharMenu({ devolverFoco: true });
                } else {
                    abrirMenu();
                }
            });
        }
        navLinks.forEach((link) => {
            link.addEventListener('click', () => fecharMenu());
        });

        // Clique fora do painel (o véu fica fora dele) fecha sem roubar o foco
        document.addEventListener('click', (e) => {
            if (menuEstaAberto() && !navMenu.contains(e.target) && !navToggle.contains(e.target)) {
                fecharMenu();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && menuEstaAberto()) {
                fecharMenu({ devolverFoco: true });
            }
        });
    }


    // -----------------------------------------------------------------------
    // EFEITOS DO SCROLL
    // Cabeçalho com fundo mais forte, botão "voltar ao topo" e link ativo do
    // menu. O listener usa requestAnimationFrame para não rodar a cada pixel.
    // -----------------------------------------------------------------------
    function atualizarLinkAtivo() {
        const scrollY = window.scrollY;

        sections.forEach((section) => {
            const alturaDaSecao = section.offsetHeight;
            const topoDaSecao = section.offsetTop - 100;
            const idDaSecao = section.getAttribute('id');

            if (scrollY >= topoDaSecao && scrollY < topoDaSecao + alturaDaSecao) {
                navLinks.forEach((link) => {
                    link.classList.remove('active');
                    if (link.getAttribute('href') === `#${idDaSecao}`) {
                        link.classList.add('active');
                    }
                });
            }
        });
    }

    function tratarScroll() {
        const scrollY = window.scrollY;

        if (header) {
            header.classList.toggle('scrolled', scrollY > 50);
        }
        if (backToTop) {
            backToTop.classList.toggle('show', scrollY > 500);
        }
        atualizarLinkAtivo();
    }

    function iniciarScroll() {
        let aguardando = false;
        window.addEventListener('scroll', () => {
            if (!aguardando) {
                window.requestAnimationFrame(() => {
                    tratarScroll();
                    aguardando = false;
                });
                aguardando = true;
            }
        });
        tratarScroll();
    }


    // -----------------------------------------------------------------------
    // ÂNCORAS
    // Os links #seção rolam descontando a altura do cabeçalho fixo.
    // -----------------------------------------------------------------------
    function iniciarAncoras() {
        document.querySelectorAll('a[href^="#"]').forEach((ancora) => {
            ancora.addEventListener('click', function (e) {
                const href = this.getAttribute('href');
                if (!href || href === '#') {
                    return;
                }
                const alvo = document.querySelector(href);
                if (!alvo) {
                    return;
                }
                e.preventDefault();
                const alturaDoCabecalho = header ? header.offsetHeight : 0;
                window.scrollTo({
                    top: alvo.offsetTop - alturaDoCabecalho,
                    behavior: comportamentoDeRolagem(),
                });
            });
        });
    }


    // -----------------------------------------------------------------------
    // FILTROS DE PROJETO
    // Categoria (botões acima da grade) ou tecnologia (chips da seção
    // Habilidades), um de cada vez (spec 008, ADR-07). O botão de categoria
    // ativo ganha a classe .active (visual) e aria-pressed (leitor de tela); a
    // região #projects-status anuncia o filtro de categoria (spec 004, RF-13).
    // -----------------------------------------------------------------------

    /**
     * Mostra só os cartões que casam com o filtro.
     *
     * @param {{categoria?: string, tecnologia?: string|null}} [filtro] -
     *   categoria é o slug do data-category ou 'all'; tecnologia é um id do
     *   data-tecnologias, ou null para não filtrar por tecnologia.
     * @returns {number} Quantos cartões ficaram visíveis.
     */
    function filtrarProjetos({ categoria = 'all', tecnologia = null } = {}) {
        let visiveis = 0;

        projectCards.forEach((card) => {
            const daCategoria = categoria === 'all'
                || card.getAttribute('data-category') === categoria;
            const tecnologias = (card.getAttribute('data-tecnologias') || '').split(' ');
            const mostrar = daCategoria && (!tecnologia || tecnologias.includes(tecnologia));
            card.hidden = !mostrar;
            if (mostrar) {
                visiveis += 1;
                card.style.animation = 'fadeInUp 0.5s ease forwards';
            }
        });

        return visiveis;
    }

    function plural(quantidade) {
        return quantidade === 1 ? 'projeto' : 'projetos';
    }

    function anunciarCategoria(categoria, rotulo, visiveis) {
        if (!projectsStatus) {
            return;
        }
        projectsStatus.textContent = categoria === 'all'
            ? `Mostrando todos os ${visiveis} ${plural(visiveis)}.`
            : `Mostrando ${visiveis} ${plural(visiveis)} em ${rotulo}.`;
    }

    function marcarCategoria(botaoAtivo) {
        filterBtns.forEach((b) => {
            b.classList.remove('active');
            b.setAttribute('aria-pressed', 'false');
        });
        botaoAtivo.classList.add('active');
        botaoAtivo.setAttribute('aria-pressed', 'true');
    }

    function botaoTodos() {
        return document.querySelector('.filter-btn[data-filter="all"]');
    }

    // Tira o filtro por tecnologia: desmarca os chips e esconde a linha.
    function desmarcarChips() {
        chips.forEach((chip) => chip.setAttribute('aria-pressed', 'false'));
        if (linhaDeEstado) {
            linhaDeEstado.hidden = true;
        }
    }

    // Volta à lista inteira, com "Todos" marcado, e anuncia na região viva.
    function mostrarTodos() {
        desmarcarChips();
        const todos = botaoTodos();
        if (todos) {
            marcarCategoria(todos);
        }
        anunciarCategoria('all', '', filtrarProjetos());
    }

    function iniciarFiltros() {
        filterBtns.forEach((btn) => {
            btn.addEventListener('click', function () {
                // A categoria tira o filtro por tecnologia (ADR-07)
                desmarcarChips();
                marcarCategoria(this);
                const categoria = this.getAttribute('data-filter');
                const visiveis = filtrarProjetos({ categoria });
                anunciarCategoria(categoria, this.textContent.trim(), visiveis);
            });
        });
    }


    // -----------------------------------------------------------------------
    // CHIPS DE HABILIDADE
    // O chip filtra os projetos pela tecnologia, volta a categoria para
    // "Todos", rola até Projetos e põe o foco na linha de estado (spec 008,
    // RF-13 e ADR-08). Quem anuncia é a linha, ao receber o foco: a região
    // #projects-status fica vazia para o leitor de tela não ouvir a frase duas
    // vezes. O mesmo chip de novo, "Limpar filtro" ou uma categoria desfazem.
    // -----------------------------------------------------------------------
    function aplicarChip(chip) {
        chips.forEach((outro) => outro.setAttribute('aria-pressed', 'false'));
        chip.setAttribute('aria-pressed', 'true');

        const todos = botaoTodos();
        if (todos) {
            marcarCategoria(todos);
        }
        const visiveis = filtrarProjetos({ tecnologia: chip.getAttribute('data-tecnologia') });
        if (projectsStatus) {
            projectsStatus.textContent = '';
        }

        const secao = document.getElementById('projects');
        if (secao) {
            const alturaDoCabecalho = header ? header.offsetHeight : 0;
            window.scrollTo({
                top: secao.offsetTop - alturaDoCabecalho,
                behavior: comportamentoDeRolagem(),
            });
        }

        if (linhaDeEstado) {
            const nome = chip.getAttribute('data-nome');
            linhaDeEstado.querySelector('.projects__estado-texto').textContent =
                `Mostrando ${visiveis} ${plural(visiveis)} com ${nome}`;
            linhaDeEstado.hidden = false;
            // preventScroll: a rolagem acima já leva à seção, no ritmo que o
            // sistema pede; o foco não pode saltar na frente dela.
            linhaDeEstado.focus({ preventScroll: true });
        }
    }

    function iniciarChips() {
        chips.forEach((chip) => {
            chip.addEventListener('click', () => {
                if (chip.getAttribute('aria-pressed') === 'true') {
                    mostrarTodos();
                } else {
                    aplicarChip(chip);
                }
            });
        });

        const limpar = linhaDeEstado && linhaDeEstado.querySelector('.projects__limpar');
        if (limpar) {
            limpar.addEventListener('click', () => {
                mostrarTodos();
                // O botão some junto com a linha: o foco vai para o "Todos",
                // logo acima, em vez de cair no início da página.
                const todos = botaoTodos();
                if (todos) {
                    todos.focus();
                }
            });
        }
    }


    // -----------------------------------------------------------------------
    // REVELAR AO ROLAR
    // Cartões e blocos nascem com .reveal (invisíveis) e ganham .active ao
    // entrar na tela. Com "reduzir movimento", o CSS os deixa sempre visíveis.
    // -----------------------------------------------------------------------
    function iniciarRevelar() {
        const elementos = document.querySelectorAll('.project-card, .skills__category, .contact__card');

        const observador = new IntersectionObserver((entradas) => {
            entradas.forEach((entrada) => {
                if (entrada.isIntersecting) {
                    entrada.target.classList.add('reveal', 'active');
                    observador.unobserve(entrada.target);
                }
            });
        }, { threshold: 0.1 });

        elementos.forEach((el) => {
            el.classList.add('reveal');
            observador.observe(el);
        });
    }


    // -----------------------------------------------------------------------
    // AVISOS
    // Mostra o resultado do envio do formulário. Os avisos moram numa região
    // role="status" (o leitor de tela anuncia); o de erro leva role="alert" e
    // fica até ser fechado. O visual está em .notification, no styles.css (RF-03).
    // O aviso com link (o do modo demonstração, spec 005) também fica até ser
    // fechado: quem quer seguir o link precisa de tempo (ADR-05, WCAG 2.2.1).
    // A região mora no formulário, logo abaixo do botão de enviar (issue #123):
    // o home.html já a traz vazia, e a criação aqui é só a reserva.
    // -----------------------------------------------------------------------
    function obterContainerDeAvisos() {
        let container = document.querySelector('.notifications');
        if (!container) {
            container = document.createElement('div');
            container.className = 'notifications';
            container.setAttribute('role', 'status');
            contactForm.append(container);
        }
        return container;
    }

    function fecharNotificacao(aviso) {
        aviso.classList.add('notification--leaving');
        // 300 ms = duração de sumirAviso no CSS
        setTimeout(() => aviso.remove(), 300);
    }

    // link: {texto, url} opcional, vindo do JSON da view. O <a> é montado com
    // nós do DOM e textContent, nunca com innerHTML (spec 005, ADR-03).
    function mostrarNotificacao(mensagem, tipo = 'info', link = null) {
        const container = obterContainerDeAvisos();
        container.querySelectorAll('.notification').forEach((antigo) => antigo.remove());

        const aviso = document.createElement('div');
        aviso.className = `notification notification--${tipo}`;
        if (tipo === 'error') {
            aviso.setAttribute('role', 'alert');
        }

        const texto = document.createElement('span');
        texto.className = 'notification__message';
        texto.textContent = mensagem;

        if (link) {
            const ancora = document.createElement('a');
            ancora.className = 'notification__link';
            ancora.href = link.url;
            ancora.target = '_blank';
            ancora.rel = 'noopener';
            ancora.textContent = link.texto;
            texto.append(' ', ancora, '.');
        }

        const fechar = document.createElement('button');
        fechar.type = 'button';
        fechar.className = 'notification__close';
        fechar.setAttribute('aria-label', 'Fechar aviso');
        // O "×" é só visual: sem aria-hidden, o leitor de tela o lê no fim do
        // anúncio da região viva; o nome do botão vem do aria-label.
        const xis = document.createElement('span');
        xis.setAttribute('aria-hidden', 'true');
        xis.textContent = '×';
        fechar.append(xis);
        fechar.addEventListener('click', () => fecharNotificacao(aviso));

        aviso.append(texto, fechar);
        container.appendChild(aviso);
        // O aviso longo da demonstração passa de 200 px no celular e nasceria
        // abaixo da dobra; 'nearest' só rola o que falta para ele caber.
        aviso.scrollIntoView({ block: 'nearest', behavior: comportamentoDeRolagem() });

        if (tipo !== 'error' && !link) {
            setTimeout(() => {
                if (aviso.isConnected) {
                    fecharNotificacao(aviso);
                }
            }, TEMPO_DO_AVISO);
        }
    }


    // -----------------------------------------------------------------------
    // FORMULÁRIO DE CONTATO
    // Envia por fetch com o token CSRF. A view responde JSON com status e
    // message; todo status que não seja sucesso (400, 429, 500) vira aviso de
    // erro com a frase que o servidor mandou (RF-03). O status "demo" (modo
    // demonstração, spec 005) vira o aviso informativo, com o link que veio no
    // JSON, e limpa os campos como o sucesso.
    // -----------------------------------------------------------------------
    function iniciarFormulario() {
        if (!contactForm) {
            return;
        }

        contactForm.addEventListener('submit', function (e) {
            e.preventDefault();

            // O botão fica com aria-disabled durante o envio, nunca com
            // disabled: desabilitar o botão em foco joga o foco para o <body>,
            // e o leitor de tela perde o lugar. O envio repetido para aqui.
            const botaoEnviar = this.querySelector('button[type="submit"]');
            if (botaoEnviar.getAttribute('aria-disabled') === 'true') {
                return;
            }

            // 1. Validação básica no navegador, antes do fetch
            const obrigatorios = this.querySelectorAll('input[required], textarea[required]');
            const tudoPreenchido = [...obrigatorios].every((campo) => campo.value.trim());
            if (!tudoPreenchido) {
                mostrarNotificacao('Preencha todos os campos para enviar a mensagem.', 'error');
                return;
            }

            // 2. Envio
            const dadosDoFormulario = new FormData(this);
            const textoOriginal = botaoEnviar.innerHTML;

            botaoEnviar.setAttribute('aria-disabled', 'true');
            botaoEnviar.innerHTML = '<span>Enviando…</span>';

            fetch(this.action || window.location.href, {
                method: 'POST',
                body: dadosDoFormulario,
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRFToken': document.querySelector('[name=csrfmiddlewaretoken]').value,
                },
            })
                .then(async (resposta) => {
                    // Corpo que não é JSON (página de erro do servidor) vira null
                    const dados = await resposta.json().catch(() => null);
                    if (resposta.ok && dados && dados.status === 'success') {
                        mostrarNotificacao(dados.message, 'success');
                        contactForm.reset();
                    } else if (resposta.ok && dados && dados.status === 'demo') {
                        mostrarNotificacao(dados.message, 'info', dados.link);
                        contactForm.reset();
                    } else {
                        mostrarNotificacao(
                            (dados && dados.message) || 'Não foi possível enviar agora. Tente novamente em alguns minutos.',
                            'error',
                        );
                    }
                })
                .catch(() => {
                    mostrarNotificacao('Erro ao conectar com o servidor.', 'error');
                })
                .finally(() => {
                    botaoEnviar.removeAttribute('aria-disabled');
                    botaoEnviar.innerHTML = textoOriginal;
                });
        });
    }


    // -----------------------------------------------------------------------
    // PONTO DE ENTRADA ÚNICO
    // -----------------------------------------------------------------------
    function iniciar() {
        iniciarMenu();
        iniciarScroll();
        iniciarAncoras();
        iniciarFiltros();
        iniciarChips();
        iniciarRevelar();
        iniciarFormulario();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})();
