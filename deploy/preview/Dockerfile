FROM docker.io/library/node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv python3-pip python-is-python3 ca-certificates curl && rm -rf /var/lib/apt/lists/* /usr/lib/python3*/EXTERNALLY-MANAGED
# Packages preinstalled so the guest does not download them. Override with --build-arg.
ARG PYTHON_PACKAGES="fpdf2 requests"
RUN pip install --no-cache-dir --break-system-packages $PYTHON_PACKAGES
# Guest commands install into this venv. It also sees the preinstalled system packages.
RUN python3 -m venv --system-site-packages /home/node/.venv && chown -R 1000:1000 /home/node/.venv
RUN useradd --uid 1000 --non-unique --create-home preview && mkdir -p /workspace/work /exchange && chown 1000:1000 /workspace/work && chmod 700 /exchange
COPY deploy/preview/agent.py /usr/local/lib/preview-agent.py
WORKDIR /workspace/work
ENTRYPOINT ["python3", "-u", "/usr/local/lib/preview-agent.py"]
