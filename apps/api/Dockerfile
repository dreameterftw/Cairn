# Build from the repository root:  docker build -f apps/api/Dockerfile -t cairn-api .
FROM python:3.12-slim
RUN useradd --create-home --uid 1000 cairn
WORKDIR /srv/apps/api
COPY apps/api/pyproject.toml ./
COPY apps/api/cairn ./cairn
# Editable, so the engine finds /srv/packs and /srv/eval the same way it does in the repository
RUN pip install --no-cache-dir -e .
COPY packs /srv/packs
COPY eval/results.json /srv/eval/results.json
RUN mkdir /srv/data && chown cairn /srv/data
USER cairn
ENV PORT=8000 PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn cairn.server:app --host 0.0.0.0 --port ${PORT}"]
