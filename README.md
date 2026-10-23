# ESP32 Web-Based LED Control

A Node.js/Express web dashboard for requesting LED ON/OFF commands for an ESP32. The dashboard also displays the latest temperature and humidity values posted by the ESP32.

## Features

- Web interface with ON and OFF buttons
- `GET /set?led=on` and `GET /set?led=off` endpoints to set the requested LED state
- `GET /state` endpoint for the ESP32 to poll the requested LED state
- `POST /update` endpoint for ESP32 status and optional temperature/humidity readings
- Server-Sent Events (`/events`) to refresh the browser dashboard
- Device status is considered connected when an update was received within the last 7 seconds

## Requirements

- Node.js (LTS recommended)
- ESP32 firmware that sends periodic POST requests to `/update` and polls `/state`

## Run locally

1. Install Node.js.
2. Open a terminal in this folder.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the server:

   ```bash
   npm start
   ```

5. Open `http://localhost:8082` in your browser.

To use another port, set the `PORT` environment variable before starting the server.

## ESP32 API contract

### Send device updates

`POST /update` with JSON, for example:

```json
{
  "temp": 26.5,
  "hum": 61
}
```

The server responds with the current requested LED state:

```json
{
  "led": "ON"
}
```

### Read the requested LED state

`GET /state` returns:

```json
{
  "led": "ON"
}
```

The ESP32 firmware must request `/state` (or read the `led` response from `/update`) and physically set the GPIO pin. The Node.js server itself cannot directly change the ESP32 GPIO without firmware communication.

### Request LED state from the browser/API

- `GET /set?led=on`
- `GET /set?led=off`

## Important

- This repository contains the server/dashboard side only. You still need compatible ESP32 firmware that communicates with these endpoints.
- The original source also showed temperature/humidity dashboard features; this project keeps those readings as supporting device status.
- Do not commit passwords, tokens, or private `.env` files.

## Author

Namana P Chowdri
