<!DOCTYPE html>

<html lang="pt-BR">

<head>
    <meta charset="utf-8" />
    <meta content="width=device-width, initial-scale=1.0" name="viewport" />
    <title>KindCare Senior - Sistema de Gestão para Casas de Repouso</title>
    <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
    <link href="https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;600;700&amp;display=swap"
        rel="stylesheet" />
    <link
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=swap"
        rel="stylesheet" />
    <script id="tailwind-config">
        tailwind.config = {
            darkMode: "class",
            theme: {
                extend: {
                    "colors": {
                        "tertiary-fixed": "#ffddb8",
                        "outline": "#6d7a77",
                        "on-tertiary-fixed": "#2a1700",
                        "on-tertiary": "#ffffff",
                        "surface": "#f9f9f8",
                        "secondary-fixed": "#ffdadb",
                        "on-error-container": "#93000a",
                        "on-tertiary-container": "#fffbff",
                        "on-primary": "#ffffff",
                        "primary-container": "#008378",
                        "surface-container-lowest": "#ffffff",
                        "tertiary-fixed-dim": "#ffb95f",
                        "tertiary": "#825100",
                        "on-secondary-container": "#fffbff",
                        "on-error": "#ffffff",
                        "secondary": "#b90538",
                        "on-background": "#1a1c1c",
                        "on-secondary-fixed": "#40000d",
                        "error": "#ba1a1a",
                        "inverse-surface": "#2f3130",
                        "on-primary-fixed-variant": "#005049",
                        "primary-fixed-dim": "#6bd8cb",
                        "on-tertiary-fixed-variant": "#653e00",
                        "on-primary-fixed": "#00201d",
                        "primary": "#00685f",
                        "on-surface": "#1a1c1c",
                        "surface-container-high": "#e8e8e7",
                        "error-container": "#ffdad6",
                        "surface-container-low": "#f3f4f3",
                        "outline-variant": "#bcc9c6",
                        "secondary-fixed-dim": "#ffb2b7",
                        "surface-container": "#eeeeed",
                        "inverse-on-surface": "#f1f1f0",
                        "surface-variant": "#e2e2e2",
                        "on-secondary": "#ffffff",
                        "surface-dim": "#dadad9",
                        "tertiary-container": "#a36700",
                        "secondary-container": "#dc2c4f",
                        "on-surface-variant": "#3d4947",
                        "inverse-primary": "#6bd8cb",
                        "on-primary-container": "#f4fffc",
                        "primary-fixed": "#89f5e7",
                        "surface-container-highest": "#e2e2e2",
                        "surface-bright": "#f9f9f8",
                        "surface-tint": "#006a61",
                        "on-secondary-fixed-variant": "#92002a",
                        "background": "#f9f9f8"
                    },
                    "borderRadius": {
                        "DEFAULT": "0.25rem",
                        "sm": "0.25rem",
                        "md": "0.5rem",
                        "lg": "0.75rem",
                        "xl": "1rem",
                        "full": "9999px"
                    },
                    "spacing": {
                        "base": "8px",
                        "xs": "4px",
                        "sm": "8px",
                        "md": "16px",
                        "lg": "24px",
                        "xl": "32px",
                        "gutter": "24px",
                        "margin-mobile": "16px",
                        "margin-desktop": "40px"
                    },
                    "fontFamily": {
                        "headline": ["Nunito Sans"],
                        "display": ["Nunito Sans"],
                        "body": ["Nunito Sans"],
                        "label": ["Nunito Sans"]
                    },
                    "fontSize": {
                        "display-lg": ["40px", { lineHeight: "48px", letterSpacing: "-0.02em", fontWeight: "700" }],
                        "headline-lg": ["32px", { lineHeight: "40px", fontWeight: "700" }],
                        "headline-md": ["24px", { lineHeight: "32px", fontWeight: "600" }],
                        "body-lg": ["18px", { lineHeight: "28px", fontWeight: "400" }],
                        "body-md": ["16px", { lineHeight: "24px", fontWeight: "400" }],
                        "body-sm": ["14px", { lineHeight: "20px", fontWeight: "400" }],
                        "label-md": ["14px", { lineHeight: "20px", letterSpacing: "0.01em", fontWeight: "600" }],
                        "headline-lg-mobile": ["28px", { lineHeight: "36px", fontWeight: "700" }]
                    }
                }
            }
        }
    </script>
    <style>
        body {
            font-family: 'Nunito Sans', sans-serif;
        }

        .material-symbols-outlined {
            font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;
        }

        .fill-icon {
            font-variation-settings: 'FILL' 1;
        }
    </style>
</head>

