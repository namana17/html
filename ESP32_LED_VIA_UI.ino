#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* ssid = "WIFI_NAME";
const char* password = "WIFI_PASSWORD";

String serverURL = "http://192.168.29.63:5000/update";

#define LED_PIN 2

// ===== TIMER =====
hw_timer_t *timer = NULL;
volatile bool sendFlag = false;

// Track last state
String lastLedState = "";

// ISR (DO NOT put heavy code here)
void IRAM_ATTR onTimer() {
  sendFlag = true;
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);

  Serial.println("System Starting...");

  // WiFi connect
  WiFi.begin(ssid, password);
  Serial.print("Connecting");

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nConnected!");
  Serial.print("ESP32 IP: ");
  Serial.println(WiFi.localIP());

  // ===== TIMER SETUP (ESP32 Core v3) =====
  timer = timerBegin(1000000); // 1 MHz

  timerAttachInterrupt(timer, &onTimer);

  timerWrite(timer, 0);

  timerAlarm(timer, 1000000, true, 0); // 1 second
}

void loop() {

  if (sendFlag) {
    sendFlag = false;

    if (WiFi.status() == WL_CONNECTED) {
      HTTPClient http;

      http.begin(serverURL);
      http.addHeader("Content-Type", "application/json");

      String jsonData = "{\"sensor\":\"ok\"}";

      int code = http.POST(jsonData);

      if (code > 0) {
        String response = http.getString();

        // ===== PARSE JSON =====
        DynamicJsonDocument doc(1024);
        DeserializationError error = deserializeJson(doc, response);

        if (!error) {
          String led = doc["led"];

          // Update LED
          if (led == "ON") {
            digitalWrite(LED_PIN, HIGH);
          } else {
            digitalWrite(LED_PIN, LOW);
          }

          // 🔥 Print ONLY when state changes
          if (led != lastLedState) {
            Serial.print("LED : ");
            Serial.println(led);

            lastLedState = led;
          }
        } else {
          Serial.println("JSON Parse Error");
        }

      } else {
        Serial.print("HTTP Error: ");
        Serial.println(code);
      }

      http.end();
    } else {
      Serial.println("WiFi Disconnected");
    }
  }
}