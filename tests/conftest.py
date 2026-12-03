import os
import tempfile

os.environ["LLM_PROVIDER"] = "fake"
os.environ["LLM_MODEL"] = "fake"
os.environ["TQ_DATA_DIR"] = tempfile.mkdtemp(prefix="tq-test-")
os.environ["TQ_CONFIG_DIR"] = tempfile.mkdtemp(prefix="tq-config-")
os.environ["MAIL_OUTBOX"] = "true"
os.environ.pop("LLM_API_KEY", None)
os.environ.pop("SMTP_HOST", None)

from twenty import accounts

accounts.SCRYPT["n"] = 2 ** 10
