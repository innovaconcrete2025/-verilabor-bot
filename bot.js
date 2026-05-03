const TelegramBot = require("node-telegram-bot-api");
const { TELEGRAM_TOKEN } = require("./config");

const bot = new TelegramBot(TELEGRAM_TOKEN, { polling: true });

bot.on("polling_error", (err) => {
  console.error("[bot] polling_error", err.code || "", err.message || err);
});

bot.on("webhook_error", (err) => {
  console.error("[bot] webhook_error", err.code || "", err.message || err);
});

bot.on("error", (err) => {
  console.error("[bot] error", err.message || err);
});

module.exports = bot;
