const WORKER_ORIGIN = "https://codex-worker-deploy.codex-worker-deploy.workers.dev";
const SITE_ORIGIN = "https://litvinovaastro.ru";
const TELEGRAM_URL = "https://t.me/NLitva9";
const ZODIAC_ORDER = ["Овен", "Телец", "Близнецы", "Рак", "Лев", "Дева", "Весы", "Скорпион", "Стрелец", "Козерог", "Водолей", "Рыбы"];
const ZODIAC_INDEX = new Map(ZODIAC_ORDER.map((sign, index) => [sign, index]));
const DAILY_SITE_PLUS_EXTRAS = [
  "Если не распыляться, из этого можно собрать очень хороший и заметный результат.",
  "День особенно поддерживает инициативу, которую вы давно откладывали до более удачного момента.",
  "Лучше всего работают те шаги, где вы не ждёте идеальных условий, а просто входите в процесс.",
  "Хороший момент, чтобы мягко проявиться, договориться о важном или продвинуть дело дальше.",
  "Чем спокойнее и точнее будет ваш темп, тем ощутимее окажется отдача от этого дня."
];
const DAILY_SITE_CAUTION_EXTRAS = [
  "Здесь важнее не скорость, а аккуратность: лишний импульс может только запутать ситуацию.",
  "Лучше дать себе небольшую паузу перед ответом, особенно если тема задевает эмоции или деньги.",
  "Самый безопасный ход сегодня — не форсировать разговор и не делать выводы на первом импульсе.",
  "Полезно сбавить темп и не тянуть на себе лишнее: бережность здесь сработает лучше давления.",
  "Если не обострять и не спорить из принципа, день пройдёт заметно ровнее и спокойнее."
];
const DAILY_SITE_NEUTRAL_LINES = [
  "День без резких перекосов, но многое зависит от внутреннего темпа. Лучше выбирать понятные задачи и не разбрасываться вниманием.",
  "Фон достаточно ровный, если не пытаться ускорить всё сразу. Хорошо заниматься тем, что требует собранности, но без жёсткого нажима.",
  "День скорее про настройку, чем про рывок. Полезно идти по плану и держать фокус на том, что действительно важно именно сегодня.",
  "Многое сложится спокойнее, если убрать лишнюю суету. Лучше работать через простые решения, ясные договорённости и аккуратный ритм.",
  "День просит не драматизировать мелочи и не распылять силы. Чем трезвее взгляд на задачи, тем легче получится пройти основные дела."
];

function createFeedHandler(config) {
  return async function handler(req, res) {
    let posts = await loadPosts(config);

    if (typeof config.filterPosts === "function") {
      posts = posts.filter((post, index) => config.filterPosts(post, index, posts));
    }

    if (typeof config.sortPosts === "function") {
      posts = posts.slice().sort(config.sortPosts);
    }

    if (config.limit && posts.length > config.limit) {
      posts = posts.slice(0, config.limit);
    }

    const partition = typeof config.partitionPosts === "function"
      ? config.partitionPosts(posts)
      : { featured: [], archive: posts };

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=3600");
    res.status(200).send(renderPage(partition, config));
  };
}

async function loadPosts(config) {
  if (typeof config.getPosts === "function") {
    const posts = await config.getPosts();
    return Array.isArray(posts) ? posts : [];
  }

  const data = await fetchPosts(config.type, config.limit || 300);
  return Array.isArray(data.posts) ? data.posts : [];
}

