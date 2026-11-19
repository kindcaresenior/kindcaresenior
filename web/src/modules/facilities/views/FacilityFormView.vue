<script setup lang="ts">
import { reactive } from "vue";
import { useRoute, useRouter } from "vue-router";
import { vMask, maskCnpj, maskPhoneBR, maskZip } from "@/shared/directives/mask";
import { useTranslator } from "@/i18n";
import { createFacility, fetchFacility, updateFacility, type FacilityPayload } from "../api";

const route = useRoute();
const router = useRouter();
const { t, te } = useTranslator();

// Rótulo de enum com queda para o valor cru: status novo da API não pode virar
// caminho de chave na tela.
function statusLabel(status: string): string {
  const key = `facilities.status.${status}`;
  return te(key) ? t(key) : status;
}

// Status da API — os valores seguem em inglês; só o rótulo vem do catálogo.
const FACILITY_STATUSES = ["active", "inactive"] as const;

const facilityId = route.params.id ? Number(route.params.id) : null;
const isEdit = facilityId !== null;

const form = reactive<Partial<FacilityPayload>>({
  name: "",
  cnpj: "",
  address: "",
  city: "",
  state: "",
  zip: "",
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
      <h1 class="headline-md text-on-surface mb-6">
        {{ isEdit ? t("facilities.form.editTitle") : t("facilities.form.newTitle") }}
      </h1>

      <form data-test="facility-form" @submit.prevent="submit" class="space-y-4">
        <div class="form-group">
          <label class="field-label" for="name">{{ t("facilities.form.fields.name") }}</label>
          <input
            id="name"
            v-model="form.name"
            name="name"
            class="field"
            :placeholder="t('facilities.form.fields.namePlaceholder')"
            required
          />
        </div>
        <div class="form-group">
          <label class="field-label" for="cnpj">{{ t("facilities.form.fields.cnpj") }}</label>
          <input
            id="cnpj"
            v-model="form.cnpj"
            v-mask="maskCnpj"
            name="cnpj"
            class="field"
            :placeholder="t('facilities.form.fields.cnpjPlaceholder')"
            inputmode="numeric"
            maxlength="18"
          />
        </div>
        <div class="form-group">
          <label class="field-label" for="address">{{ t("facilities.form.fields.address") }}</label>
          <input
            id="address"
            v-model="form.address"
            name="address"
            class="field"
            :placeholder="t('facilities.form.fields.addressPlaceholder')"
          />
        </div>
        <div class="form-group">
          <label class="field-label" for="city">{{ t("facilities.form.fields.city") }}</label>
          <input
            id="city"
            v-model="form.city"
            name="city"
            class="field"
            :placeholder="t('facilities.form.fields.cityPlaceholder')"
          />
        </div>
        <div class="form-group">
          <label class="field-label" for="state">{{ t("facilities.form.fields.state") }}</label>
          <input
            id="state"
            v-model="form.state"
            name="state"
            class="field"
            maxlength="2"
            :placeholder="t('facilities.form.fields.statePlaceholder')"
          />
        </div>
        <div class="form-group">
          <label class="field-label" for="zip">{{ t("facilities.form.fields.zip") }}</label>
          <input
            id="zip"
            v-model="form.zip"
            v-mask="maskZip"
            name="zip"
            class="field"
            :placeholder="t('facilities.form.fields.zipPlaceholder')"
            inputmode="numeric"
            maxlength="9"
          />
        </div>
        <div class="form-group">
          <label class="field-label" for="phone">{{ t("facilities.form.fields.phone") }}</label>
          <input
            id="phone"
            v-model="form.phone"
            v-mask="maskPhoneBR"
            name="phone"
            type="tel"
            class="field"
            maxlength="15"
            :placeholder="t('facilities.form.fields.phonePlaceholder')"
          />
        </div>
        <div class="form-group">
          <label class="field-label" for="email">{{ t("facilities.form.fields.email") }}</label>
          <input
            id="email"
            v-model="form.email"
            name="email"
            type="email"
            class="field"
            :placeholder="t('facilities.form.fields.emailPlaceholder')"
          />
        </div>
        <div class="form-group">
          <label class="field-label" for="status">{{ t("facilities.form.fields.status") }}</label>
          <select id="status" v-model="form.status" name="status" class="field">
            <option v-for="status in FACILITY_STATUSES" :key="status" :value="status">
              {{ statusLabel(status) }}
            </option>
          </select>
        </div>

        <div class="flex flex-col-reverse sm:flex-row gap-3 justify-end pt-4">
          <button type="submit" class="btn-primary w-full sm:w-auto" data-test="submit-facility">
            {{ t("facilities.form.actions.save") }}
          </button>
          <button type="button" class="btn-secondary w-full sm:w-auto" @click="router.push('/instituicoes')">
            {{ t("facilities.form.actions.cancel") }}
          </button>
        </div>
      </form>
    </section>
  </template>
