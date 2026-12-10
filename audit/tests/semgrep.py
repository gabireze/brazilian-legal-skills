# ruleid: LGPD-001-PY
logging.info("synthetic %s", customer.cpf)
# ruleid: LGPD-001-PY
sentry_sdk.init(send_default_pii=True)
# ok: LGPD-001-PY
sentry_sdk.init(send_default_pii=False)

personal_data = customer.cpf
# todoruleid: LGPD-001-PY
logging.info("synthetic %s", personal_data)

# ruleid: ECA-002-PY
analytics.track("synthetic", {"age": customer.age})
# ok: ECA-002-PY
analytics.track("synthetic", {"item_count": 2})
