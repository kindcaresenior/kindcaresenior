import IMask from "imask";
import { describe, expect, it } from "vitest";
import {
  contactToForm,
  contactsByPriority,
  countContactsByType,
  durationMinutes,
  durationParts,
  emptyContactForm,
  facilityDate,
  facilityDateTime,
  filterContacts,
  findCoverageGaps,
  emergencyPhoneMask,
  formatPhone,
  fromInputDateTime,
  isValidPhone,
  isValidWhatsapp,
  parseLocalDateTime,
  periodsOverlap,
  phoneDigits,
  telHref,
  toContactPayload,
  toInputDateTime,
  toShiftInput,
  upcomingShifts,
  validateContactForm,
  validateShiftDrafts,
  validateShiftFields,
  wallClockMinutes,
  whatsappHref,
} from "../domain";
import type { EmergencyContact, OnCallShift, ShiftDraft } from "../types";

const contact = (overrides: Partial<EmergencyContact> = {}): EmergencyContact => ({
  id: 1,
  facility_id: 1,
  type: "ambulance",
  name: "Vida Rápida",
  crm: null,
  medical_specialty: null,
  phone: "08001234567",
  whatsapp: null,
  same_as_phone: false,
  resident_id: null,
  sos_priority: 1,
  email: null,
  response_time_notes: null,
  contract_notes: null,
  operational_notes: null,
  ...overrides,
});

const shift = (id: number, starts_at: string, ends_at: string): OnCallShift => ({
  id,
  facility_id: 1,
  emergency_contact_id: 1,
  user_id: null,
  contact_name: "Dra. Lívia",
  crm: null,
  specialty: null,
  phone: null,
  whatsapp: null,
  starts_at,
  ends_at,
});

const draft = (key: number, starts_at: string, ends_at: string, doctor: number | null = 1): ShiftDraft => ({
  key,
  emergency_contact_id: doctor,
  starts_at,
  ends_at,
});

describe("datas do plantão", () => {
  it("mantém os números digitados, sem conversão de fuso", () => {
    const date = parseLocalDateTime("2026-11-21 07:00") as Date;

    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()]).toEqual([
      2026, 10, 21, 7, 0,
    ]);
  });

  it("recusa textos e datas inexistentes", () => {
    expect(parseLocalDateTime("ontem")).toBeNull();
    expect(parseLocalDateTime("2026-02-30 07:00")).toBeNull();
    expect(wallClockMinutes("2026-11-21 25:00")).toBeNull();
  });

  it("converte entre a API e o datetime-local", () => {
    expect(toInputDateTime("2026-11-21 07:00")).toBe("2026-11-21T07:00");
    expect(fromInputDateTime("2026-11-21T07:00")).toBe("2026-11-21 07:00");
  });

  it("calcula o horário da ILPI, sem depender do fuso do navegador", () => {
    const instant = new Date("2026-11-21T02:30:00Z");

    expect(facilityDateTime(instant, "America/Sao_Paulo")).toBe("2026-11-20 23:30");
    expect(facilityDate(instant, "America/Sao_Paulo")).toBe("2026-11-20");
    expect(facilityDateTime(instant, "Asia/Tokyo")).toBe("2026-11-21 11:30");
  });

  it("mostra a meia-noite como 00:00", () => {
    expect(facilityDateTime(new Date("2026-11-21T03:00:00Z"), "America/Sao_Paulo")).toBe("2026-11-21 00:00");
  });

  it("usa o fuso padrão quando o configurado é inválido", () => {
    expect(facilityDateTime(new Date("2026-11-21T02:30:00Z"), "Fuso/Invalido")).toBe("2026-11-20 23:30");
  });

  it("calcula a duração pelo relógio", () => {
    const minutes = durationMinutes({ starts_at: "2026-11-21 07:00", ends_at: "2026-11-22 09:30" }) as number;

    expect(minutes).toBe(1590);
    expect(durationParts(minutes)).toEqual({ days: 1, hours: 2, minutes: 30 });
  });

  it("não sofre com a virada do horário de verão", () => {
    expect(durationMinutes({ starts_at: "2026-03-08 00:00", ends_at: "2026-03-08 04:00" })).toBe(240);
    expect(durationMinutes({ starts_at: "2026-11-01 00:00", ends_at: "2026-11-01 04:00" })).toBe(240);
  });
});

