import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "@/App.vue";
import router from "@/router";
import api from "@/shared/http";
import "./style.css";
import { useAuthStore } from "@/shared/stores/auth";
import { useStore } from "@/shared/stores/main";

const app = createApp(App);

app.use(createPinia());
app.use(router);

const authStore = useAuthStore();

if (localStorage.getItem("token")) {
  api
    .get("/me")
    .then(({ data }) => {
      authStore.setUser({ ...data.data, roles: data.data.roles ?? [] });
    })
    .catch(() => {
      localStorage.removeItem("token");
    });
}

const store = useStore();
store.setTitle("Repouso Care");

app.mount("#app");
