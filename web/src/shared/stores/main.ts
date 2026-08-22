import { defineStore } from "pinia";
import { ref } from "vue";

export const useStore = defineStore("main", () => {
  const title = ref("Repouso Care");

  const setTitle = (newTitle) => {
    title.value = newTitle;
  };

  return { title, setTitle };
});