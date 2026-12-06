const value = process.env.CAPACITOR_SERVER_URL;

if (!value) {
  console.error(
    "Set CAPACITOR_SERVER_URL to the deployed app URL before syncing Android.",
  );
  process.exit(1);
}

let serverUrl;
try {
  serverUrl = new URL(value);
} catch {
  console.error("CAPACITOR_SERVER_URL must be a valid absolute URL.");
  process.exit(1);
}

if (!["http:", "https:"].includes(serverUrl.protocol)) {
  console.error("CAPACITOR_SERVER_URL must use HTTP or HTTPS.");
  process.exit(1);
}

if (serverUrl.protocol === "http:" && serverUrl.hostname === "localhost") {
  console.error(
    "An Android device cannot reach the development computer via localhost. Use its LAN IP address.",
  );
  process.exit(1);
}
