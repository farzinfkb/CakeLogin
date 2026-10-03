// ---------------------------------------------------
// پیکربندی پلتفرم‌ها
//   type: 'token'  -> ChatGPT (توکن خاص + chunking)
//   type: 'cookie' -> سایر سرویس‌ها (آرایه کوکی، چنددامنه‌ای)
// ---------------------------------------------------
const PLATFORMS = {
    chatgpt: {
        type: "token",
        label: "ChatGPT",
        domains: ["chatgpt.com"],
        url: "https://chatgpt.com",
        tabMatch: "*://*.chatgpt.com/*",
        apiLink: "https://chatgpt.com/api/auth/session",
        accent: "#10a37f", accent2: "#0ea5a0"
    },
    canva: {
        type: "cookie",
        label: "Canva",
        domains: ["canva.com"],
        url: "https://www.canva.com",
        tabMatch: "*://*.canva.com/*",
        accent: "#8b3dff", accent2: "#00c4cc"
    },
    claude: {
        type: "cookie",
        label: "Claude",
        domains: ["claude.ai"],
        url: "https://claude.ai",
        tabMatch: "*://*.claude.ai/*",
        accent: "#d97757", accent2: "#c15f3c"
    },
    github: {
        type: "cookie",
        label: "GitHub",
        domains: ["github.com"],
        url: "https://github.com",
        tabMatch: "*://*.github.com/*",
        accent: "#8957e5", accent2: "#6e40c9"
    },
    google: {
        type: "cookie",
        label: "Google",
        domains: ["google.com"],
        url: "https://www.google.com",
        tabMatch: "*://*.google.com/*",
        accent: "#4285f4", accent2: "#1a73e8"
    },
    gemini: {
        type: "cookie",
        label: "Gemini",
        // Gemini (gemini.google.com) از همان کوکی‌های حساب google.com استفاده می‌کند
        domains: ["google.com"],
        url: "https://gemini.google.com",
        tabMatch: "*://gemini.google.com/*",
        accent: "#4e7cf0", accent2: "#9168d6"
    },
    youtube: {
        type: "cookie",
        label: "YouTube",
        // یوتیوب هم کوکی‌های youtube.com و هم SSO گوگل را لازم دارد
        domains: ["youtube.com", "google.com"],
        url: "https://www.youtube.com",
        tabMatch: "*://*.youtube.com/*",
        accent: "#ff4e45", accent2: "#e62117"
    }
};

const i18n = {
    en: { dir: "ltr", title: "Session Login", copyBtn: "Copy", copied: "Copied!", placeGPT: "Paste ChatGPT Session text here", placeCookie: "Paste {s} Cookie JSON array here", loginBtn: "Apply & Login", exportBtn: "Export & Copy", exportSuccess: "Exported & Copied!", status: "Session applied successfully!", footer: "Built by Paydar Server Team", errEmpty: "Please paste the data.", errFormat: "Error processing JSON.", errIncomplete: "Incomplete data.", errCookie: "Error: ", errNoSession: "No active session found!" },
    fa: { dir: "rtl", title: "ورود با سشن", copyBtn: "کپی", copied: "کپی شد!", placeGPT: "متن سشن ChatGPT را اینجا پیست کنید", placeCookie: "آرایه JSON کوکی‌های {s} را اینجا پیست کنید", loginBtn: "ورود به اکانت", exportBtn: "استخراج سشن", exportSuccess: "کپی شد!", status: "سشن با موفقیت اعمال شد!", footer: "ساخته شده توسط تیم پایدارسرور", errEmpty: "لطفاً داده‌ها را وارد کنید.", errFormat: "خطا در پردازش JSON.", errIncomplete: "اطلاعات ناقص است.", errCookie: "خطا: ", errNoSession: "سشن فعالی یافت نشد! ابتدا لاگین کنید." },
    zh: { dir: "ltr", title: "会话登录", copyBtn: "复制", copied: "已复制！", placeGPT: "在此粘贴 ChatGPT 会话", placeCookie: "在此粘贴 {s} Cookie JSON", loginBtn: "应用并登录", exportBtn: "导出当前会话", exportSuccess: "已复制！", status: "会话应用成功！", footer: "由 Paydar Server 团队构建", errEmpty: "请粘贴数据。", errFormat: "JSON处理错误。", errIncomplete: "数据不完整。", errCookie: "错误： ", errNoSession: "未找到活动会话！" },
    ru: { dir: "ltr", title: "Вход в сессию", copyBtn: "Копировать", copied: "Скопировано!", placeGPT: "Вставьте текст ChatGPT", placeCookie: "Вставьте JSON cookie {s}", loginBtn: "Войти", exportBtn: "Экспорт", exportSuccess: "Скопировано!", status: "Сессия успешно применена!", footer: "Создано командой Paydar Server", errEmpty: "Вставьте данные.", errFormat: "Ошибка обработки JSON.", errIncomplete: "Неполные данные.", errCookie: "Ошибка: ", errNoSession: "Активная сессия не найдена!" },
    ar: { dir: "rtl", title: "تسجيل الدخول", copyBtn: "نسخ", copied: "تم النسخ!", placeGPT: "الصق نص جلسة ChatGPT", placeCookie: "الصق مصفوفة JSON لملفات تعريف {s} هنا", loginBtn: "تسجيل الدخول", exportBtn: "استخراج الجلسة", exportSuccess: "تم النسخ!", status: "تم تطبيق الجلسة بنجاح!", footer: "تم الإنشاء بواسطة فريق Paydar Server", errEmpty: "الرجاء لصق البيانات.", errFormat: "خطأ في معالجة JSON.", errIncomplete: "بيانات غير مكتملة.", errCookie: "خطأ: ", errNoSession: "لم يتم العثور على جلسة نشطة!" }
};

