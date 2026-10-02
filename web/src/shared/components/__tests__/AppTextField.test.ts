// Campo de formulário base (AppTextField): label, ícone, input e erro num
// container só, com o ícone centralizado por flex na linha interativa.
import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import AppTextField from "../AppTextField.vue";

function mountField(props: Record<string, unknown> = {}, options = {}) {
  return mount(AppTextField, {
    props: { id: "name", label: "Nome Completo", ...props },
    ...options,
  });
}

describe("AppTextField", () => {
  it("associa label e input via for/id", () => {
    const wrapper = mountField();
    const label = wrapper.find("label");
    const input = wrapper.find("input");
    expect(label.attributes("for")).toBe("name");
    expect(input.attributes("id")).toBe("name");
    expect(label.text()).toContain("Nome Completo");
  });

  it("exibe o asterisco de obrigatório apenas quando required", () => {
    const withRequired = mountField({ required: true });
    expect(withRequired.find("label").text()).toContain("*");

    const withoutRequired = mountField();
    expect(withoutRequired.find("label").text()).not.toContain("*");
  });

  it("centraliza o ícone na linha do input, fora do label e do erro", () => {
    const wrapper = mountField({
      icon: "person",
      required: true,
      error: "Campo inválido",
    });
    const box = wrapper.find(".field-box");
    expect(box.exists()).toBe(true);

    // O ícone vive dentro da linha interativa...
    const icon = box.find(".field-icon");
    expect(icon.exists()).toBe(true);
    expect(icon.text()).toBe("person");
    expect(icon.attributes("aria-hidden")).toBe("true");

    // ...e label/erro não participam do container de alinhamento.
    expect(box.find("label").exists()).toBe(false);
    expect(box.find("p").exists()).toBe(false);
  });

  it("não renderiza container de ícone quando não há ícone", () => {
    const wrapper = mountField();
    expect(wrapper.find(".field-icon").exists()).toBe(false);
  });

  it("emite update:modelValue ao digitar (v-model)", async () => {
    const wrapper = mountField({ modelValue: "" });
    await wrapper.find("input").setValue("Maria");
    expect(wrapper.emitted("update:modelValue")).toEqual([["Maria"]]);
  });

  it("renderiza erro com data-test derivado e sinalização de acessibilidade", () => {
    const wrapper = mountField({
      icon: "person",
      error: "O campo nome é obrigatório.",
      dataTest: "input-name",
    });
    const input = wrapper.find("input");
    expect(input.attributes("aria-invalid")).toBe("true");
    expect(input.attributes("aria-describedby")).toBe("name-error");

    const error = wrapper.find("p[data-test='error-name']");
    expect(error.exists()).toBe(true);
    expect(error.attributes("id")).toBe("name-error");
    expect(error.text()).toBe("O campo nome é obrigatório.");
  });

  it("não sinaliza erro quando não há mensagem de erro", () => {
    const wrapper = mountField({ dataTest: "input-name" });
    expect(wrapper.find("input").attributes("aria-invalid")).toBe("false");
    expect(wrapper.find("[data-test='error-name']").exists()).toBe(false);
  });

  it("repassa type, placeholder, autocomplete, inputmode e minlength", () => {
    const wrapper = mountField({
      type: "password",
      placeholder: "Mín. 8 caracteres",
      autocomplete: "new-password",
      minlength: "8",
      dataTest: "input-password",
    });
    const attrs = wrapper.find("input").attributes();
    expect(attrs.type).toBe("password");
    expect(attrs.placeholder).toBe("Mín. 8 caracteres");
    expect(attrs.autocomplete).toBe("new-password");
    expect(attrs.minlength).toBe("8");
    expect(attrs["data-test"]).toBe("input-password");
  });

  it("aplica disabled e readonly no input", () => {
    const wrapper = mountField({ disabled: true });
    expect(wrapper.find("input").attributes("disabled")).toBeDefined();

    const readonlyWrapper = mountField({ readOnly: true });
    expect(readonlyWrapper.find("input").attributes("readonly")).toBeDefined();
  });

  it("permite substituir o input por conteúdo de slot (select/dropdown)", () => {
    const wrapper = mountField(
      {},
      {
        slots: {
          default: "<button type='button' data-test='custom-trigger'>Abrir</button>",
        },
      },
    );
    expect(wrapper.find("input").exists()).toBe(false);
    const trigger = wrapper.find("[data-test='custom-trigger']");
    expect(trigger.exists()).toBe(true);
    // O slot herda o mesmo container de ícone da linha interativa.
    expect(trigger.element.closest(".field-box")).not.toBeNull();
  });
});
