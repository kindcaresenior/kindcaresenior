import { describe, expect, it } from "vitest";
import { roleLabelKey } from "../composables/usePermission";

// `roleLabelKey` é a fonte única dos rótulos de papel (shell, dashboard,
// módulos users/funcionarios). Um papel com rótulo no catálogo SEM ser
// atribuível no formulário (`nutritionist`) ainda precisa rotular certo.
describe("roleLabelKey", () => {
  it("resolve papéis com rótulo no catálogo, inclusive nutritionist", () => {
    expect(roleLabelKey("admin")).toBe("common.roles.admin");
    expect(roleLabelKey("nurse")).toBe("common.roles.nurse");
    expect(roleLabelKey("nutritionist")).toBe("common.roles.nutritionist");
  });

  it("devolve papel sem rótulo no catálogo cru, sem caminho de chave", () => {
    expect(roleLabelKey("unknown-role")).toBe("unknown-role");
  });
});