let currentLang = "en";
let currentTheme = "light";

// آیکون‌های SVG برای دکمه تم
const THEME_ICONS = {
    light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>'
};

function applyTheme(theme) {
    currentTheme = (theme === "dark") ? "dark" : "light";
    document.documentElement.dataset.theme = currentTheme;
    const btn = document.getElementById('themeToggle');
    if (btn) btn.innerHTML = THEME_ICONS[currentTheme];
}

function getPlatform() {
    return document.querySelector('input[name="platform"]:checked').value;
}

function placeholderFor(platform, t) {
    if (platform === "chatgpt") return t.placeGPT;
    const label = (PLATFORMS[platform] && PLATFORMS[platform].label) || platform;
    return t.placeCookie.replace("{s}", label);
}

function updateUIForPlatform() {
    const platform = getPlatform();
    const cfg = PLATFORMS[platform];
    const apiLinkBox = document.getElementById('apiLinkBox');
    const sessionInput = document.getElementById('sessionInput');
    const t = i18n[currentLang] || i18n["en"];

    // اعمال رنگ اکسنت اختصاصی هر سرویس روی کل UI
    document.body.dataset.platform = platform;
    document.documentElement.style.setProperty('--accent', cfg.accent);
    document.documentElement.style.setProperty('--accent-2', cfg.accent2);

    // باکس لینک API فقط برای حالت توکن (ChatGPT) معنا دارد
    if (cfg.type === "token") {
        document.getElementById('apiLink').innerText = cfg.apiLink;
        apiLinkBox.style.display = 'flex';
    } else {
        apiLinkBox.style.display = 'none';
    }
    sessionInput.placeholder = placeholderFor(platform, t);
}

function applyLanguage(lang) {
    const t = i18n[lang];
    if (!t) return;
    currentLang = lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = t.dir;

    document.getElementById('t-title').innerText = t.title;
    document.getElementById('copyLinkBtn').innerText = t.copyBtn;
    document.getElementById('loginBtn').innerText = t.loginBtn;
    document.getElementById('exportBtn').innerText = t.exportBtn;
    document.getElementById('t-footer').innerText = t.footer;
    updateUIForPlatform();
}

document.addEventListener("DOMContentLoaded", () => {
    chrome.storage.local.get(['prefLang', 'prefTheme'], function(result) {
        applyTheme(result.prefTheme || "light");

        const lang = result.prefLang || "en";
        const select = document.getElementById('langSelect');
        if(select) select.value = lang;
        applyLanguage(lang);
    });
});

document.getElementById('themeToggle')?.addEventListener('click', () => {
    const next = currentTheme === "dark" ? "light" : "dark";
    applyTheme(next);
    chrome.storage.local.set({ prefTheme: next });
});

document.getElementById('langSelect')?.addEventListener('change', (e) => {
    applyLanguage(e.target.value);
    chrome.storage.local.set({ prefLang: e.target.value });
});

