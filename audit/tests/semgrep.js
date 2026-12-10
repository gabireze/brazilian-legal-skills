// ruleid: LGPD-001
console.error(customer.email);
// ok: LGPD-001
console.error("synthetic");

// ruleid: LGPD-002
gtag("config", "synthetic");
// ok: LGPD-002
gtag("consent", "default", { analytics_storage: "denied" });

// ruleid: CDC-003
const preselected = { extendedWarranty: true };
// ok: CDC-003
const optional = { extendedWarranty: false };

// ruleid: ECA-002
analytics.identify(customer.id, { birthDate: customer.birthDate });
// ok: ECA-002
analytics.identify(customer.id, { locale: "pt-BR" });
