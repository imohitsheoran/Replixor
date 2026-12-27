FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends binutils ca-certificates python3 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY worker.py /app/worker.py
ENV PYTHONUNBUFFERED=1
USER 65532:65532
ENTRYPOINT ["python3","/app/worker.py"]
