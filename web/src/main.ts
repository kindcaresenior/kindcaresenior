import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "@/App.vue";
import router from "@/router";
import { installI18n } from "@/i18n";
import "./style.css";
import { useStore } from "@/shared/stores/main";

const app = createApp(App);

app.use(createPinia());
app.use(router);
installI18n(app);

const store = useStore();
store.setTitle("KindCareSenior");

app.mount("#app");
