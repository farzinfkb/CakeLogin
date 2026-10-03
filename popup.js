const i18n = {
    en: { dir: "ltr", title: "Session Login", copyBtn: "Copy", copied: "Copied!", placeGPT: "Paste ChatGPT Session text here", placeCanva: "Paste Canva Cookie JSON array here", loginBtn: "Apply & Login", exportBtn: "Export Session", exportSuccess: "Exported & Copied!", footer: "Built by Paydar Server Team", errEmpty: "Please paste the data.", errFormat: "Error processing JSON.", errIncomplete: "Incomplete data.", errCookie: "Error: ", errNoSession: "No active session found!" },
    fa: { dir: "rtl", title: "ورود با سشن", copyBtn: "کپی", copied: "کپی شد!", placeGPT: "متن سشن ChatGPT را اینجا پیست کنید", placeCanva: "آرایه JSON کوکی‌های Canva را اینجا پیست کنید", loginBtn: "ورود به اکانت", exportBtn: "استخراج سشن", exportSuccess: "کپی شد!", footer: "ساخته شده توسط تیم پایدارسرور", errEmpty: "لطفاً داده‌ها را وارد کنید.", errFormat: "خطا در پردازش JSON.", errIncomplete: "اطلاعات ناقص است.", errCookie: "خطا: ", errNoSession: "سشن فعالی یافت نشد! ابتدا لاگین کنید." },
    zh: { dir: "ltr", title: "会话登录", copyBtn: "复制", copied: "已复制！", placeGPT: "在此粘贴 ChatGPT 会话", placeCanva: "在此粘贴 Canva Cookie JSON", loginBtn: "应用并登录", exportBtn: "导出当前会话", exportSuccess: "已复制！", footer: "由 Paydar Server 团队构建", errEmpty: "请粘贴数据。", errFormat: "JSON处理错误。", errIncomplete: "数据不完整。", errCookie: "错误： ", errNoSession: "未找到活动会话！" },
    ru: { dir: "ltr", title: "Вход в сессию", copyBtn: "Копировать", copied: "Скопировано!", placeGPT: "Вставьте текст ChatGPT", placeCanva: "Вставьте JSON Canva", loginBtn: "Применить и войти", exportBtn: "Экспорт сессии", exportSuccess: "Скопировано!", footer: "Создано командой Paydar Server", errEmpty: "Вставьте данные.", errFormat: "Ошибка обработки JSON.", errIncomplete: "Неполные данные.", errCookie: "Ошибка: ", errNoSession: "Активная сессия не найдена!" },
    ar: { dir: "rtl", title: "تسجيل الدخول", copyBtn: "نسخ", copied: "تم النسخ!", placeGPT: "الصق نص جلسة ChatGPT", placeCanva: "الصق ملف JSON لملفات تعريف Canva", loginBtn: "تسجيل الدخول", exportBtn: "استخراج الجلسة", exportSuccess: "تم النسخ!", footer: "تم الإنشاء بواسطة فريق Paydar Server", errEmpty: "الرجاء لصق البيانات.", errFormat: "خطأ في معالجة JSON.", errIncomplete: "بيانات غير مكتملة.", errCookie: "خطأ: ", errNoSession: "لم يتم العثور على جلسة نشطة!" }
};

let currentLang = "en";