describe("validação do período", () => {
  const base = { emergency_contact_id: 1 };

  it("aceita exatamente 7 dias e recusa um minuto a mais", () => {
    expect(validateShiftFields({ ...base, starts_at: "2026-11-21 07:00", ends_at: "2026-11-28 07:00" })).toEqual({});
    expect(validateShiftFields({ ...base, starts_at: "2026-11-21 07:00", ends_at: "2026-11-28 07:01" }).ends_at).toBe(
      "tooLong",
    );
  });

  it("exige fim depois do início", () => {
    expect(validateShiftFields({ ...base, starts_at: "2026-11-21 07:00", ends_at: "2026-11-21 07:00" }).ends_at).toBe(
      "endAfterStart",
    );
  });

  it("aponta os campos obrigatórios", () => {
    expect(validateShiftFields({ emergency_contact_id: null, starts_at: "", ends_at: "" })).toEqual({
      emergency_contact_id: "doctorRequired",
      starts_at: "startRequired",
      ends_at: "endRequired",
    });
  });
});

describe("sobreposição e intervalos", () => {
  const morning = { starts_at: "2026-11-21 07:00", ends_at: "2026-11-21 13:00" };
  const afternoon = { starts_at: "2026-11-21 13:00", ends_at: "2026-11-21 19:00" };

  it("períodos encostados não coincidem", () => {
    expect(periodsOverlap(morning, afternoon)).toBe(false);
  });

  it("detecta períodos coincidentes", () => {
    expect(periodsOverlap(morning, { starts_at: "2026-11-21 12:59", ends_at: "2026-11-21 14:00" })).toBe(true);
  });

  it("marca as duas linhas que coincidem e também o conflito com período salvo", () => {
    const errors = validateShiftDrafts(
      [
        draft(1, "2026-11-21T07:00", "2026-11-21T13:00"),
        draft(2, "2026-11-21T12:00", "2026-11-21T14:00"),
        draft(3, "2026-11-22T07:00", "2026-11-22T13:00"),
      ],
      [shift(9, "2026-11-22 12:00", "2026-11-22 15:00")],
    );

    expect(errors[1].starts_at).toBe("overlap");
    expect(errors[2].starts_at).toBe("overlap");
    expect(errors[3].starts_at).toBe("overlap");
  });

  it("aceita dois médicos no mesmo dia", () => {
    const errors = validateShiftDrafts(
      [draft(1, "2026-11-21T07:00", "2026-11-21T13:00", 1), draft(2, "2026-11-21T13:00", "2026-11-21T19:00", 2)],
      [],
    );

    expect(errors).toEqual({ 1: {}, 2: {} });
  });

  it("encontra intervalos sem médico em qualquer ordem", () => {
    expect(
      findCoverageGaps([{ starts_at: "2026-11-22T07:00", ends_at: "2026-11-22T13:00" }, afternoon, morning]),
    ).toEqual([{ starts_at: "2026-11-21 19:00", ends_at: "2026-11-22 07:00" }]);
  });

  it("não cria intervalo dentro de um período mais longo", () => {
    expect(
      findCoverageGaps([
        { starts_at: "2026-11-21 07:00", ends_at: "2026-11-22 07:00" },
        { starts_at: "2026-11-21 08:00", ends_at: "2026-11-21 09:00" },
        { starts_at: "2026-11-21 12:00", ends_at: "2026-11-21 13:00" },
      ]),
    ).toEqual([]);
  });

  it("monta o payload em horário local", () => {
    expect(toShiftInput(draft(1, "2026-11-21T07:00", "2026-11-21T13:00"))).toEqual({
      emergency_contact_id: 1,
      starts_at: "2026-11-21 07:00",
      ends_at: "2026-11-21 13:00",
    });
  });
});

