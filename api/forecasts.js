const { createFeedHandler } = require("./feed-page");

const MONTHLY_FORECAST_RE = /^астрологический прогноз на(?:\s|$)|^прогноз на месяц(?:\s|$)|месячн/u;
const WEEKLY_FORECAST_RE = /^прогноз на неделю(?:\s|$)|недельн/u;

function normalizeTitle(value) {
  return String(value || "").trim().toLowerCase();
}

function isForecastPost(post) {
  if (!post) return false;
  if (post.type === "daily_forecast") return true;

  const title = normalizeTitle(post.title);
  return WEEKLY_FORECAST_RE.test(title) || MONTHLY_FORECAST_RE.test(title);
}

function getPostTimestamp(post) {
  const value = post?.publishedAt || post?.createdAt || post?.scheduledFor || "";
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function getForecastKind(post) {
  if (!post) return "";
  if (post.type === "daily_forecast") return "daily";

  const title = normalizeTitle(post.title);
  if (WEEKLY_FORECAST_RE.test(title)) return "weekly";
  if (MONTHLY_FORECAST_RE.test(title)) return "monthly";

  return "";
}

function partitionForecastPosts(posts) {
  const featured = [];
  const usedIds = new Set();

  for (const kind of ["daily", "weekly", "monthly"]) {
    const match = posts.find((post) => getForecastKind(post) === kind && !usedIds.has(post.id));
    if (!match) continue;

    usedIds.add(match.id);
    featured.push({
      ...match,
      featuredLabel:
        kind === "daily"
          ? "Прогноз на день"
          : kind === "weekly"
            ? "Прогноз на неделю"
            : "Прогноз на месяц",
    });
  }

  return {
    featured,
    archive: posts.filter((post) => !usedIds.has(post.id)),
  };
}

module.exports = createFeedHandler({
  type: "",
  limit: 300,
  path: "/forecasts.html",
  breadcrumb: "Прогнозы",
  title: "Прогнозы Ники Литвиновой — ежедневные, недельные и месячные ориентиры",
  description: "На одной странице собраны все опубликованные прогнозы Ники Литвиновой: ежедневные ориентиры, недельные разборы и месячные астрологические акценты.",
  heroImage: "/assets/img/sChEP.jpg?v=20260504-opt1",
  heroPosition: "50% 20%",
  heroClass: "feed-hero-visual--wide",
  heroHeading: "Все опубликованные прогнозы — в одном месте",
  afterFeedLead: "Здесь собраны все опубликованные прогнозы Ники: ежедневные ориентиры, недельные акценты и прогнозы на месяц без лишнего шума.",
  featuredLayout: "forecast-triptych",
  archiveAccordion: true,
  feedEyebrow: "Архив",
  feedHeading: "Предыдущие прогнозы",
  emptyTitle: "Прогнозы скоро появятся",
  emptyText: "Новые ежедневные, недельные и месячные прогнозы будут автоматически появляться здесь.",
  filterPosts: (post) => isForecastPost(post),
  sortPosts: (left, right) => getPostTimestamp(right) - getPostTimestamp(left),
  partitionPosts: (posts) => partitionForecastPosts(posts),
});