async function fetchPosts(type, limit) {
  try {
    const params = new URLSearchParams({ limit: String(limit || 300) });
    if (type) params.set("type", type);
    const response = await fetch(`${WORKER_ORIGIN}/api/blog-posts?${params.toString()}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!response.ok) return { posts: [] };
    return await response.json();
  } catch (error) {
    return { posts: [] };
  }
}

function renderPage(partition, config) {
  const featuredPosts = Array.isArray(partition?.featured) ? partition.featured.filter(Boolean) : [];
  const archivePosts = Array.isArray(partition?.archive) ? partition.archive.filter(Boolean) : [];
  const cards = archivePosts.length > 0
    ? archivePosts
      .map((post, index) => renderPostCard(post, index, {
        isFeatured: false,
        collapsible: Boolean(config.archiveAccordion),
      }))
      .join("\n")
    : renderEmptyState(config);
  const itemListJson = renderItemListJson([...featuredPosts, ...archivePosts], config.path);
  const siblingCta = config.siblingHref && config.siblingLabel
    ? `<a class="button button-whatis" href="${escapeHtmlAttr(config.siblingHref)}">${escapeHtml(config.siblingLabel)}</a>`
    : "";
  const heroMarkup = config.heroImage
    ? renderIllustratedHero(config)
    : renderTextHero(config);
  const featuredMarkup = renderFeaturedSection(featuredPosts, config);
  const afterFeedLead = config.afterFeedLead
    ? `<section class="section">
      <div class="container">
        <div class="page-hero-textonly page-hero-textonly-center blog-intro-plain">
          <p class="lead">${escapeHtml(config.afterFeedLead)}</p>
        </div>
      </div>
    </section>`
    : "";
  const feedHeadingMarkup = config.feedHeading
    ? `<div>
            ${config.feedEyebrow ? `<span class="eyebrow">${escapeHtml(config.feedEyebrow)}</span>` : ""}
            <h2>${escapeHtml(config.feedHeading)}</h2>
          </div>`
    : `${config.feedEyebrow ? `<div><span class="eyebrow">${escapeHtml(config.feedEyebrow)}</span></div>` : "<div></div>"}`;
  const hasFeedHead = Boolean(config.feedHeading || config.feedEyebrow || siblingCta);

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta name="zen-verification" content="6MKt3e7hykShf9g1ZgGU7RtaLP7LsDk9084xU6bQhUa6gi2Ui7pPH8F4SK9TJw4N" />
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="format-detection" content="telephone=no">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png">
  <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <title>${escapeHtml(config.title)}</title>
  <meta name="description" content="${escapeHtml(config.description)}">
  <link rel="canonical" href="${SITE_ORIGIN}${config.path}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE_ORIGIN}${config.path}">
  <meta property="og:title" content="${escapeHtml(config.title)}">
  <meta property="og:description" content="${escapeHtml(config.description)}">
  <meta property="og:image" content="${SITE_ORIGIN}/assets/img/og-social.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${SITE_ORIGIN}/assets/img/og-social.jpg">
  <meta name="theme-color" content="#3147a8">
  <link rel="preload" href="/assets/fonts/montserrat-cyr.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/cormorant-cyr.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/css/styles.css?v=20261215-r1">
  <script defer src="/assets/js/site.js?v=20261215-r1"></script>
  <script type="application/ld+json">${renderCollectionJson(config)}</script>
  ${itemListJson ? `<script type="application/ld+json">${itemListJson}</script>` : ""}
    <!-- Google Tag Manager -->
  <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
  new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
  j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
  'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
  })(window,document,'script','dataLayer','GTM-P6V56KG5');</script>
  <!-- End Google Tag Manager -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-DF0RGMKJ0Z"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-DF0RGMKJ0Z');
  </script>
</head>
<body>
  <!-- Google Tag Manager (noscript) -->
  <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-P6V56KG5"
  height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
  <!-- End Google Tag Manager (noscript) -->
  <script type="text/javascript">
    (function(m,e,t,r,i,k,a){
        m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
        m[i].l=1*new Date();
        for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
        k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
    })(window, document,'script','https://mc.yandex.ru/metrika/tag.js?id=108429016', 'ym');
    ym(108429016, 'init', {ssr:true, webvisor:true, clickmap:true, ecommerce:"dataLayer", referrer: document.referrer, url: location.href, accurateTrackBounce:true, trackLinks:true});
  </script>
  <noscript><div><img src="https://mc.yandex.ru/watch/108429016" style="position:absolute; left:-9999px;" alt="" /></div></noscript>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/" aria-label="Ника Литвинова — главная">
        <img width="160" height="160" src="/assets/img/logo.webp" alt="Логотип Ники Литвиновой">
        <span class="brand-copy"><span class="brand-title">Ника Литвинова</span><h2 class="brand-subtitle">Астролог онлайн</h2></span>
      </a>
      <button class="menu-toggle" data-menu-toggle aria-expanded="false" aria-controls="site-nav">
        <span aria-hidden="true"></span><span class="sr-only">Открыть меню</span>
      </button>
      <nav class="site-nav" id="site-nav" data-nav aria-label="Основная навигация">
        <ul>
          
          <li><a href="/about.html">Обо мне</a></li>
          <li><a href="/services.html">Услуги</a></li>
          <li><a href="/blog.html"${config.path === "/blog.html" ? ' aria-current="page"' : ""}>Блог</a></li>
          <li><a href="/forecasts.html"${config.path === "/forecasts.html" ? ' aria-current="page"' : ""}>Прогнозы</a></li>
          <li><a href="/articles.html">Статьи</a></li>
          <li><a href="/links.html">Контакты</a></li>
        </ul>
        <a class="button" href="${TELEGRAM_URL}" target="_blank" rel="noopener">Написать в Telegram</a>
      </nav>
      <a class="header-phone" href="tel:+79153315250">+7 915 331-52-50</a>
      <a class="button header-cta" href="${TELEGRAM_URL}" target="_blank" rel="noopener">Написать</a>
    </div>
  </header>

  <main>
    ${heroMarkup}
    ${featuredMarkup}

    <section class="section blog-feed-section">
      <div class="container">
        ${hasFeedHead ? `<div class="blog-feed-head">
          ${feedHeadingMarkup}
          ${siblingCta}
        </div>` : ""}
        <div class="mini-blog-grid">
          ${cards}
        </div>
      </div>
    </section>
    ${afterFeedLead}
  </main>

  <footer class="site-footer" id="site-footer">
    <div class="container footer-grid">
      <div>
        <p class="footer-meta">Астрологические консультации онлайн по всему миру на русском языке. Без запугивания, с ясной интерпретацией и опорой на вашу карту.</p>
      </div>
      <div class="footer-links">
        <h3>Контакты астролога онлайн</h3>
        <a href="tel:+79153315250">+7 915 331-52-50</a>
        <a href="${TELEGRAM_URL}" target="_blank" rel="noopener">Telegram @NLitva9</a>
        <a href="https://instagram.com/litvinova317" target="_blank" rel="noopener">Instagram* @litvinova317</a>
        <span class="footer-meta footer-note">* Instagram — продукт компании Meta, деятельность которой по решению суда признана в РФ экстремистской и запрещена</span><a class="footer-privacy" href="privacy.html">Политика конфиденциальности</a><span class="footer-meta">© <span data-current-year></span> Ника Литвинова</span>
      </div>
    </div>
  </footer>
</body>
</html>`;
}

function renderTextHero(config) {
  return `<section class="page-hero">
      <div class="container">
        <nav class="breadcrumbs" aria-label="Хлебные крошки">
          <ol>
            
            <li><a href="/">Главная</a></li>
            
            <li>${escapeHtml(config.breadcrumb)}</li>
          </ol>
        </nav>
        <div class="page-hero-textonly page-hero-textonly-center blog-intro-plain">
          ${config.heading ? `<h1>${escapeHtml(config.heading)}</h1>` : ""}
          ${config.lead ? `<p class="lead">${escapeHtml(config.lead)}</p>` : ""}
        </div>
      </div>
    </section>`;
}

function renderIllustratedHero(config) {
  const heroHeading = config.heroHeading || config.heading || "";
  const heroStyle = [
    `--feed-hero-image: url('${escapeHtmlAttr(config.heroImage)}')`,
    `--feed-hero-position: ${escapeHtmlAttr(config.heroPosition || "center center")}`
  ].join("; ");
  return `<section class="page-hero">
      <div class="container">
        <nav class="breadcrumbs" aria-label="Хлебные крошки">
          <ol>
            
            <li><a href="/">Главная</a></li>
            
            <li>${escapeHtml(config.breadcrumb)}</li>
          </ol>
        </nav>
        <div class="feed-hero-visual${config.heroClass ? ` ${escapeHtmlAttr(config.heroClass)}` : ""}" style="${heroStyle};">
          <div class="feed-hero-visual__overlay">
            ${config.heroEyebrow ? `<span class="eyebrow eyebrow-light">${escapeHtml(config.heroEyebrow)}</span>` : ""}
            ${heroHeading ? `<h1 class="feed-hero-visual__title">${escapeHtml(heroHeading)}</h1>` : ""}
          </div>
        </div>
      </div>
    </section>`;
}

function renderFeaturedSection(posts, config) {
  if (!posts.length || config.featuredLayout !== "forecast-triptych") return "";

  return `<section class="section forecast-current-section">
      <div class="container">
        <div class="forecast-current-grid">
          ${posts.map((post, index) => renderFeaturedForecastCard(post, index, config)).join("\n")}
        </div>
      </div>
    </section>`;
}

function renderFeaturedForecastCard(post, index, config = {}) {
  const imageUrl = normalizeImageUrl(post.imageUrl);
  const date = formatDate(post.publishedAt || post.createdAt);
  const title = getFeaturedForecastCardTitle(post, config);
  const text = stripBlogCta(cleanBlogText(post.text || post.caption || "")).trim();
  const cardClass = post.cardClass ? ` ${escapeHtmlAttr(post.cardClass)}` : "";
  const metaLabel = post.featuredLabel || postTypeLabel(post);
  const headingTag = getFeaturedForecastHeadingTag(post, config);

  return `<article class="card mini-blog-card forecast-current-card${cardClass}" id="${escapeHtmlAttr(post.id || `featured-post-${index}`)}">
    <div class="mini-blog-content">
      <div class="mini-blog-meta">
        <span>${escapeHtml(metaLabel)}</span>
        ${date ? `<time datetime="${escapeHtmlAttr(toIsoDate(post.publishedAt || post.createdAt))}">${escapeHtml(date)}</time>` : ""}
      </div>
      <${headingTag}>${escapeHtml(title)}</${headingTag}>
      <div class="mini-blog-text">${formatText(text, post)}</div>
    </div>
    ${imageUrl ? `<figure class="mini-blog-image forecast-current-image${post.imageClass ? ` ${escapeHtmlAttr(post.imageClass)}` : ""}"><img src="${escapeHtmlAttr(imageUrl)}" alt="${escapeHtmlAttr(title)}" loading="${index === 0 ? "eager" : "lazy"}" decoding="async"${needsCrossOrigin(imageUrl) ? ' crossorigin="anonymous"' : ""}></figure>` : ""}
  </article>`;
}

function getFeaturedForecastHeadingTag(post, config) {
  if (config?.path === "/forecasts.html" && getForecastKind(post) === "daily") {
    return "h1";
  }

  return "h2";
}

function getFeaturedForecastCardTitle(post, config) {
  if (config?.path !== "/forecasts.html") {
    return cleanBlogText(post.title || getDefaultTitle(post));
  }

  const kind = getForecastKind(post);
  if (kind === "daily") return "Астрологический прогноз на день";
  if (kind === "weekly") return "Астрологический прогноз на неделю";
  if (kind === "monthly") return "Астрологический прогноз на месяц";

  return cleanBlogText(post.title || getDefaultTitle(post));
}

function renderPostCard(post, index, options = {}) {
  const imageUrl = normalizeImageUrl(post.imageUrl);
  const date = formatDate(post.publishedAt || post.createdAt);
  const title = cleanBlogText(post.title || getDefaultTitle(post));
  const text = stripBlogCta(cleanBlogText(post.text || post.caption || "")).trim();
  const isFeatured = typeof options.isFeatured === "boolean" ? options.isFeatured : index === 0;
  const collapsible = Boolean(options.collapsible);
  const titleMarkup = post.url
    ? `<a href="${escapeHtmlAttr(post.url)}">${escapeHtml(title)}</a>`
    : escapeHtml(title);
  const cardClass = post.cardClass ? ` ${escapeHtmlAttr(post.cardClass)}` : "";
  const cardId = post.id || `post-${index}`;

  if (collapsible) {
    const panelId = `${cardId}-panel`;
    const metaMarkup = `<div class="mini-blog-meta">
        <span>${escapeHtml(postTypeLabel(post))}</span>
        ${date ? `<time datetime="${escapeHtmlAttr(toIsoDate(post.publishedAt || post.createdAt))}">${escapeHtml(date)}</time>` : ""}
      </div>`;

    return `<article class="card mini-blog-card mini-blog-card--forecast-collapsible${cardClass}" id="${escapeHtmlAttr(cardId)}" data-forecast-card data-forecast-original-index="${index}">
    ${imageUrl ? `<figure class="mini-blog-image${post.imageClass ? ` ${escapeHtmlAttr(post.imageClass)}` : ""}"><img src="${escapeHtmlAttr(imageUrl)}" alt="${escapeHtmlAttr(title)}" loading="lazy" decoding="async"${needsCrossOrigin(imageUrl) ? ' crossorigin="anonymous"' : ""}></figure>` : ""}
    <div class="mini-blog-content">
      <div class="forecast-card-heading">
        <h2>${titleMarkup}</h2>
        <button class="forecast-card-toggle" type="button" aria-expanded="false" aria-controls="${escapeHtmlAttr(panelId)}" aria-label="Показать прогноз" data-forecast-toggle>
          <span class="forecast-card-toggle__icon" aria-hidden="true">↓</span>
        </button>
      </div>
      <div class="forecast-card-panel" id="${escapeHtmlAttr(panelId)}" aria-hidden="true" data-forecast-panel>
        <div class="forecast-card-panel__inner">
          <div class="forecast-card-panel__content">
            ${metaMarkup}
            <div class="mini-blog-text">${formatText(text, post)}</div>
          </div>
        </div>
      </div>
    </div>
  </article>`;
  }

  return `<article class="card mini-blog-card${isFeatured ? " mini-blog-card-featured" : ""}${cardClass}" id="${escapeHtmlAttr(cardId)}">
    ${imageUrl ? `<figure class="mini-blog-image${post.imageClass ? ` ${escapeHtmlAttr(post.imageClass)}` : ""}"><img src="${escapeHtmlAttr(imageUrl)}" alt="${escapeHtmlAttr(title)}" loading="${isFeatured ? "eager" : "lazy"}" decoding="async"${needsCrossOrigin(imageUrl) ? ' crossorigin="anonymous"' : ""}></figure>` : ""}
    <div class="mini-blog-content">
      <div class="mini-blog-meta">
        <span>${escapeHtml(postTypeLabel(post))}</span>
        ${date ? `<time datetime="${escapeHtmlAttr(toIsoDate(post.publishedAt || post.createdAt))}">${escapeHtml(date)}</time>` : ""}
      </div>
      <h2>${titleMarkup}</h2>
      <div class="mini-blog-text">${formatText(text, post)}</div>
    </div>
  </article>`;
}

function renderEmptyState(config) {
  return `<article class="card mini-blog-empty">
    <span class="eyebrow">Лента подключена</span>
    <h2>${escapeHtml(config.emptyTitle || "Публикации скоро появятся")}</h2>
    <p>${escapeHtml(config.emptyText || "Новые публикации появятся здесь автоматически, как только выйдет следующий пост.")}</p>
  </article>`;
}

function renderCollectionJson(config) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: config.title,
    description: config.description,
    url: `${SITE_ORIGIN}${config.path}`,
    inLanguage: "ru",
    publisher: {
      "@type": "Person",
      name: "Ника Литвинова",
      jobTitle: "Астролог",
      image: `${SITE_ORIGIN}/assets/img/og-social.jpg`,
    },
  });
}

