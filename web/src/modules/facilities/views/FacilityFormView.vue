<script setup lang="ts">
import { reactive } from "vue";
import { useRoute, useRouter } from "vue-router";
import { createFacility, fetchFacility, updateFacility, type FacilityPayload } from "../api";

const route = useRoute();
const router = useRouter();

const facilityId = route.params.id ? Number(route.params.id) : null;
const isEdit = facilityId !== null;

const form = reactive<Partial<FacilityPayload>>({
  name: "",
  cnpj: "",
  address: "",
  city: "",
  state: "",
  phone: "",
  email: "",
  status: "active",
});

if (isEdit) {
  fetchFacility(facilityId).then((facility) => {
    Object.assign(form, facility);
  });
}

const submit = async () => {
  if (isEdit) {
    await updateFacility(facilityId, form);
  } else {
    await createFacility(form);
  }
  router.push("/instituicoes");
};
</script>

<template>
  <section class="facility-form">
    <h1>{{ isEdit ? "Editar instituição" : "Nova instituição" }}</h1>

    <form data-test="facility-form" @submit.prevent="submit">
      <label>
        Nome
        <input v-model="form.name" name="name" required />
      </label>
      <label>
        CNPJ
        <input v-model="form.cnpj" name="cnpj" />
      </label>
      <label>
        Endereço
        <input v-model="form.address" name="address" />
      </label>
      <label>
        Cidade
        <input v-model="form.city" name="city" />
      </label>
      <label>
        UF
        <input v-model="form.state" name="state" maxlength="2" />
      </label>
      <label>
        Telefone
        <input v-model="form.phone" name="phone" />
      </label>
      <label>
        E-mail
        <input v-model="form.email" name="email" type="email" />
      </label>
      <label>
        Status
        <select v-model="form.status" name="status">
          <option value="active">Ativa</option>
          <option value="inactive">Inativa</option>
        </select>
      </label>

      <button type="submit" data-test="submit-facility">Salvar</button>
      <button type="button" @click="router.push('/instituicoes')">Cancelar</button>
    </form>
  </section>
</template>