describe("próximos plantões", () => {
  const current = shift(2, "2026-11-21 07:00", "2026-11-21 13:00");
  const list = [
    shift(1, "2026-11-20 19:00", "2026-11-21 07:00"),
    current,
    shift(3, "2026-11-21 13:00", "2026-11-21 19:00"),
    shift(4, "2026-11-21 19:00", "2026-11-22 07:00"),
    shift(5, "2026-11-22 07:00", "2026-11-22 13:00"),
    shift(6, "2026-11-22 13:00", "2026-11-22 19:00"),
  ];

  it("não repete o vigente nem os encerrados e limita a 3", () => {
    expect(upcomingShifts(list, current).map(({ id }) => id)).toEqual([3, 4, 5]);
  });

  it("usa o horário atual quando não há plantão vigente", () => {
    expect(upcomingShifts(list, null, "2026-11-22 08:00").map(({ id }) => id)).toEqual([6]);
  });
});

describe("telefones", () => {
  it("gera links só com dígitos", () => {
    expect(telHref("(11) 98765-4321")).toBe("tel:11987654321");
    expect(telHref("192")).toBe("tel:192");
  });

  it.each([
    ["1133334444", "https://wa.me/551133334444"],
    ["11987654321", "https://wa.me/5511987654321"],
    ["551133334444", "https://wa.me/551133334444"],
    ["5511987654321", "https://wa.me/5511987654321"],
  ])("gera o link de WhatsApp de %s", (phone, href) => {
    expect(whatsappHref(phone)).toBe(href);
  });

  it("não gera WhatsApp para número curto ou vazio", () => {
    expect(whatsappHref("192")).toBeNull();
    expect(whatsappHref(null)).toBeNull();
  });

  it.each([
    ["1133334444", "(11) 3333-4444"],
    ["11987654321", "(11) 98765-4321"],
    ["08001234567", "0800 123 4567"],
    ["03001234567", "0300 123 4567"],
    ["40040001", "4004-0001"],
    ["192", "192"],
    ["5511987654321", "5511987654321"],
  ])("formata %s", (phone, formatted) => {
    expect(formatPhone(phone)).toBe(formatted);
  });
});

describe("máscara de telefone", () => {
  const masked = (value: string) => {
    const mask = IMask.createMask(emergencyPhoneMask);
    mask.value = value;
    return mask;
  };

  it("troca o formato ao inserir um dígito no meio do número", () => {
    const mask = masked("1133334444");

    mask.splice("(11) 3".length, 0, "9", "NONE", { input: true, raw: true });

    expect(mask.value).toBe("(11) 39333-4444");
  });

  it("só passa de 11 dígitos com o código 55", () => {
    expect(masked("19256568888888").value).toBe("(19) 25656-8888");
    expect(masked("55119876543219").value).toBe("5511987654321");
  });

  it("formata os números únicos nacionais", () => {
    expect(masked("400400019").value).toBe("4004-0001");
  });
});

describe("validação de telefone", () => {
  it.each([
    "190", "192", "193", "1746", "08001234567", "0800123456", "03001234567", "30030000", "40040001",
    "1133334444", "11987654321", "551133334444", "5511987654321",
  ])("aceita %s como telefone", (phone) => {
    expect(isValidPhone(phone)).toBe(true);
  });

  it.each([
    "12", "292", "12345", "19256568888888", "1912345678", "11887654321", "20987654321", "1163334444",
    "08001234", "5511", "441133334444", "550800123456",
  ])("recusa %s como telefone", (phone) => {
    expect(isValidPhone(phone)).toBe(false);
  });

  it.each(["1133334444", "1187654321", "11987654321", "551187654321", "5511987654321"])(
    "aceita %s como WhatsApp",
    (phone) => expect(isValidWhatsapp(phone)).toBe(true),
  );

  it.each(["192", "08001234567", "40040001", "20987654321", "19256568888888"])(
    "recusa %s como WhatsApp",
    (phone) => expect(isValidWhatsapp(phone)).toBe(false),
  );

  it("ignora o dígito que a máscara recusou", () => {
    expect(phoneDigits("(11) 98765-43219")).toBe("11987654321");
  });
});

