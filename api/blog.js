const { createFeedHandler } = require("./feed-page");

const FORECAST_RE = /^прогноз на неделю(?:\s|$)|^астрологический прогноз на(?:\s|$)|^прогноз на месяц(?:\s|$)|недельн|месячн/u;

function cleanTitle(value) {
  const text = String(value || "");
  if (!/[ГђГ‘]|\u00c2|\u00e2|\u0080|\u0094/.test(text)) return text;

  try {
    return Buffer.from(text, "latin1").toString("utf8");
  } catch (error) {
    return text;
  }
}

function isForecastTitle(value) {
  return FORECAST_RE.test(cleanTitle(value).trim().toLowerCase());
}

module.exports = createFeedHandler({
  type: "regular",
  limit: 300,
  path: "/blog.html",
  breadcrumb: "Блог",
  title: "Блог Ники Литвиновой — астрологические заметки и разборы",
  description: "Посты Ники Литвиновой о транзитах, отношениях, карьере, периодах и вопросах, с которыми приходят на консультации. Без ежедневных прогнозов — только непрогнозные материалы.",
  heroImage: "/assets/img/Hero_blog.png?v=20260504-r1",
  heroPosition: "50% 50%",
  heroHeading: "Мой астроблог, короткие статьи",
  afterFeedLead: "Здесь собраны непрогнозные публикации: наблюдения о периодах, отношениях, карьере, выборе времени и частых вопросах, с которыми приходят на консультации.",
  feedEyebrow: "",
  feedHeading: "",
  emptyTitle: "Новые заметки скоро появятся",
  emptyText: "Здесь автоматически появляются только непрогнозные публикации Ники: разборы, наблюдения и астрологические заметки.",
  filterPosts: (post) => post?.type === "regular" && !isForecastTitle(post?.title)
});
