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
    <section class="facility-form max-w-2xl mx-auto px-6 py-10">
      <h1 class="headline-md text-on-surface mb-6">{{ isEdit ? "Editar instituição" : "Nova instituição" }}</h1>

      <form data-test="facility-form" @submit.prevent="submit" class="space-y-4">
        <div class="form-group">
          <label class="field-label" for="name">Nome</label>
          <input id="name" v-model="form.name" name="name" class="field" required />
        </div>
        <div class="form-group">
          <label class="field-label" for="cnpj">CNPJ</label>
          <input id="cnpj" v-model="form.cnpj" name="cnpj" class="field" />
        </div>
        <div class="form-group">
          <label class="field-label" for="address">Endereço</label>
          <input id="address" v-model="form.address" name="address" class="field" />
        </div>
        <div class="form-group">
          <label class="field-label" for="city">Cidade</label>
          <input id="city" v-model="form.city" name="city" class="field" />
        </div>
        <div class="form-group">
          <label class="field-label" for="state">UF</label>
          <input id="state" v-model="form.state" name="state" class="field" maxlength="2" />
        </div>
        <div class="form-group">
          <label class="field-label" for="phone">Telefone</label>
          <input id="phone" v-model="form.phone" name="phone" class="field" />
        </div>
        <div class="form-group">
          <label class="field-label" for="email">E-mail</label>
          <input id="email" v-model="form.email" name="email" type="email" class="field" />
        </div>
        <div class="form-group">
          <label class="field-label" for="status">Status</label>
          <select id="status" v-model="form.status" name="status" class="field">
            <option value="active">Ativa</option>
            <option value="inactive">Inativa</option>
          </select>
        </div>

        <div class="flex flex-col-reverse sm:flex-row gap-3 justify-end pt-4">
          <button type="submit" class="btn-primary w-full sm:w-auto" data-test="submit-facility">Salvar</button>
          <button type="button" class="btn-secondary w-full sm:w-auto" @click="router.push('/instituicoes')">Cancelar</button>
        </div>
      </form>
    </section>
  </template>
