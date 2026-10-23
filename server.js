const express = require("express");

const app = express();
app.use(express.json());
app.use(express.text());

const PORT = Number(process.env.PORT) || 8082;
const ESP32_TIMEOUT_MS = 7000;

let ledState = "OFF";
let temperature = "--";
let humidity = "--";
let lastSeen = 0;

function isESP32Connected() {
  return Date.now() - lastSeen < ESP32_TIMEOUT_MS;
}

app.get("/", (req, res) => {
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ESP32 LED Control</title>
  <style>
    body { max-width: 720px; margin: 40px auto; padding: 0 18px; font-family: Arial, sans-serif; text-align: center; }
    .panel { border: 1px solid #ddd; border-radius: 14px; padding: 24px; }
    button { padding: 12px 24px; margin: 8px; border: 0; border-radius: 8px; cursor: pointer; font-size: 1rem; }
    button:disabled { opacity: .45; cursor: not-allowed; }
    #status { font-weight: bold; }
    .muted { color: #555; }
  </style>
</head>
<body>
  <h1>ESP32 Web-Based LED Control</h1>
  <div class="panel">
    <p>ESP32 status: <span id="status">Waiting for device…</span></p>
    <h2>LED: <span id="state">OFF</span></h2>
    <button id="onBtn" onclick="setLED('on')" disabled>Turn ON</button>
    <button id="offBtn" onclick="setLED('off')" disabled>Turn OFF</button>
    <p id="message" class="muted">Waiting for ESP32 sensor updates.</p>
    <p id="temp">Temperature: --</p>
    <p id="hum">Humidity: --</p>
  </div>
  <script>
    const statusEl = document.getElementById("status");
    const stateEl = document.getElementById("state");
    const onBtn = document.getElementById("onBtn");
    const offBtn = document.getElementById("offBtn");
    const messageEl = document.getElementById("message");

    const events = new EventSource("/events");
    events.onmessage = (event) => {
      const data = JSON.parse(event.data);
      statusEl.textContent = data.connected ? "Connected" : "Disconnected";
      stateEl.textContent = data.led;
      document.getElementById("temp").textContent = "Temperature: " + data.temp;
      document.getElementById("hum").textContent = "Humidity: " + data.hum;
      onBtn.disabled = !data.connected;
      offBtn.disabled = !data.connected;
    };
    events.onerror = () => {
      messageEl.textContent = "Dashboard connection interrupted; retrying…";
    };

    async function setLED(value) {
      try {
        const response = await fetch("/set?led=" + encodeURIComponent(value));
        if (!response.ok) throw new Error("Request failed");
        messageEl.textContent = "LED command sent: " + value.toUpperCase();
      } catch (error) {
        messageEl.textContent = "Could not send LED command. Check the server connection.";
      }
    }
  </script>
</body>
</html>`);
});

// Web UI calls this endpoint. The ESP32 should poll /state to read the requested LED state.
app.get("/set", (req, res) => {
  const requested = String(req.query.led || "").toLowerCase();
  if (!["on", "off"].includes(requested)) {
    return res.status(400).json({ error: "Use /set?led=on or /set?led=off" });
  }

  ledState = requested.toUpperCase();
  console.log("LED command:", ledState);
  res.json({ led: ledState });
});

// ESP32 can poll this endpoint to get the latest requested LED state.
app.get("/state", (req, res) => {
  res.json({ led: ledState });
});

// ESP32 posts its latest sensor readings here. This also marks the device connected.
app.post("/update", (req, res) => {
  lastSeen = Date.now();
  const body = typeof req.body === "string"
    ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })()
    : (req.body || {});

  if (body.temp !== undefined) temperature = body.temp;
  if (body.hum !== undefined) humidity = body.hum;

  console.log("ESP32 update:", { temp: temperature, hum: humidity });
  res.json({ led: ledState });
});

// Server-Sent Events keep the browser dashboard updated.
app.get("/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const interval = setInterval(() => {
    const connected = isESP32Connected();
    res.write("data: " + JSON.stringify({
      led: connected ? ledState : "OFF",
      temp: connected ? temperature : "--",
      hum: connected ? humidity : "--",
      connected
    }) + "\\n\\n");
  }, 1000);

  req.on("close", () => clearInterval(interval));
});

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT} on this computer`);
});
