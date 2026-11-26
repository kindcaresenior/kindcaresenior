import { defineStore } from "pinia";
import { ref, type Ref } from "vue";

export const useStore = defineStore("main", () => {
  const title: Ref<string> = ref("Repouso Care");

  const setTitle = (newTitle: string) => {
    title.value = newTitle;
  };

  return { title, setTitle };
});