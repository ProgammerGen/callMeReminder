FROM alpine:3.18

RUN apk add --no-cache sqlite

VOLUME ["/data"]

WORKDIR /data

# Ensure DB file exists; backend will create tables on startup
RUN touch /data/reminders.db || true

CMD ["sh", "-c", "mkdir -p /data && touch /data/reminders.db && tail -f /dev/null"]
