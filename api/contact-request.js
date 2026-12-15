const TELEGRAM_API_BASE = "https://api.telegram.org";

function sanitize(value, maxLength) {
  return String(value || "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, maxLength);
}

function escapeTelegramText(value) {
  return String(value || "").replace(/[<>]/g, "");
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }

  return new Promise((resolve, reject) => {
    let raw = "";

    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error("PAYLOAD_TOO_LARGE"));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (!raw) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(new Error("INVALID_JSON"));
      }
    });

    req.on("error", reject);
  });
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const botToken = String(process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = String(process.env.TELEGRAM_CHAT_ID || "").trim();

  if (!botToken || !chatId) {
    res.status(500).json({ ok: false, error: "Telegram is not configured" });
    return;
  }

  let payload;
  try {
    payload = await readJsonBody(req);
  } catch (error) {
    if (error.message === "PAYLOAD_TOO_LARGE") {
      res.status(413).json({ ok: false, error: "Payload too large" });
      return;
    }

    res.status(400).json({ ok: false, error: "Invalid request body" });
    return;
  }

  const contact = sanitize(payload.contact, 600);
  const name = sanitize(payload.name, 120);
  const question = sanitize(payload.question, 1800);
  const sourcePage = sanitize(payload.sourcePage || req.headers.referer || "", 400);

  if (!contact || !name || !question) {
    res.status(400).json({ ok: false, error: "Заполните все поля формы." });
    return;
  }

  const submittedAt = new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: "Europe/Moscow",
  }).format(new Date());

  const message = [
    "Новая заявка с сайта litvinovaastro.ru",
    "",
    `Имя: ${escapeTelegramText(name)}`,
    `Способ связи: ${escapeTelegramText(contact)}`,
    "",
    "Кратко вопрос:",
    escapeTelegramText(question),
    "",
    `Страница: ${escapeTelegramText(sourcePage || "не указана")}`,
    `Время: ${submittedAt} (МСК)`,
  ].join("\n");

  try {
    const telegramResponse = await fetch(`${TELEGRAM_API_BASE}/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        disable_web_page_preview: true,
      }),
    });

    const telegramPayload = await telegramResponse.json().catch(() => ({}));
    if (!telegramResponse.ok || telegramPayload.ok === false) {
      res.status(502).json({
        ok: false,
        error: "Telegram rejected the message",
      });
      return;
    }

    res.status(200).json({ ok: true });
  } catch (error) {
    res.status(500).json({ ok: false, error: "Telegram request failed" });
  }
};