describe("contatos", () => {
  it("agrupa por ordem de acionamento e omite ordens vazias", () => {
    const groups = contactsByPriority([
      contact({ id: 1, sos_priority: 3 }),
      contact({ id: 2, sos_priority: 1 }),
      contact({ id: 3, sos_priority: 1 }),
    ]);

    expect(groups.map(({ priority, contacts }) => [priority, contacts.map(({ id }) => id)])).toEqual([
      [1, [2, 3]],
      [3, [1]],
    ]);
  });

  const list = [
    contact({ id: 1 }),
    contact({ id: 2, type: "family", resident_id: 7 }),
    contact({ id: 3, type: "on_call_doctor" }),
  ];

  it("filtra por tipo e vínculo", () => {
    expect(filterContacts(list, "family", "all").map(({ id }) => id)).toEqual([2]);
    expect(filterContacts(list, "all", "general").map(({ id }) => id)).toEqual([1, 3]);
    expect(filterContacts(list, "all", "linked").map(({ id }) => id)).toEqual([2]);
  });

  it("conta por tipo", () => {
    expect(countContactsByType(list)).toEqual({ all: 3, on_call_doctor: 1, ambulance: 1, hospital: 0, family: 1 });
  });
});

describe("formulário de contato", () => {
  const valid = { ...emptyContactForm(), name: "Dra. Lívia", crm: "142.890/sp", phone: "(11) 98765-4321" };

  it("aceita médico válido e normaliza o CRM", () => {
    expect(validateContactForm(valid)).toEqual({});
    expect(toContactPayload(valid)).toMatchObject({ crm: "142.890/SP", phone: "11987654321", whatsapp: null });
  });

  it("aceita 192 e 0800 como telefone", () => {
    expect(validateContactForm({ ...valid, phone: "192" }).phone).toBeUndefined();
    expect(validateContactForm({ ...valid, phone: "0800 123 4567" }).phone).toBeUndefined();
  });

  it("recusa CRM e telefone inválidos", () => {
    const errors = validateContactForm({ ...valid, crm: "142890", phone: "12" });

    expect(errors.crm).toBe("crmFormat");
    expect(errors.phone).toBe("phoneDigits");
  });

  it("exige WhatsApp válido quando copia um telefone curto", () => {
    expect(validateContactForm({ ...valid, phone: "192", same_as_phone: true }).whatsapp).toBe("whatsappDigits");
  });

  it("copia o telefone para o WhatsApp", () => {
    expect(toContactPayload({ ...valid, same_as_phone: true }).whatsapp).toBe("11987654321");
  });

  it("exige residente para familiar", () => {
    expect(validateContactForm({ ...valid, type: "family" }).resident_id).toBe("residentRequired");
  });

  it("limpa os dados médicos ao sair de médico", () => {
    const payload = toContactPayload({ ...valid, type: "hospital", medical_specialty: "Geriatria" });

    expect(payload.crm).toBeNull();
    expect(payload.medical_specialty).toBeNull();
  });

  it("carrega o telefone formatado na edição", () => {
    expect(contactToForm(contact()).phone).toBe("0800 123 4567");
  });
});

describe("seleção de contatos SOS", () => {
  it("ignora o título nas iniciais do médico", async () => {
    const { doctorInitials } = await import("../domain");
    expect(doctorInitials("Dra. Lívia")).toBe("L");
    expect(doctorInitials("Dr Paulo Lima")).toBe("PL");
    expect(doctorInitials("Drauzio Lima")).toBe("DL");
  });

  it("oferece na escala só médicos sem vínculo", async () => {
    const { schedulableDoctors } = await import("../domain");
    const base = { type: "on_call_doctor", resident_id: null } as import("../types").EmergencyContact;
    expect(schedulableDoctors([{ ...base, id: 1 }, { ...base, id: 2, resident_id: 8 }]).map((d) => d.id)).toEqual([1]);
  });

  it("formata o CEP", async () => {
    const { formatZip } = await import("../domain");
    expect(formatZip("01310100")).toBe("01310-100");
    expect(formatZip("01310-100")).toBe("01310-100");
  });

  it("seleciona ambulância geral pela prioridade e preserva a ordem nos empates", async () => {
    const { primaryAmbulance, otherSosContacts } = await import("../domain");
    const base = { type: "ambulance", resident_id: null, sos_priority: 2 } as import("../types").EmergencyContact;
    const contacts = [
      { ...base, id: 1 },
      { ...base, id: 2, sos_priority: 1 as const, resident_id: 9 },
      { ...base, id: 3, sos_priority: 1 as const },
      { ...base, id: 4, sos_priority: 1 as const },
    ];
    expect(primaryAmbulance(contacts)?.id).toBe(3);
    expect(otherSosContacts(contacts, 3, 4).map((c) => c.id)).toEqual([1]);
  });
});