<body
    class="bg-background text-on-background antialiased selection:bg-primary-container selection:text-on-primary-container">
    <!-- TopNavBar -->
    <nav class="bg-surface shadow-sm docked full-width top-0 sticky z-50">
        <div class="flex justify-between items-center w-full px-10 py-4 max-w-7xl mx-auto">
            <div class="flex items-center gap-2">
                <img alt="KindCare Senior Logo" class="h-8"
                    src="https://lh3.googleusercontent.com/aida/AEtjO1VwBFGKpF8DNjM2UWhzocyJzBPPt6Da3V2H9--Fthll-p91Mm3_BMtY-hHXn3KySJmMGV6bl2wrbWVzhOVr55AGZExeLY6fTIBk_722Etqt1wFCTFt2GuSayY0ZcCA0UasiW67E8M9vOnhuK3Nzt18jE80C6mYqYmD3c0hHPYqP4DWLm0W6SLSwx80DuXfd9hDeoYMekPP8t3VWzfO_0K_QALehFhPmYVQBBA0YDaLynBEam-NlvCBanR3f" />
                <span class="text-headline-md font-bold text-primary">KindCare Senior</span>
            </div>
            <div class="hidden md:flex gap-8">
                <a class="text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors px-3 py-2 rounded-md font-family-body text-body-md scale-95 duration-150 ease-in-out"
                    href="#">Funcionalidades</a>
                <a class="text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors px-3 py-2 rounded-md font-family-body text-body-md scale-95 duration-150 ease-in-out"
                    href="#">Sobre Nós</a>
                <a class="text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors px-3 py-2 rounded-md font-family-body text-body-md scale-95 duration-150 ease-in-out"
                    href="#">Preços</a>
            </div>
            <button
                class="bg-primary text-on-primary hover:bg-primary-container transition-colors px-6 py-2 rounded-md font-label-md hidden md:block">
                Acessar Sistema
            </button>
            <button class="md:hidden text-primary">
                <span class="material-symbols-outlined text-3xl">menu</span>
            </button>
        </div>
    </nav>
    <!-- Hero Section -->
    <section class="relative bg-surface-container-lowest overflow-hidden py-20 lg:py-32">
        <div class="absolute top-0 right-0 -mr-20 -mt-20 opacity-10 pointer-events-none">
            <img alt="Decorative circles" class="w-96 h-96 object-cover"
                src="https://lh3.googleusercontent.com/aida/AEtjO1VtUr0hWKM-Kob8Yahd735xBW25Phjnml6AwBEbfBXPzXv2l8upscUqUiiB2HbmnQ8uAKNu055mbtTb6KwOxM-y1qMuWUHlSH5WB9gJn2HxCjVXOFKcYwCcYCSmuOysHzLzTU_fNr_vMwf-0NDsicxotJouhfUi-N-gL_FfIbwOEIbbgcCKnQ6ApOz0kB-QOsdvD-K5uZc7vfkmuO3ZlY8AlPtL9aZ9WZwZT53IhxgXGmM0Px6bHgQJkpI0" />
        </div>
        <div class="max-w-7xl mx-auto px-10 relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div class="flex flex-col gap-6">
                <h1 class="text-headline-lg-mobile lg:text-display-lg text-on-surface">
                    Cuidado humano potencializado por <span class="text-primary">tecnologia inteligente</span>
                </h1>
                <p class="text-body-lg text-on-surface-variant max-w-lg">
                    Um sistema completo e acolhedor para a gestão de casas de repouso. Simplifique tarefas
                    administrativas, garanta a segurança dos residentes e foque no que realmente importa: o cuidado.
                </p>
                <div class="flex flex-wrap gap-4 mt-4">
                    <button
                        class="bg-primary text-on-primary hover:bg-primary-container px-8 py-3 rounded-md font-label-md transition-colors shadow-sm">
                        Começar Agora
                    </button>
                    <button
                        class="border-2 border-primary text-primary hover:bg-surface-container-low px-8 py-3 rounded-md font-label-md transition-colors">
                        Acessar Portal
                    </button>
                </div>
            </div>
            <div class="relative rounded-xl overflow-hidden shadow-lg border-t-8 border-primary bg-surface h-[400px]">
                <img class="w-full h-full object-cover"
                    data-alt="A brightly lit, modern tablet displaying a clean, teal-accented healthcare management dashboard. The interface shows soft rounded cards with resident profiles and daily schedules. The tablet is resting on a clean white desk next to a small potted plant, conveying a calm, organized, and professional atmosphere in a light-mode aesthetic."
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuBdS7GVkUhNFuYPLic0oA5YquzGKz-ZLmH04BXoD716M1GGzD14Kx9MVrNkpjoI1SX7RjFKJt2n-2PvQD6bv1ocwZbYIvNPgFUSXomdfGbwLvP3rHC8Dcxrs2Vzv9XMS-W2JcbzEQoZxs1bswr62lUMsxSFVJA-krEKqwsjI8F5_nvR2kVqb4n078IKV2IGVDdPyl6pMYRhvFRbL46xIIwq3dziXF4g5XwnKekF0vH-wdbbMwBRaeRJBw" />
            </div>
        </div>
    </section>
    <!-- Benefits Section (Bento Grid Style) -->
    <section class="bg-surface py-24">
        <div class="max-w-7xl mx-auto px-10">
            <div class="text-center mb-16">
                <h2 class="text-headline-lg text-on-surface mb-4">Tudo para um cuidado excepcional</h2>
                <p class="text-body-lg text-on-surface-variant max-w-2xl mx-auto">Nossas ferramentas foram desenhadas
                    com empatia para apoiar sua equipe em cada momento do dia.</p>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
                <!-- Card 1 -->
                <div
                    class="bg-surface-container-lowest p-8 rounded-lg shadow-sm border-t-4 border-primary hover:shadow-md transition-shadow relative overflow-hidden group">
                    <div
                        class="w-12 h-12 bg-primary-container/10 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                        <span class="material-symbols-outlined text-primary text-2xl fill-icon">monitor_heart</span>
                    </div>
                    <h3 class="text-headline-md text-on-surface mb-3">Gestão Clínica</h3>
                    <p class="text-body-md text-on-surface-variant">Controle preciso de medicamentos, evoluções diárias
                        e histórico de saúde integrado e fácil de acessar.</p>
                </div>
                <!-- Card 2 -->
                <div
                    class="bg-surface-container-lowest p-8 rounded-lg shadow-sm border-t-4 border-secondary hover:shadow-md transition-shadow relative overflow-hidden group">
                    <div
                        class="w-12 h-12 bg-secondary-container/10 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                        <span
                            class="material-symbols-outlined text-secondary text-2xl fill-icon">notifications_active</span>
                    </div>
                    <h3 class="text-headline-md text-on-surface mb-3">Segurança</h3>
                    <p class="text-body-md text-on-surface-variant">Botão de emergência instantâneo, alertas de rotina e
                        monitoramento em tempo real para tranquilidade total.</p>
                </div>
                <!-- Card 3 -->
                <div
                    class="bg-surface-container-lowest p-8 rounded-lg shadow-sm border-t-4 border-tertiary hover:shadow-md transition-shadow relative overflow-hidden group">
                    <div
                        class="w-12 h-12 bg-tertiary-container/10 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                        <span class="material-symbols-outlined text-tertiary text-2xl fill-icon">calendar_month</span>
                    </div>
                    <h3 class="text-headline-md text-on-surface mb-3">Organização</h3>
                    <p class="text-body-md text-on-surface-variant">Escalas inteligentes para a equipe, relatórios
                        gerenciais claros e gestão simplificada de tarefas diárias.</p>
                </div>
            </div>
        </div>
    </section>
    <!-- Call to Action Banner -->
    <section class="py-20 bg-surface">
        <div class="max-w-5xl mx-auto px-10">
            <div
                class="bg-primary-container rounded-xl p-10 md:p-16 flex flex-col md:flex-row items-center justify-between shadow-sm relative overflow-hidden">
                <div class="absolute -right-20 -bottom-20 opacity-20 pointer-events-none">
                    <span class="material-symbols-outlined text-[200px] text-on-primary-container">favorite</span>
                </div>
                <div class="relative z-10 md:max-w-xl text-center md:text-left mb-8 md:mb-0">
                    <h2 class="text-headline-lg text-on-primary-container mb-4">Pronto para transformar sua gestão?</h2>
                    <p class="text-body-lg text-on-primary-container/90">Faça login agora para acessar seu painel
                        administrativo e proporcionar o melhor cuidado aos seus residentes.</p>
                </div>
                <div class="relative z-10 shrink-0">
                    <button
                        class="bg-surface-container-lowest text-primary hover:bg-surface-container-low px-8 py-4 rounded-md font-label-md transition-colors shadow-sm flex items-center gap-2">
                        <span>Acessar Portal</span>
                        <span class="material-symbols-outlined text-sm">arrow_forward</span>
                    </button>
                </div>
            </div>
        </div>
    </section>
    <!-- Footer -->
    <footer class="bg-surface-container-highest w-full bottom-0">
        <div class="w-full px-10 py-12 flex flex-col md:flex-row justify-between items-center max-w-7xl mx-auto gap-6">
            <div class="flex items-center gap-2">
                <span class="text-headline-md font-bold text-primary">KindCare Senior</span>
            </div>
            <div class="flex flex-wrap justify-center gap-6">
                <a class="text-on-surface-variant hover:text-primary transition-colors font-family-body text-body-sm opacity-80 hover:opacity-100"
                    href="#">Privacidade</a>
                <a class="text-on-surface-variant hover:text-primary transition-colors font-family-body text-body-sm opacity-80 hover:opacity-100"
                    href="#">Termos de Uso</a>
                <a class="text-on-surface-variant hover:text-primary transition-colors font-family-body text-body-sm opacity-80 hover:opacity-100"
                    href="#">Contato</a>
                <a class="text-on-surface-variant hover:text-primary transition-colors font-family-body text-body-sm opacity-80 hover:opacity-100"
                    href="#">Trabalhe Conosco</a>
            </div>
            <div class="font-family-body text-body-sm text-on-surface-variant opacity-80 text-center md:text-right">
                © 2024 KindCare Senior. Todos os direitos reservados.
            </div>
        </div>
    </footer>
</body>

</html>