function renderItemListJson(posts, path) {
  if (!posts.length) return "";
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: posts.slice(0, 50).map((post, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${SITE_ORIGIN}${path}#${post.id || `post-${index}`}`,
      name: post.title || getDefaultTitle(post),
    })),
  });
}

function cleanBlogText(value) {
  const text = String(value || "");
  if (!looksLikeMojibake(text)) return text;

  try {
    return Buffer.from(text, "latin1").toString("utf8");
  } catch (error) {
    return text;
  }
}

function looksLikeMojibake(text) {
  return /[ГђГ‘]|\u00c2|\u00e2|\u0080|\u0094/.test(text);
}

function stripBlogCta(text) {
  return String(text || "")
    .replace(/(?:https?:\/\/)?\bnikalitvinova\.vercel\.app\b(?![.-])/gi, (address) =>
      address.includes("://") ? SITE_ORIGIN : new URL(SITE_ORIGIN).hostname
    )
    .replace(/\n*\s*Консультации онлайн по всему миру,\s*на русском языке\.\s*/giu, "\n")
    .replace(/\n*\s*Telegram:\s*@NLitva9\s*$/giu, "")
    .replace(/\n*\s*Запись на консультацию:\s*t\.me\/NLitva9\s*$/giu, "")
    .replace(/\n*\s*https?:\/\/t\.me\/\S+\s*$/giu, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeImageUrl(imageUrl) {
  if (!imageUrl) return "";
  if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) return imageUrl;
  if (imageUrl.startsWith("/assets/")) return imageUrl;
  if (imageUrl.startsWith("assets/")) return `/${imageUrl}`;
  if (imageUrl.startsWith("/")) return `${WORKER_ORIGIN}${imageUrl}`;
  return `${WORKER_ORIGIN}/${imageUrl.replace(/^\/+/, "")}`;
}

function needsCrossOrigin(imageUrl) {
  return /^https?:\/\//i.test(imageUrl);
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function toIsoDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString();
}

function formatText(text, post) {
  const normalized = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return "";

  const siteDailyMarkup = formatSiteDailyForecastText(normalized, post);
  if (siteDailyMarkup) return siteDailyMarkup;

  const forecastMarkup = formatForecastText(normalized, post);
  if (forecastMarkup) return forecastMarkup;

  return normalized
    .split(/\n\s*\n/)
    .map((paragraph) => compactSpaces(paragraph))
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("");
}

function formatSiteDailyForecastText(text, post) {
  if (getForecastKind(post) !== "daily") return "";

  const parsed = parseDailyForecastSections(text);
  const presentSigns = new Set([...parsed.plus.keys(), ...parsed.caution.keys()]);
  const theme = extractDailyTheme(post);
  const seedSource = `${post?.scheduleRaw || post?.publishedAt || post?.createdAt || ""}|${theme || post?.title || ""}`;

  const lines = ZODIAC_ORDER.map((sign) => {
    if (parsed.plus.has(sign)) {
      const base = ensureSentence(capitalizeFirst(parsed.plus.get(sign)));
      const extra = ensureSentence(selectVariant(`${seedSource}:${sign}:plus-extra`, DAILY_SITE_PLUS_EXTRAS));
      return `<p class="forecast-line"><strong>${escapeHtml(sign)}.</strong> ${escapeHtml(`${base} ${extra}`)}</p>`;
    }

    if (parsed.caution.has(sign)) {
      const base = ensureSentence(capitalizeFirst(parsed.caution.get(sign)));
      const extra = ensureSentence(selectVariant(`${seedSource}:${sign}:caution-extra`, DAILY_SITE_CAUTION_EXTRAS));
      return `<p class="forecast-line"><strong>${escapeHtml(sign)}.</strong> ${escapeHtml(`${base} ${extra}`)}</p>`;
    }

    const neutral = selectVariant(`${seedSource}:${sign}:neutral`, DAILY_SITE_NEUTRAL_LINES).replace("{sign}", sign);
    return `<p class="forecast-line"><strong>${escapeHtml(sign)}.</strong> ${escapeHtml(neutral)}</p>`;
  }).join("");

  const summary = buildDailySummary(parsed, theme, seedSource, presentSigns);

  return `<div class="forecast-lines forecast-lines--daily">
    ${lines}
    ${summary ? `<p class="forecast-advice forecast-advice--daily"><strong>Итог дня.</strong> ${escapeHtml(summary)}</p>` : ""}
  </div>`;
}

function parseDailyForecastSections(text) {
  const plus = new Map();
  const caution = new Map();
  const freeform = new Map();
  let advice = "";
  let mode = "";

  for (const rawLine of String(text || "").split("\n")) {
    const line = compactSpaces(rawLine);
    if (!line) continue;

    const normalizedLine = line.replace(/^[^А-ЯЁа-яё]+/u, "");
    const adviceMatch = normalizedLine.match(/^совет дня[:.]?\s*(.*)$/iu);
    if (adviceMatch) {
      advice = compactSpaces(adviceMatch[1] || advice);
      mode = "advice";
      continue;
    }

    if (/сегодня в плюсе/iu.test(normalizedLine)) {
      mode = "plus";
      continue;
    }

    if (/осторожнее/iu.test(normalizedLine)) {
      mode = "caution";
      continue;
    }

    const signMatch = normalizedLine.match(/^(Овен|Телец|Близнецы|Рак|Лев|Дева|Весы|Скорпион|Стрелец|Козерог|Водолей|Рыбы)\s*[—-]\s*(.+)$/u);
    if (signMatch) {
      const [, sign, value] = signMatch;
      if (mode === "plus") plus.set(sign, value);
      else if (mode === "caution") caution.set(sign, value);
      else freeform.set(sign, value);
      continue;
    }

    if (mode === "advice") {
      advice = compactSpaces(`${advice} ${normalizedLine}`.trim());
    }
  }

  return { plus, caution, freeform, advice };
}

function extractDailyTheme(post) {
  const source = cleanBlogText(post?.topic || post?.title || "");
  const match = source.match(/:\s*(.+)$/u);
  return compactSpaces(match ? match[1] : source);
}

function buildDailySummary(parsed, theme, seedSource, presentSigns) {
  const sentences = [];

  if (theme) {
    sentences.push(`Общий фон дня: ${ensureSentence(capitalizeFirst(theme))}`);
  }

  const plusSigns = [...parsed.plus.keys()].sort(sortZodiacSigns);
  if (plusSigns.length) {
    sentences.push(`Легче и продуктивнее день раскрывается у ${joinSigns(plusSigns)}.`);
  }

  const cautionSigns = [...parsed.caution.keys()].sort(sortZodiacSigns);
  if (cautionSigns.length) {
    sentences.push(`Больше аккуратности и паузы сегодня просят ${joinSigns(cautionSigns)}.`);
  }

  if (parsed.advice) {
    sentences.push(`Главный ориентир: ${ensureSentence(parsed.advice)}`);
  } else if (presentSigns.size < ZODIAC_ORDER.length) {
    sentences.push(`Даже у спокойных знаков день лучше проживать без суеты, через понятные решения и бережный темп.`);
  }

  return compactSpaces(sentences.join(" "));
}

function formatForecastText(text, post) {
  const parsed = parseForecastText(text);
  if (!parsed.entries.length) return "";

  const adviceMarkup = parsed.advice
    ? `<p class="forecast-advice"><strong>Совет дня.</strong> ${escapeHtml(parsed.advice)}</p>`
    : "";

  return `<div class="forecast-lines${getForecastKind(post) === "daily" ? " forecast-lines--daily" : ""}">
    ${parsed.entries
      .map((entry) => `<p class="forecast-line"><strong>${escapeHtml(entry.sign)}.</strong> ${escapeHtml(entry.text)}</p>`)
      .join("")}
    ${adviceMarkup}
  </div>`;
}

function parseForecastText(text) {
  const entries = new Map();
  let advice = "";
  let adviceMode = false;

  for (const rawLine of String(text || "").split("\n")) {
    const line = compactSpaces(rawLine);
    if (!line) continue;

    const normalizedLine = line.replace(/^[^А-ЯЁа-яё]+/u, "");

    if (/^совет дня[:.]?$/iu.test(normalizedLine) || /^совет дня[:.]?\s+/iu.test(normalizedLine)) {
      const adviceInline = normalizedLine.replace(/^совет дня[:.]?\s*/iu, "").trim();
      if (adviceInline) advice = adviceInline;
      adviceMode = true;
      continue;
    }

    if (/сегодня в плюсе|осторожнее сегодня|осторожнее се|сегодня в минусе/iu.test(normalizedLine)) {
      adviceMode = false;
      continue;
    }

    const match = normalizedLine.match(/^(Овен|Телец|Близнецы|Рак|Лев|Дева|Весы|Скорпион|Стрелец|Козерог|Водолей|Рыбы)\s*[—-]\s*(.+)$/u);
    if (match) {
      entries.set(match[1], compactSpaces(match[2]));
      adviceMode = false;
      continue;
    }

    if (adviceMode) {
      advice = compactSpaces(`${advice} ${normalizedLine}`.trim());
    }
  }

  const sortedEntries = [...entries.entries()]
    .sort((left, right) => (ZODIAC_INDEX.get(left[0]) ?? 99) - (ZODIAC_INDEX.get(right[0]) ?? 99))
    .map(([sign, value]) => ({ sign, text: value }));

  return { entries: sortedEntries, advice: compactSpaces(advice) };
}

function compactSpaces(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function capitalizeFirst(text) {
  const normalized = compactSpaces(text);
  if (!normalized) return "";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function ensureSentence(text) {
  const normalized = compactSpaces(text);
  if (!normalized) return "";
  return /[.!?…]$/.test(normalized) ? normalized : `${normalized}.`;
}

function joinSigns(signs) {
  const values = signs.filter(Boolean);
  if (!values.length) return "";
  if (values.length === 1) return values[0];
  if (values.length === 2) return `${values[0]} и ${values[1]}`;
  return `${values.slice(0, -1).join(", ")} и ${values[values.length - 1]}`;
}

function sortZodiacSigns(left, right) {
  return (ZODIAC_INDEX.get(left) ?? 99) - (ZODIAC_INDEX.get(right) ?? 99);
}

function hashNumber(input) {
  let hash = 0;
  const value = String(input || "");
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function selectVariant(seedSource, variants) {
  const list = Array.isArray(variants) ? variants.filter(Boolean) : [];
  if (!list.length) return "";
  return list[hashNumber(seedSource) % list.length];
}

function postTypeLabel(post) {
  if (post?.customLabel) return post.customLabel;
  const kind = getForecastKind(post);
  if (kind === "daily") return "Прогноз на день";
  if (kind === "weekly") return "Прогноз на неделю";
  if (kind === "monthly") return "Прогноз на месяц";

  return "Астрологический пост";
}

function getDefaultTitle(post) {
  const kind = getForecastKind(post);
  if (kind === "daily") return "Астрологический прогноз";
  if (kind === "weekly") return "Прогноз на неделю";
  if (kind === "monthly") return "Прогноз на месяц";

  return "Астрологическая заметка";
}

function getForecastKind(post) {
  if (post?.type === "daily_forecast") return "daily";

  const title = cleanBlogText(post?.title || "").toLowerCase();
  if (/^прогноз на неделю(?:\s|$)|недельн/u.test(title)) return "weekly";
  if (/^астрологический прогноз на(?:\s|$)|^прогноз на месяц(?:\s|$)|месячн/u.test(title)) return "monthly";

  return "";
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeHtmlAttr(value) {
  return escapeHtml(value);
}

module.exports = { createFeedHandler };