document.querySelectorAll('input[name="platform"]').forEach(radio => {
    radio.addEventListener('change', updateUIForPlatform);
});

document.getElementById('copyLinkBtn').addEventListener('click', () => {
    navigator.clipboard.writeText(document.getElementById('apiLink').innerText).then(() => {
        const btn = document.getElementById('copyLinkBtn');
        btn.innerText = i18n[currentLang].copied;
        setTimeout(() => btn.innerText = i18n[currentLang].copyBtn, 2000);
    });
});

function showStatus(text, color = "#059669") {
    const statusDiv = document.getElementById('status');
    statusDiv.style.color = color;
    statusDiv.style.display = "block";
    statusDiv.innerText = text;
    setTimeout(() => { statusDiv.style.display = "none"; }, 2500);
}

const setCookieAsync = (cookieProps) =>
    new Promise((resolve) => chrome.cookies.set(cookieProps, resolve));

// گرفتن همه کوکی‌ها از چند دامنه (بدون تکرار)
async function getCookiesForDomains(domains) {
    const seen = new Set();
    const out = [];
    for (const domain of domains) {
        const cookies = await chrome.cookies.getAll({ domain });
        for (const c of cookies) {
            const key = `${c.name}|${c.domain}|${c.path}|${c.storeId}`;
            if (seen.has(key)) continue;
            seen.add(key);
            out.push(c);
        }
    }
    return out;
}

// حذف همه کوکی‌های چند دامنه
async function clearCookies(domains) {
    const cookies = await getCookiesForDomains(domains);
    for (const cookie of cookies) {
        const base = cookie.domain.startsWith('.') ? cookie.domain.substring(1) : cookie.domain;
        const cookieUrl = "https://" + base + cookie.path;
        await new Promise(resolve => chrome.cookies.remove({ url: cookieUrl, name: cookie.name, storeId: cookie.storeId }, resolve));
    }
}

// باز کردن/ری‌لود تب سرویس
function openOrReloadTab(cfg) {
    chrome.tabs.query({ url: cfg.tabMatch }, function(tabs) {
        if (tabs.length > 0) chrome.tabs.reload(tabs[0].id);
        else chrome.tabs.create({ url: cfg.url });
    });
}

// ---------------------------------------------------
// منطق خروجی گرفتن (Export)
// ---------------------------------------------------
document.getElementById('exportBtn').addEventListener('click', async () => {
    const platform = getPlatform();
    const cfg = PLATFORMS[platform];
    const t = i18n[currentLang] || i18n["en"];
    const sessionInput = document.getElementById('sessionInput');

    try {
        if (cfg.type === "token") {
            // ChatGPT: خواندن سشن از API
            const response = await fetch(cfg.apiLink);
            const data = await response.json();

            if (!data || !data.sessionToken) {
                alert(t.errNoSession);
                return;
            }

            const exportStr = JSON.stringify(data, null, 2);
            sessionInput.value = exportStr;
            await navigator.clipboard.writeText(exportStr);
            showStatus(t.exportSuccess, "#2563eb");

        } else {
            // سایر سرویس‌ها: خروجی آرایه کوکی (چنددامنه‌ای)
            const cookies = await getCookiesForDomains(cfg.domains);
            if (cookies.length === 0) {
                alert(t.errNoSession);
                return;
            }

            const formattedCookies = cookies.map(c => ({
                domain: c.domain,
                expirationDate: c.expirationDate,
                hostOnly: c.hostOnly,
                httpOnly: c.httpOnly,
                name: c.name,
                path: c.path,
                sameSite: c.sameSite,
                secure: c.secure,
                session: c.session,
                storeId: c.storeId,
                value: c.value
            }));

            const exportStr = JSON.stringify(formattedCookies, null, 2);
            sessionInput.value = exportStr;
            await navigator.clipboard.writeText(exportStr);
            showStatus(t.exportSuccess, "#2563eb");
        }
    } catch (err) {
        alert(t.errCookie + err.message);
    }
});

