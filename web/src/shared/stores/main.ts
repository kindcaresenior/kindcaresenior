import { defineStore } from "pinia";
import { ref, type Ref } from "vue";

export const useStore = defineStore("main", () => {
  const title: Ref<string> = ref("KindCareSenior");

  const setTitle = (newTitle: string) => {
    title.value = newTitle;
  };

  return { title, setTitle };
});