function updateUIForPlatform() {
    const platform = document.querySelector('input[name="platform"]:checked').value;
    const apiLinkBox = document.getElementById('apiLinkBox');
    const sessionInput = document.getElementById('sessionInput');
    const t = i18n[currentLang] || i18n["en"];
    
    if (platform === 'chatgpt') {
        apiLinkBox.style.display = 'flex';
        sessionInput.placeholder = t.placeGPT;
    } else {
        apiLinkBox.style.display = 'none';
        sessionInput.placeholder = t.placeCanva;
    }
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
    chrome.storage.local.get(['prefLang'], function(result) {
        const lang = result.prefLang || "en";
        const select = document.getElementById('langSelect');
        if(select) select.value = lang;
        applyLanguage(lang);
    });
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

// ---------------------------------------------------
// منطق خروجی گرفتن (Export)
// ---------------------------------------------------
document.getElementById('exportBtn').addEventListener('click', async () => {
    const platform = document.querySelector('input[name="platform"]:checked').value;
    const t = i18n[currentLang] || i18n["en"];
    const sessionInput = document.getElementById('sessionInput');
    
    try {
        if (platform === 'chatgpt') {
            const response = await fetch("https://chatgpt.com/api/auth/session");
            const data = await response.json();
            
            if (!data || !data.sessionToken) {
                alert(t.errNoSession);
                return;
            }
            
            const exportStr = JSON.stringify(data, null, 2);
            sessionInput.value = exportStr;
            await navigator.clipboard.writeText(exportStr);
            showStatus(t.exportSuccess, "#2563eb");
            
        } else if (platform === 'canva') {
            const cookies = await chrome.cookies.getAll({ domain: "canva.com" });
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
    const platform = document.querySelector('input[name="platform"]:checked').value;
    const t = i18n[currentLang] || i18n["en"];

    if (!rawInput) {
        alert(t.errEmpty);
        return;
    }

    const setCookieAsync = (cookieProps) => {
        return new Promise((resolve) => chrome.cookies.set(cookieProps, resolve));
    };

    try {
        if (platform === 'chatgpt') {
            let sessionToken = "", accountId = "", userId = "", userName = "";
            
            // استخراج اطلاعات به صورت دقیق از JSON یا بازگشت به حالت Regex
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

            const url = "https://chatgpt.com";
            const exactExpiration = 1819096947; 

            // پاکسازی کوکی‌های قبلی
            const cookies = await chrome.cookies.getAll({ domain: "chatgpt.com" });
            for (let cookie of cookies) {
                let cookieUrl = "https://" + (cookie.domain.startsWith('.') ? cookie.domain.substring(1) : cookie.domain) + cookie.path;
                await new Promise(resolve => chrome.cookies.remove({ url: cookieUrl, name: cookie.name }, resolve));
            }
            
            // منطق جدید: تکه‌تکه کردن توکن‌های غول‌پیکر (Chunking) برای عبور از محدودیت 4KB کروم
            const CHUNK_SIZE = 3900;
            if (sessionToken.length > CHUNK_SIZE) {
                const numChunks = Math.ceil(sessionToken.length / CHUNK_SIZE);
                for (let i = 0; i < numChunks; i++) {
                    const chunkValue = sessionToken.substring(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
                    await setCookieAsync({
                        url: url,
                        domain: ".chatgpt.com",
                        name: `__Secure-next-auth.session-token.${i}`,
                        value: chunkValue,
                        path: "/",
                        sameSite: "lax",
                        secure: true,
                        httpOnly: true,
                        expirationDate: exactExpiration
                    });
                }
            } else {
                // تزریق توکن‌های استاندارد
                await setCookieAsync({
                    url: url,
                    domain: ".chatgpt.com",
                    name: "__Secure-next-auth.session-token",
                    value: sessionToken,
                    path: "/",
                    sameSite: "lax",
                    secure: true,
                    httpOnly: true,
                    expirationDate: exactExpiration
                });
            }

            // اعمال سایر کوکی‌های الزامی
            await setCookieAsync({ url: url, name: "_account", value: accountId, path: "/", sameSite: "lax", secure: false, httpOnly: false, expirationDate: exactExpiration });
            await setCookieAsync({ url: url, domain: ".chatgpt.com", name: "_puid", value: userId, path: "/", sameSite: "lax", secure: true, httpOnly: false, expirationDate: exactExpiration });
            await setCookieAsync({ url: url, name: "oai-gn", value: encodeURIComponent(userName), path: "/", sameSite: "lax", secure: false, httpOnly: false });

            showStatus(t.status);
            
            chrome.tabs.query({ url: "*://*.chatgpt.com/*" }, function(tabs) {
                if (tabs.length > 0) chrome.tabs.reload(tabs[0].id);
                else chrome.tabs.create({ url: url });
            });

        } else if (platform === 'canva') {
            let cookiesArray;
            try {
                cookiesArray = JSON.parse(rawInput);
                if (!Array.isArray(cookiesArray)) throw new Error("Not an array");
            } catch (e) {
                alert(t.errFormat);
                return;
            }

            const canvaUrl = "https://www.canva.com";
            const existingCookies = await chrome.cookies.getAll({ domain: "canva.com" });
            
            for (let cookie of existingCookies) {
                let cookieUrl = "https://" + (cookie.domain.startsWith('.') ? cookie.domain.substring(1) : cookie.domain) + cookie.path;
                await new Promise(resolve => chrome.cookies.remove({ url: cookieUrl, name: cookie.name }, resolve));
            }

            for (let cookie of cookiesArray) {
                let cookieUrl = "https://" + (cookie.domain.startsWith('.') ? cookie.domain.substring(1) : cookie.domain) + cookie.path;
                let newCookie = {
                    url: cookieUrl,
                    name: cookie.name,
                    value: cookie.value,
                    path: cookie.path,
                    secure: cookie.secure,
                    httpOnly: cookie.httpOnly,
                    sameSite: cookie.sameSite
                };
                
                if (!cookie.hostOnly && cookie.domain) newCookie.domain = cookie.domain;
                if (!cookie.session && cookie.expirationDate) newCookie.expirationDate = cookie.expirationDate;
                
                await setCookieAsync(newCookie);
            }

            showStatus(t.status);
            
            chrome.tabs.query({ url: "*://*.canva.com/*" }, function(tabs) {
                if (tabs.length > 0) chrome.tabs.reload(tabs[0].id);
                else chrome.tabs.create({ url: canvaUrl });
            });
        }
        
        setTimeout(() => { document.getElementById('sessionInput').value = ''; }, 2000);

    } catch (error) {
        alert(t.errCookie + error.message);
    }
});