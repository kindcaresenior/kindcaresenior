import type { Directive } from "vue";
import IMask, { type FactoryOpts, type InputMask } from "imask";

type MaskedInput = HTMLInputElement & { _imask?: InputMask<FactoryOpts> };

export const maskCpf: FactoryOpts = { mask: "000.000.000-00" };
export const maskPhoneBR: FactoryOpts = {
  mask: [
    { mask: "(00) 0000-0000" },
    { mask: "(00) 00000-0000" },
  ],
};

export const vMask: Directive<HTMLInputElement, FactoryOpts> = {
  mounted(el, binding) {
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