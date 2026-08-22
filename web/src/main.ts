import { createApp } from "vue";
import App from "./App.vue";
import router from "./router";
import { useStore } from "./shared/stores/main";

const app = createApp(App);

app.use(router);

const store = useStore();
store.setTitle("Repouso Care");

app.mount("#app");