// ---------------------------------------------------
// منطق ورود و ایمپورت (Import)
// ---------------------------------------------------
document.getElementById('loginBtn').addEventListener('click', async () => {
    const rawInput = document.getElementById('sessionInput').value.trim();
    const platform = getPlatform();
    const cfg = PLATFORMS[platform];
    const t = i18n[currentLang] || i18n["en"];

    if (!rawInput) {
        alert(t.errEmpty);
        return;
    }

    try {
        if (cfg.type === "token") {
            // ---------- ChatGPT ----------
            let sessionToken = "", accountId = "", userId = "", userName = "";

            try {
                const data = JSON.parse(rawInput);
                sessionToken = data.sessionToken;
                accountId = data.account?.id;
                userId = data.user?.id;
                userName = data.user?.name || "";
            } catch (e) {
                const tokenMatch = rawInput.match(/"sessionToken"\s*:\s*"([^"]+)"/);
                const accountMatch = rawInput.match(/"account"\s*:\s*\{[^}]*"id"\s*:\s*"([^"]+)"/);
                const userMatch = rawInput.match(/"user"\s*:\s*\{[^}]*"id"\s*:\s*"([^"]+)"/);
                const nameMatch = rawInput.match(/"name"\s*:\s*"([^"]+)"/);

                sessionToken = tokenMatch ? tokenMatch[1] : null;
                accountId = accountMatch ? accountMatch[1] : null;
                userId = userMatch ? userMatch[1] : null;
                userName = nameMatch ? nameMatch[1] : "";
            }

            if (!sessionToken || !accountId || !userId) {
                alert(t.errIncomplete);
                return;
            }

            const url = cfg.url;
            const exactExpiration = 1819096947;

            await clearCookies(cfg.domains);

            // تکه‌تکه کردن توکن‌های بزرگ‌تر از ۴KB (محدودیت کروم)
            const CHUNK_SIZE = 3900;
            if (sessionToken.length > CHUNK_SIZE) {
                const numChunks = Math.ceil(sessionToken.length / CHUNK_SIZE);
                for (let i = 0; i < numChunks; i++) {
                    const chunkValue = sessionToken.substring(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
                    await setCookieAsync({
                        url: url, domain: ".chatgpt.com",
                        name: `__Secure-next-auth.session-token.${i}`,
                        value: chunkValue, path: "/", sameSite: "lax",
                        secure: true, httpOnly: true, expirationDate: exactExpiration
                    });
                }
            } else {
                await setCookieAsync({
                    url: url, domain: ".chatgpt.com",
                    name: "__Secure-next-auth.session-token",
                    value: sessionToken, path: "/", sameSite: "lax",
                    secure: true, httpOnly: true, expirationDate: exactExpiration
                });
            }

            await setCookieAsync({ url: url, name: "_account", value: accountId, path: "/", sameSite: "lax", secure: false, httpOnly: false, expirationDate: exactExpiration });
            await setCookieAsync({ url: url, domain: ".chatgpt.com", name: "_puid", value: userId, path: "/", sameSite: "lax", secure: true, httpOnly: false, expirationDate: exactExpiration });
            await setCookieAsync({ url: url, name: "oai-gn", value: encodeURIComponent(userName), path: "/", sameSite: "lax", secure: false, httpOnly: false });

            showStatus(t.status);
            openOrReloadTab(cfg);

        } else {
            // ---------- سایر سرویس‌ها (آرایه کوکی) ----------
            let cookiesArray;
            try {
                cookiesArray = JSON.parse(rawInput);
                if (!Array.isArray(cookiesArray)) throw new Error("Not an array");
            } catch (e) {
                alert(t.errFormat);
                return;
            }

            await clearCookies(cfg.domains);

            for (let cookie of cookiesArray) {
                if (!cookie || !cookie.name || !cookie.domain) continue;
                const base = cookie.domain.startsWith('.') ? cookie.domain.substring(1) : cookie.domain;
                const cookieUrl = "https://" + base + (cookie.path || "/");
                let newCookie = {
                    url: cookieUrl,
                    name: cookie.name,
                    value: cookie.value,
                    path: cookie.path || "/",
                    secure: cookie.secure,
                    httpOnly: cookie.httpOnly,
                    sameSite: cookie.sameSite
                };

                if (!cookie.hostOnly && cookie.domain) newCookie.domain = cookie.domain;
                if (!cookie.session && cookie.expirationDate) newCookie.expirationDate = cookie.expirationDate;

                await setCookieAsync(newCookie);
            }

            showStatus(t.status);
            openOrReloadTab(cfg);
        }

        setTimeout(() => { document.getElementById('sessionInput').value = ''; }, 2000);

    } catch (error) {
        alert(t.errCookie + error.message);
    }
});
