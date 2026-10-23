import { describe, expect, it, vi, beforeEach } from "vitest";

const get = vi.fn();

vi.mock("@/shared/http", () => ({
  default: { get: (...args: unknown[]) => get(...args) },
}));

import {
  serializeFilters,
  downloadReportCsv,
  filenameFor,
  triggerBrowserDownload,
} from "../api";

describe("serializeFilters", () => {
  it("omite undefined, null e string vazia", () => {
    // `search: null` exercita o guard do serializer, mesmo fora do tipo.
    const qs = serializeFilters({
      from: "2026-01-01",
      to: "",
      resident_id: undefined,
      search: null as unknown as undefined,
    });

    expect(qs).toBe("from=2026-01-01");
  });

  it("serializa boolean como true/false (formato Laravel)", () => {
    const qs = serializeFilters({ below_minimum: true, controlled: false });

    expect(qs).toContain("below_minimum=true");
    expect(qs).toContain("controlled=false");
  });

  it("expande array em status[]=pending&status[]=late", () => {
    const qs = serializeFilters({ status: ["pending", "late"] });

    expect(qs).toBe("status%5B%5D=pending&status%5B%5D=late");
  });

  it("mantém datas ISO como estão", () => {
    const qs = serializeFilters({ from: "2026-01-01", to: "2026-01-30" });

    expect(qs).toBe("from=2026-01-01&to=2026-01-30");
  });

  it("ignora array vazio", () => {
    const qs = serializeFilters({ status: [] });

    expect(qs).toBe("");
  });
});

describe("filenameFor", () => {
  it("extrai o nome do Content-Disposition", () => {
    const name = filenameFor(
      { headers: { "content-disposition": "attachment; filename=\"stock-2026-01-30.csv\"" } },
      "stock",
    );

    expect(name).toBe("stock-2026-01-30.csv");
  });

  it("cai para o slug quando não há header", () => {
    expect(filenameFor({}, "occupancy")).toBe("occupancy.csv");
  });
});

describe("triggerBrowserDownload", () => {
  it("cria um link temporário e clica nele", () => {
    const click = vi.fn();
    const remove = vi.fn();
    const appendChild = vi
      .spyOn(document.body, "appendChild")
      .mockImplementation((node) => node);
    const createElement = vi
      .spyOn(document, "createElement")
      .mockReturnValue({ click, remove } as unknown as HTMLAnchorElement);

    triggerBrowserDownload("blob:https://x", "stock.csv");

    expect(createElement).toHaveBeenCalledWith("a");
    expect(click).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledOnce();
    expect(appendChild).toHaveBeenCalledOnce();

    createElement.mockRestore();
    appendChild.mockRestore();
  });
});

describe("downloadReportCsv", () => {
  beforeEach(() => {
    get.mockReset();
  });

  /**
   * Spy do link temporário: o download real passa por `triggerBrowserDownload`,
   * que cria e clica um `<a>` — assertamos o clique sem depender de `a.href`.
   */
  function stubDownloadEnv() {
    const click = vi.fn();
    const remove = vi.fn();
    const appendChild = vi
      .spyOn(document.body, "appendChild")
      .mockImplementation((node) => node);
    const createElement = vi
      .spyOn(document, "createElement")
      .mockReturnValue({ click, remove } as unknown as HTMLAnchorElement);
    return {
      click,
      restore: () => {
        createElement.mockRestore();
        appendChild.mockRestore();
      },
    };
  }

  it("baixa com responseType blob e cria o object URL", async () => {
    const blob = new Blob(["a,b"]);
    get.mockResolvedValue({
      data: blob,
      headers: {
        "content-disposition": "attachment; filename=\"stock-2026-01-30.csv\"",
      },
    });

    const createObjectURL = vi.fn(() => "blob:mock-url");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
    const env = stubDownloadEnv();

    await downloadReportCsv("stock", { below_minimum: true });

    expect(get).toHaveBeenCalledWith(
      "/reports/stock/export?below_minimum=true",
      { responseType: "blob" },
    );
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(env.click).toHaveBeenCalledOnce();

    env.restore();
    vi.unstubAllGlobals();
  });

  it("monta a URL do relatório certo pelo slug", async () => {
    get.mockResolvedValue({ data: new Blob(), headers: {} });
    const createObjectURL = vi.fn(() => "blob:u");
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL: vi.fn() });
    const env = stubDownloadEnv();

    await downloadReportCsv("medication-adherence", { from: "2026-01-01" });

    expect(get).toHaveBeenCalledWith(
      "/reports/medication-adherence/export?from=2026-01-01",
      { responseType: "blob" },
    );

    env.restore();
    vi.unstubAllGlobals();
  });

  it("decodifica o JSON escondido no Blob de erro antes de relançar", async () => {
    get.mockRejectedValue({
      response: {
        status: 403,
        data: new Blob([JSON.stringify({ message: "This action is unauthorized." })]),
      },
    });

    await expect(downloadReportCsv("stock")).rejects.toMatchObject({
      response: { status: 403, data: { message: "This action is unauthorized." } },
    });
  });

  it("mantém o erro original quando o Blob não é JSON", async () => {
    const body = new Blob(["<html>gateway error</html>"]);
    get.mockRejectedValue({ response: { status: 502, data: body } });

    await expect(downloadReportCsv("stock")).rejects.toMatchObject({
      response: { status: 502, data: body },
    });
  });
});
