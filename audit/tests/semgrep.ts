// ruleid: LGPD-001
console.log(customer.cpf);
// ruleid: LGPD-001
logger.info({ cpf: customer.cpf });
// ruleid: LGPD-001
Sentry.init({ sendDefaultPii: true });
// ok: LGPD-001
logger.info({ count: 1 });
// ok: LGPD-001
Sentry.init({ sendDefaultPii: false });

const personalData = customer.cpf;
// todoruleid: LGPD-001
logger.info(personalData);

// ruleid: LGPD-002
fbq("init", "synthetic");
// ruleid: LGPD-002
posthog.init("synthetic");
// ok: LGPD-002
fbq("consent", "revoke");

// ruleid: CDC-003
const preselected = { includeInsurance: true, label: "synthetic" };
// ok: CDC-003
const optional = { includeInsurance: false };

// ruleid: ECA-002
analytics.track("synthetic", { age: customer.age });
// ok: ECA-002
analytics.track("synthetic", { itemCount: 2 });
