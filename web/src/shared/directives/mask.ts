import type { Directive } from "vue";
import IMask, { type FactoryOpts, type InputMask } from "imask";

type MaskedInput = HTMLInputElement & { _imask?: InputMask<FactoryOpts> };

export const maskCpf: FactoryOpts = { mask: "000.000.000-00" };
export const maskCnpj: FactoryOpts = {
  mask: "AA.AAA.AAA/AAAA-00",
  definitions: { A: /[0-9A-Z]/ },
  prepareChar: (char) => char.toUpperCase(),
};
export const maskZip: FactoryOpts = { mask: "00000-000" };
export const maskPhoneBR: FactoryOpts = {
  mask: [
    {
      mask: "(00) 0000-0000",
    },
    {
      mask: "(00) 00000-0000",
    },
  ],
  dispatch: (appended, dynamicMasked) => {
    const value = (dynamicMasked.value + appended).replace(/\D/g, "");

    return dynamicMasked.compiledMasks.find((mask) => {
      return mask.mask ===
        (value.length > 10 ? "(00) 00000-0000" : "(00) 0000-0000");
    })!;
  },
};

// O binding pode ser `undefined` (campo sem máscara): a diretiva sai cedo nesse
// caso, mas o tipo continua opcional para aceitar o prop opcional do AppTextField.
export const vMask: Directive<HTMLInputElement, FactoryOpts | undefined> = {
  mounted(el, binding) {
    // Sem opções não há máscara: registrar uma instância vazia limparia o campo.
    if (!binding.value) return;
    const input = el as MaskedInput;
    input._imask = IMask(input, binding.value);
  },
  updated(el) {
    const input = el as MaskedInput;
    if (input._imask && input.value !== input._imask.value) {
      input._imask.value = input.value;
    }
  },
  unmounted(el) {
    const input = el as MaskedInput;
    input._imask?.destroy();
    delete input._imask;
  },
};
