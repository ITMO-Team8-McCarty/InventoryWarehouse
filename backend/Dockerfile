FROM golang:1.26-alpine AS build
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY cmd ./cmd
COPY internal ./internal
COPY migrations ./migrations
RUN CGO_ENABLED=0 go build -trimpath -o /server ./cmd

FROM alpine:3.23
WORKDIR /app
COPY --from=build /server ./server
COPY migrations/*.up.sql ./migrations/
USER 65532:65532
CMD ["./server"]
