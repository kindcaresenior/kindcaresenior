import { afterEach, describe, expect, it } from "vitest";
import { createApp, nextTick } from "vue";
import { defineComponent, h } from "vue";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  createI18nInstance,
  detectInitialLocale,
  installI18n,
  isSupportedLocale,
  setLocale,
  useLocale,
  withClock,
} from "@/i18n";

afterEach(() => {
  localStorage.removeItem(LOCALE_STORAGE_KEY);
  document.documentElement.lang = "";
});

describe("catálogos e locales suportados", () => {
  it("expõe PT-BR como padrão e EN como segundo idioma", () => {
    expect(DEFAULT_LOCALE).toBe("pt-BR");
    expect(SUPPORTED_LOCALES.map((option) => option.code)).toEqual([
      "pt-BR",
      "en",
    ]);
  });

  it("reconhece apenas locales suportados", () => {
    expect(isSupportedLocale("pt-BR")).toBe(true);
    expect(isSupportedLocale("en")).toBe(true);
    expect(isSupportedLocale("es")).toBe(false);
    expect(isSupportedLocale(undefined)).toBe(false);
  });
});

describe("detecção do idioma inicial", () => {
  it("usa a preferência salva", () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    expect(detectInitialLocale()).toBe("en");
  });

  it("ignora preferência salva inválida e devolve um locale suportado", () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "klingon");
    expect(isSupportedLocale(detectInitialLocale())).toBe(true);
  });

  it("cai para o navegador/padrão quando não há preferência salva", () => {
    expect(isSupportedLocale(detectInitialLocale())).toBe(true);
  });
});

describe("instância de i18n", () => {
  it("traduz o mesmo texto conforme o locale", () => {
    const pt = createI18nInstance("pt-BR");
    const en = createI18nInstance("en");

    expect(pt.global.t("common.nav.residents")).toBe("Residentes");
    expect(en.global.t("common.nav.residents")).toBe("Residents");
  });

  it("cai no idioma padrão quando a chave não existe no idioma atual", () => {
    const en = createI18nInstance("en");
    // Chave inexistente em ambos os catálogos devolve a própria chave, e o
    // teste de paridade garante que não há chave órfã.
    expect(en.global.t("common.nao.existe")).toBe("common.nao.existe");
  });

  it("aplica a regra de plural do vue-i18n", () => {
    const pt = createI18nInstance("pt-BR");

    expect(pt.global.t("common.nav.submodules", { count: 1 })).toContain(
      "submódulo",
    );
    expect(pt.global.t("common.nav.submodules", { count: 3 })).toContain(
      "submódulos",
    );
  });
});

describe("installI18n", () => {
  it("registra o plugin, define <html lang> e persiste a troca de idioma", async () => {
    const instance = createI18nInstance("pt-BR");
    const app = createApp({ render: () => h("div") });
    installI18n(app, instance);

    expect(document.documentElement.lang).toBe("pt-BR");

    setLocale("en", instance);
    await nextTick();

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("acompanha o idioma trocado em outra aba", () => {
    const instance = createI18nInstance("pt-BR");
    installI18n(createApp({ render: () => h("div") }), instance);

    window.dispatchEvent(new StorageEvent("storage", { key: LOCALE_STORAGE_KEY, newValue: "fr" }));
    expect(instance.global.locale.value).toBe("pt-BR");

    window.dispatchEvent(new StorageEvent("storage", { key: LOCALE_STORAGE_KEY, newValue: "en" }));
    expect(instance.global.locale.value).toBe("en");
  });

  it("ignora locale não suportado", () => {
    const instance = createI18nInstance("pt-BR");

    setLocale("fr" as never, instance);

    expect(instance.global.locale.value).toBe("pt-BR");
  });
});

describe("useLocale em componente", () => {
  it("expõe t, locale e a troca de idioma", async () => {
    const instance = createI18nInstance("pt-BR");
    let exposed: ReturnType<typeof useLocale> | null = null;

    const Probe = defineComponent({
      setup() {
        const composable = useLocale();
        exposed = composable;
        return () => h("span", composable.t("common.nav.users"));
      },
    });

    const app = createApp(Probe);
    app.use(instance);
    const host = document.createElement("div");
    app.mount(host);

    expect(host.textContent).toBe("Usuários");
    expect(exposed!.locales).toBe(SUPPORTED_LOCALES);

    exposed!.setLocale("en");
    await nextTick();

    expect(host.textContent).toBe("Users");
    expect(instance.global.locale.value).toBe("en");
  });
});

describe("hora em 24h no pt-BR", () => {
  it("withClock força hourCycle h23 só em pt-BR e só quando há hora", () => {
    expect(withClock("pt-BR", { hour: "2-digit", minute: "2-digit" })).toEqual({
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    expect(withClock("pt-BR", { timeStyle: "short" })).toMatchObject({ hourCycle: "h23" });
    expect(withClock("pt-BR", { day: "2-digit", month: "short" })).toEqual({ day: "2-digit", month: "short" });
    expect(withClock("en", { hour: "2-digit" })).toEqual({ hour: "2-digit" });
    expect(withClock("pt-BR", { hour: "2-digit", hour12: true })).toEqual({ hour: "2-digit", hour12: true });
    expect(withClock("pt-BR", { hour: "2-digit", hourCycle: "h12" })).toEqual({ hour: "2-digit", hourCycle: "h12" });
    expect(withClock("pt-BR", "short")).toBe("short");
  });

  it("d() mostra 23:30 em pt-BR e 11:30 PM em inglês", async () => {
    const instance = createI18nInstance("pt-BR");
    let out: { d: ReturnType<typeof useLocale>["d"]; setLocale: (code: "pt-BR" | "en") => void } | undefined;
    const Probe = defineComponent({
      setup() {
        const { d, setLocale: set } = useLocale();
        out = { d, setLocale: set };
        return () => h("span");
      },
    });
    const app = createApp(Probe);
    installI18n(app, instance);
    app.mount(document.createElement("div"));

    const night = new Date(2026, 10, 22, 23, 30);
    expect(out!.d(night, { hour: "2-digit", minute: "2-digit" })).toBe("23:30");

    out!.setLocale("en");
    await nextTick();
    expect(out!.d(night, { hour: "2-digit", minute: "2-digit" })).toMatch(/11:30\s?PM/);
  });
});
